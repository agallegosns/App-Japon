// Servidor de sincronización de Nihon Trip (Cloudflare Worker + almacén KV).
//
// Es un buzón: guarda datos que YA LLEGAN CIFRADOS desde el móvil. No tiene ninguna clave, no puede leer el contenido
// y no hay cuentas ni contraseñas. Cada pareja usa una "sala" cuyo nombre es un código que sale del código secreto del
// viaje (un hash de 64 caracteres imposible de adivinar). Este archivo no contiene secretos y puede ser público.
//
// Enlace obligatorio (Settings → Bindings): un KV namespace con el nombre de variable DATA.

const VERSION = 2;
const DEFAULT_ORIGINS = ['https://agallegosns.github.io'];

const ROOM_RE = /^[a-f0-9]{64}$/;
const RECORD_KEY_RE = /^(trips|days|bookings|activities|attachments):[A-Za-z0-9_-]{1,64}$/;
const BLOB_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

const MAX_BODY_BYTES = 2 * 1024 * 1024; // petición JSON
const MAX_RECORD_BYTES = 256 * 1024; // un registro cifrado
const MAX_BLOB_BYTES = 20 * 1024 * 1024; // un adjunto cifrado (KV admite 25 MB)
const MAX_GET = 40;
const MAX_PUT = 20; // cada registro cuesta una lectura y una escritura: el plan gratuito limita las operaciones por petición
const MAX_LIST_PAGES = 5;

// ---- IA (Workers AI): traducción y voz. Solo para salas registradas (las de quien tiene el código del viaje). ----
const MAX_AI_TEXT = 1000;
const MAX_AUDIO_BYTES = 2.5 * 1024 * 1024; // ≈ 75 s de audio WAV 16 kHz mono
const AI_LANGS = { es: 'spanish', ja: 'japanese' };
const AI_LANG_CODES = { es: 'es', ja: 'ja' };
const NO_ROOM = 'Esta sala no está registrada. Abre «Compartir con tu pareja» y sincroniza una vez.';
const NO_AI = 'Falta activar Workers AI (enlace AI) en el Worker.';

function toBase64(bytes) {
  let bin = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) bin += String.fromCharCode(...bytes.subarray(i, i + step));
  return btoa(bin);
}

function aiErrorResponse(e, cors) {
  const msg = String((e && e.message) || e || '');
  if (/limit|quota|429|neurons|exceeded/i.test(msg)) {
    return json({ error: 'Se ha agotado el límite diario gratuito de la IA. Vuelve a probar mañana.' }, 429, cors);
  }
  return json({ error: 'La IA no pudo completar la petición. Inténtalo de nuevo.' }, 502, cors);
}

async function isMember(kv, room) {
  return (await kv.get(`${room}:meta`)) !== null;
}

function allowedOrigins(env) {
  const custom = typeof env.ALLOWED_ORIGINS === 'string' ? env.ALLOWED_ORIGINS : '';
  const list = custom.split(',').map((s) => s.trim()).filter(Boolean);
  return list.length > 0 ? list : DEFAULT_ORIGINS;
}

function corsHeaders(origin, env) {
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
  if (origin && allowedOrigins(env).includes(origin)) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}

function json(data, status, cors) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors },
  });
}

async function readJson(request) {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return { error: 'Petición demasiado grande.', status: 413 };
  try {
    const body = JSON.parse(text);
    if (typeof body !== 'object' || body === null) return { error: 'Petición no válida.', status: 400 };
    return { body };
  } catch {
    return { error: 'La petición no es JSON válido.', status: 400 };
  }
}

function validRoom(room) {
  return typeof room === 'string' && ROOM_RE.test(room);
}

