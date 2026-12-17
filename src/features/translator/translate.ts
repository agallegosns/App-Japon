import { chunkText } from './textUtils';

/**
 * Traducción japonés → español con MyMemory (https://mymemory.translated.net).
 * - Gratuito, sin cuenta ni clave, con CORS (se puede llamar desde la app).
 * - Límite: 5 000 caracteres/día por IP; 50 000/día si se indica un email (parámetro `de`).
 * - Solo se envía el TEXTO reconocido; las fotos no salen del dispositivo.
 * - Necesita conexión. Si se cambia de proveedor, solo hay que tocar este archivo.
 */
export const TRANSLATE_ENDPOINT = 'https://api.mymemory.translated.net/get';
export const EMAIL_KEY = 'nihon.translate.email';

export class TranslateError extends Error {
  constructor(
    message: string,
    public readonly kind: 'offline' | 'quota' | 'network' | 'service',
  ) {
    super(message);
    this.name = 'TranslateError';
  }
}

export function getStoredEmail(): string {
  try {
    return localStorage.getItem(EMAIL_KEY) ?? '';
  } catch {
    return '';
  }
}

export function storeEmail(email: string): void {
  try {
    if (email.trim()) localStorage.setItem(EMAIL_KEY, email.trim());
    else localStorage.removeItem(EMAIL_KEY);
  } catch {
    // Sin almacenamiento disponible: la app sigue funcionando sin guardar el email.
  }
}

export function decodeEntities(text: string): string {
  if (!text.includes('&')) return text;
  const doc = new DOMParser().parseFromString(text, 'text/html');
  return doc.documentElement.textContent ?? text;
}

interface MyMemoryResponse {
  responseData?: { translatedText?: string };
  responseStatus?: number | string;
  responseDetails?: string;
  quotaFinished?: boolean;
}

async function translateChunk(text: string, email: string, langpair: string, signal?: AbortSignal): Promise<string> {
  const params = new URLSearchParams({ q: text, langpair });
  if (email) params.set('de', email);
  let res: Response;
  try {
    res = await fetch(`${TRANSLATE_ENDPOINT}?${params.toString()}`, { signal });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new TranslateError('No se pudo conectar con el servicio de traducción.', 'network');
  }
  if (res.status === 429) throw new TranslateError('Se ha agotado el límite diario de traducciones gratuitas.', 'quota');
  if (!res.ok) throw new TranslateError(`El servicio de traducción respondió con el error ${res.status}.`, 'service');
  let body: MyMemoryResponse;
  try {
    body = (await res.json()) as MyMemoryResponse;
  } catch {
    throw new TranslateError('El servicio de traducción devolvió una respuesta no válida.', 'service');
  }
  const translated = body.responseData?.translatedText ?? '';
  const status = Number(body.responseStatus ?? 200);
  if (body.quotaFinished || status === 429 || translated.toUpperCase().startsWith('MYMEMORY WARNING'))
    throw new TranslateError('Se ha agotado el límite diario de traducciones gratuitas.', 'quota');
  if (status !== 200 || !translated)
    throw new TranslateError(body.responseDetails || 'El servicio no devolvió ninguna traducción.', 'service');
  return decodeEntities(translated);
}

export type Lang = 'es' | 'ja';

/** Traduce con MyMemory en cualquier dirección (lo parte en trozos de ≤ 450 bytes si hace falta). */
async function translateWithMyMemory(text: string, from: Lang, to: Lang, opts: { email?: string; signal?: AbortSignal }): Promise<string> {
  const parts: string[] = [];
  for (const chunk of chunkText(text)) parts.push(await translateChunk(chunk, opts.email ?? '', `${from}|${to}`, opts.signal));
  return parts.join(' ').trim();
}

export interface AiTranslator {
  translate(text: string, from: Lang, to: Lang): Promise<string>;
}

export interface Translated {
  text: string;
  /** Qué servicio tradujo: la IA del propio servidor o MyMemory. */
  engine: 'ia' | 'mymemory';
}

/**
 * Traduce japonés ↔ español. Si hay IA propia disponible (Worker con Workers AI) la usa primero; si falla o no está,
 * cae a MyMemory. Solo viaja el texto, nunca fotos ni audio.
 */
export async function translateText(
  text: string,
  from: Lang,
  to: Lang,
  opts: { email?: string; signal?: AbortSignal; ai?: AiTranslator | null } = {},
): Promise<Translated> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false)
    throw new TranslateError('Sin conexión en este momento.', 'offline');
  const clean = text.trim();
  if (!clean) throw new TranslateError('No hay texto que traducir.', 'service');
  if (opts.ai && clean.length <= 1000) {
    try {
      const out = (await opts.ai.translate(clean, from, to)).trim();
      if (out) return { text: out, engine: 'ia' };
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') throw e;
      // La IA no está disponible o falló: se usa el servicio de respaldo.
    }
  }
  return { text: await translateWithMyMemory(clean, from, to, opts), engine: 'mymemory' };
}

/** Traduce un texto japonés al español (usado por la cámara). */
export async function translateJaToEs(text: string, opts: { email?: string; signal?: AbortSignal } = {}): Promise<string> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false)
    throw new TranslateError('Sin conexión en este momento.', 'offline');
  return translateWithMyMemory(text, 'ja', 'es', opts);
}