function isCount(n) {
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const cors = corsHeaders(origin, env);
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    // Una web de otro sitio no puede usar este buzón desde el navegador.
    if (origin && !allowedOrigins(env).includes(origin)) return json({ error: 'Origen no permitido.' }, 403, cors);

    const hasKv = !!env.DATA && typeof env.DATA.get === 'function';
    if (url.pathname === '/v1/ping' && request.method === 'GET') {
      return json({ ok: true, version: VERSION, kv: hasKv, ai: !!env.AI && typeof env.AI.run === 'function' }, 200, cors);
    }
    if (!hasKv) return json({ error: 'Falta enlazar el almacén KV con el nombre DATA en el Worker.' }, 500, cors);
    const kv = env.DATA;

    try {
      // ---- adjuntos (archivos cifrados) ----
      const blob = /^\/v1\/blob\/([A-Za-z0-9_-]{1,64})$/.exec(url.pathname);
      if (blob) {
        const room = url.searchParams.get('room');
        if (!validRoom(room) || !BLOB_ID_RE.test(blob[1])) return json({ error: 'Datos no válidos.' }, 400, cors);
        const name = `${room}:blob:${blob[1]}`;
        if (request.method === 'PUT') {
          const declared = Number(request.headers.get('Content-Length') || '0');
          if (declared > MAX_BLOB_BYTES) return json({ error: 'Archivo demasiado grande.' }, 413, cors);
          const bytes = await request.arrayBuffer();
          if (bytes.byteLength === 0 || bytes.byteLength > MAX_BLOB_BYTES) return json({ error: 'Archivo no válido.' }, 413, cors);
          await kv.put(name, bytes, { metadata: { n: bytes.byteLength } });
          return json({ ok: true }, 200, cors);
        }
        if (request.method === 'GET') {
          const bytes = await kv.get(name, { type: 'arrayBuffer' });
          if (!bytes) return json({ error: 'No existe.' }, 404, cors);
          return new Response(bytes, { status: 200, headers: { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', ...cors } });
        }
        return json({ error: 'Método no permitido.' }, 405, cors);
      }

      // ---- IA: de voz a texto (audio WAV en el cuerpo) ----
      if (url.pathname === '/v1/ai/stt' && request.method === 'POST') {
        const room = url.searchParams.get('room');
        const lang = url.searchParams.get('lang');
        const hint = (url.searchParams.get('prompt') || '').slice(0, 300);
        if (!validRoom(room) || !Object.prototype.hasOwnProperty.call(AI_LANG_CODES, lang)) return json({ error: 'Datos no válidos.' }, 400, cors);
        if (!env.AI) return json({ error: NO_AI }, 501, cors);
        if (!(await isMember(kv, room))) return json({ error: NO_ROOM }, 401, cors);
        const declared = Number(request.headers.get('Content-Length') || '0');
        if (declared > MAX_AUDIO_BYTES) return json({ error: 'Audio demasiado largo.' }, 413, cors);
        const audio = new Uint8Array(await request.arrayBuffer());
        if (audio.byteLength < 1000 || audio.byteLength > MAX_AUDIO_BYTES) return json({ error: 'Audio no válido.' }, 413, cors);
        const base = { audio: toBase64(audio), language: AI_LANG_CODES[lang], task: 'transcribe' };
        try {
          let res;
          if (hint) {
            // La pista (vocabulario esperado) ayuda a escribir bien las palabras; si el modelo no la admitiera, se repite sin ella.
            try {
              res = await env.AI.run('@cf/openai/whisper-large-v3-turbo', { ...base, initial_prompt: hint });
            } catch (e) {
              if (/limit|quota|429|neurons|exceeded/i.test(String((e && e.message) || e))) throw e;
              res = await env.AI.run('@cf/openai/whisper-large-v3-turbo', base);
            }
          } else {
            res = await env.AI.run('@cf/openai/whisper-large-v3-turbo', base);
          }
          return json({ text: String((res && res.text) || '').trim() }, 200, cors);
        } catch (e) {
          return aiErrorResponse(e, cors);
        }
      }

      if (request.method !== 'POST') return json({ error: 'No encontrado.' }, 404, cors);
      const parsed = await readJson(request);
      if (parsed.error) return json({ error: parsed.error }, parsed.status, cors);
      const body = parsed.body;
      if (!validRoom(body.room)) return json({ error: 'Sala no válida.' }, 400, cors);
      const prefix = `${body.room}:`;

      // ---- registrar la sala (la que usa el código del viaje) para poder usar la IA ----
      if (url.pathname === '/v1/join') {
        if ((await kv.get(`${prefix}meta`)) === null) await kv.put(`${prefix}meta`, '1');
        return json({ ok: true }, 200, cors);
      }

      // ---- IA: traducir texto ----
      if (url.pathname === '/v1/ai/translate') {
        const { text, from, to } = body;
        const known = (l) => typeof l === 'string' && Object.prototype.hasOwnProperty.call(AI_LANGS, l);
        if (typeof text !== 'string' || !known(from) || !known(to) || from === to) return json({ error: 'Datos no válidos.' }, 400, cors);
        const clean = text.trim();
        if (clean.length === 0 || clean.length > MAX_AI_TEXT) return json({ error: 'El texto debe tener entre 1 y 1000 caracteres.' }, 400, cors);
        if (!env.AI) return json({ error: NO_AI }, 501, cors);
        if (!(await isMember(kv, body.room))) return json({ error: NO_ROOM }, 401, cors);
        // La documentación usa nombres de idioma («spanish»); si el modelo los rechazara, se prueba con códigos («es»).
        const attempts = [
          { source_lang: AI_LANGS[from], target_lang: AI_LANGS[to] },
          { source_lang: AI_LANG_CODES[from], target_lang: AI_LANG_CODES[to] },
        ];
        let lastError;
        for (const langs of attempts) {
          try {
            const res = await env.AI.run('@cf/meta/m2m100-1.2b', { text: clean, ...langs });
            const out = String((res && res.translated_text) || '').trim();
            if (out) return json({ text: out, engine: 'm2m100' }, 200, cors);
            lastError = new Error('respuesta vacía');
          } catch (e) {
            lastError = e;
            if (/limit|quota|429|neurons|exceeded/i.test(String((e && e.message) || e))) break;
          }
        }
        return aiErrorResponse(lastError, cors);
      }

      // ---- lista de lo que hay (solo nombres y fechas, sin contenido) ----
      if (url.pathname === '/v1/list') {
        const items = [];
        const blobs = [];
        let cursor;
        for (let page = 0; page < MAX_LIST_PAGES; page++) {
          const res = await kv.list({ prefix, cursor });
          for (const k of res.keys) {
            const short = k.name.slice(prefix.length);
            if (short === 'meta') continue;
            if (short.startsWith('blob:')) blobs.push(short.slice(5));
            else items.push({ k: short, u: Number(k.metadata?.u ?? 0), d: k.metadata?.d ? 1 : 0 });
          }
          if (res.list_complete) return json({ items, blobs, complete: true }, 200, cors);
          cursor = res.cursor;
        }
        return json({ items, blobs, complete: false }, 200, cors);
      }

      // ---- leer registros cifrados ----
      if (url.pathname === '/v1/get') {
        if (!Array.isArray(body.keys) || body.keys.length > MAX_GET) return json({ error: 'Demasiadas claves.' }, 400, cors);
        const out = [];
        for (const k of body.keys) {
          if (typeof k !== 'string' || !RECORD_KEY_RE.test(k)) return json({ error: 'Clave no válida.' }, 400, cors);
          const res = await kv.getWithMetadata(prefix + k, 'text');
          if (res.value !== null) out.push({ k, u: Number(res.metadata?.u ?? 0), d: res.metadata?.d ? 1 : 0, v: res.value });
        }
        return json({ items: out }, 200, cors);
      }

      // ---- guardar registros cifrados (gana siempre el más reciente) ----
      if (url.pathname === '/v1/put') {
        if (!Array.isArray(body.items) || body.items.length > MAX_PUT) return json({ error: 'Demasiados registros.' }, 400, cors);
        const written = [];
        const skipped = [];
        for (const it of body.items) {
          if (typeof it !== 'object' || it === null) return json({ error: 'Registro no válido.' }, 400, cors);
          if (typeof it.k !== 'string' || !RECORD_KEY_RE.test(it.k)) return json({ error: 'Clave no válida.' }, 400, cors);
          if (!isCount(it.u) || (it.d !== 0 && it.d !== 1)) return json({ error: 'Fecha o marca no válidas.' }, 400, cors);
          if (typeof it.v !== 'string' || it.v.length === 0 || it.v.length > MAX_RECORD_BYTES) return json({ error: 'Contenido no válido.' }, 400, cors);
          const name = prefix + it.k;
          const current = await kv.getWithMetadata(name, 'text');
          if (current.value !== null && Number(current.metadata?.u ?? 0) >= it.u) {
            skipped.push(it.k);
            continue;
          }
          await kv.put(name, it.v, { metadata: { u: it.u, d: it.d } });
          written.push(it.k);
        }
        return json({ written, skipped }, 200, cors);
      }

      // ---- borrar todo lo de la sala ----
      if (url.pathname === '/v1/wipe') {
        let deleted = 0;
        // Se vuelve a listar desde el principio tras cada tanda: así no se salta nada aunque se esté borrando.
        for (let page = 0; page < MAX_LIST_PAGES; page++) {
          const res = await kv.list({ prefix });
          for (const k of res.keys) {
            await kv.delete(k.name);
            deleted++;
          }
          if (res.list_complete) return json({ deleted, complete: true }, 200, cors);
        }
        return json({ deleted, complete: false }, 200, cors);
      }

      return json({ error: 'No encontrado.' }, 404, cors);
    } catch {
      // Sin detalles: el error real (p. ej. límite diario de KV) se ve en el panel de Cloudflare.
      return json({ error: 'El servidor no pudo completar la operación (¿límite diario de Cloudflare?).' }, 500, cors);
    }
  },
};
