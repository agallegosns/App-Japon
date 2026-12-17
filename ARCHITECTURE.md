# Arquitectura y decisiones

## Visión general

PWA estática (Vite + React + TypeScript) publicada en GitHub Pages bajo `/App-Japon/`. Sin backend.
Todo el estado vive en IndexedDB del dispositivo; la app completa se precachea con un service worker propio.

```
HashRouter (rutas #/...) → páginas en src/features/* → repositorios en src/storage/* → Dexie/IndexedDB
                                                    ↘ src/models/* (tipos, fechas, avisos: lógica pura y testeada)
```

## Decisiones

### Enrutado: HashRouter
GitHub Pages no permite reescrituras de URL. Con `#/ruta` cualquier navegación sirve `index.html`, tanto en
línea como desde la caché del service worker.

### Datos: Dexie sobre IndexedDB
- Base `nihon-trip`, tablas `trips`, `days`, `bookings`, `attachments`, `activities`, `meta`.
- Un único viaje por app. Los días se generan a partir de las fechas del viaje y guardan la ciudad.
- Adjuntos como `Blob` en la tabla `attachments` (no en Cache Storage ni OPFS) para que entren en las mismas
  transacciones, copias y borrados que el resto de datos. Límite de 60 MB por archivo.
- **Migraciones:** `src/storage/schema.ts` contiene el historial completo (`SCHEMA_HISTORY`). Regla: solo se
  añaden versiones; cada una con fixture y test en `migrations.test.ts` que crea la base con versiones antiguas
  y la abre con la actual comprobando que los datos siguen intactos.
- `meta` guarda la fecha de la última copia y contadores de cambios desde entonces (aviso de copia).
- El Laboratorio usa otra base (`nihon-lab`) para que sus 100 MB de prueba nunca entren en las copias.

### Fechas y zonas horarias
`LocalDateTime = { date: 'AAAA-MM-DD', time: 'HH:mm' | null, tz: 'Zona/IANA' }`. Se guarda la hora local tal
como figura en la reserva. Para ordenar, calcular la próxima reserva o la duración de un vuelo se convierte a
instante con `Intl.DateTimeFormat` (`zonedToEpoch`), sin librerías externas. Los vuelos y trenes guardan la
zona de origen en la salida y la de destino en la llegada. Por defecto `Asia/Tokyo`.

### Copias de seguridad (fflate)
Zip con `manifest.json` (formato, versión de formato, versión de esquema, fecha, recuentos), `data.json` y
`attachments/<id>-<nombre>`. Los adjuntos se guardan sin recomprimir. La importación valida todo (incluido el
tamaño de cada adjunto) antes de tocar la base, muestra una vista previa y permite:
- **Reemplazar:** borra y restaura exactamente la copia, en una transacción.
- **Combinar:** añade lo nuevo; si un elemento existe en los dos sitios gana el `updatedAt` más reciente. Como
  hay un único viaje, los días entrantes se reasignan al viaje existente.
Se rechazan copias hechas con una versión más nueva de la app. Exportación con `navigator.share({ files })`
(hoja de compartir de iOS: Archivos, iCloud Drive, AirDrop); si no existe, descarga.

### Service worker (Workbox, `injectManifest`)
- Precachea todo el build: HTML, JS (incluidos los chunks del laboratorio, MapLibre, pdf.js y el worker de
  traducción), CSS, fuentes Noto Sans JP 400/700 (woff2), iconos, imágenes de prueba y los recursos de pdf.js
  (cmaps CJK, fuentes estándar, decodificadores WASM). ≈ 14 MB.
- **No** precachea los recursos grandes del laboratorio (OCR ≈ 8 MB, ONNX Runtime ≈ 21 MB, modelos y mapas):
  se descargan bajo demanda y quedan en Cache Storage (`nihon-ocr-v1`, `nihon-ort-v1`, `transformers-cache`)
  o en IndexedDB.
- `registerType: 'prompt'`: la versión nueva queda en espera; el aviso «Actualización disponible» envía
  `SKIP_WAITING` solo cuando el usuario pulsa. Se buscan versiones nuevas al volver a la app (sin temporizadores).
- Mensaje `PRECACHE_STATUS`: el SW comprueba uno a uno los archivos precacheados; lo usa «Preparar Japón sin
  conexión» para verificar de verdad que la app está guardada.

### Visor de PDF
pdf.js renderiza cada página en canvas (Safari en modo app no muestra bien PDFs de varias páginas en iframe).
Los cMaps CJK se incluyen para PDFs japoneses. Las imágenes de QR se muestran sobre blanco con aviso de subir el
brillo (la web no puede cambiar el brillo) y Screen Wake Lock para que la pantalla no se apague.

### Reordenación
`ReorderList` usa Pointer Events sobre un asa con `touch-action: none` (funciona con dedo y ratón); como
alternativa accesible cada parada tiene botones Subir/Bajar. El orden se guarda en `order` dentro de cada día.

### Integraciones del Laboratorio y sus limitaciones

| Prueba | Implementación | Limitaciones conocidas |
| --- | --- | --- |
| Almacenamiento | `persist()`, `estimate()`, 10 Blobs de 10 MB en IndexedDB verificados por muestreo; contador de aperturas. | Safari solo concede persistencia a apps instaladas; la cuota real se ve en el dispositivo. |
| OCR | Tesseract.js 6 en worker propio (`workerBlobURL: false`), núcleo LSTM WASM (con y sin SIMD) y `jpn`/`jpn_vert` 4.0.0_best_int autoalojados en `/tesseract/`. | ≈ 8 MB por dispositivo. Precisión baja con fotos torcidas o poca luz. Verificado en Chromium (97–100 % en las imágenes de prueba, también sin red); pendiente en iPhone. |
| Traducción (histórico, retirada en v0.4.0) | Transformers.js 3.8.1 en worker, ONNX Runtime WASM autoalojado en `/ort/`, 1 hilo (Pages no permite cross-origin isolation), modelos q8. Dos opciones: `opus-mt-ja-es` convertido por el workflow «Recursos offline» y servido desde `/offline/models/`, o `Xenova/opus-mt-ja-en` + `Xenova/opus-mt-en-es` desde Hugging Face. | **Vía directa descartada por ahora:** no existe una conversión pública de `opus-mt-ja-es` para Transformers.js y la generada en Actions (scripts de Transformers.js 3.8.1) no sirve: el decodificador fusionado cuantizado falla al ejecutarse (`Slice: Starts must be a 1-D array`, posiciones de Marian) y pesa 185 MB (encoder 51 MB; total ≈ 236 MB), por encima de los 100 MB por archivo de GitHub Pages. La comprobación de traducción del workflow lo detectó y no se publicó. Calidad de OPUS-MT ja→es además modesta. Riesgo de cierre de Safari por memoria (≈ 100–300 MB): el Laboratorio lo detecta si la prueba no terminó. Alternativas evaluadas: NLLB-200 600M y M2M100 418M son demasiado grandes (> 500 MB) para Safari en iPhone. No verificable en este entorno (huggingface.co bloqueado). |
| Mapas | MapLibre GL 6 + PMTiles 4. El extracto se descarga entero a IndexedDB y una fuente PMTiles propia lee rangos del Blob (`blob.slice`), así que no se usa la red. Estilo sin etiquetas (no requiere glifos remotos). | El extracto de prueba (centro de Kioto, z ≤ 15, 6,2 MB) lo genera el workflow «Recursos offline» con `pmtiles extract` desde el build diario de Protomaps. Verificado en Chromium sin red. Etiquetas, búsqueda y extractos completos: siguiente fase. |
| GPS | `getCurrentPosition` solo al pulsar. | En modo avión puede tardar más. |
| Cámara | Compara `<input capture>` con `getUserMedia` en modo instalado. | iOS ha tenido fallos de `getUserMedia` en apps de pantalla de inicio: por eso se prueban ambos. |
| Conexión | `navigator.onLine` + petición real sin caché. | `onLine` puede decir «en línea» con una wifi sin salida: la comprobación real lo detecta. |

**Opciones para la fase del traductor:** (1) vía ja→en→es con los modelos ya convertidos de Xenova (probar
memoria y calidad en el iPhone con el Laboratorio) y alojarlos en Pages si caben (< 95 MB por archivo);
(2) reintentar la conversión directa con las versiones con que se convirtieron los modelos Xenova
(transformers 4.3x + optimum 1.1x) y partir los pesos en datos externos de < 95 MB; (3) diccionario/frases
offline sin red neuronal como respaldo.

### Recursos offline grandes y límites de GitHub Pages
GitHub Pages: sitio ≤ 1 GB, archivos ≤ 100 MB, ancho de banda orientativo 100 GB/mes. El CI falla si el sitio
supera 900 MB o algún archivo 95 MB. El workflow manual **Recursos offline** genera una vez el extracto de mapa
y el modelo de traducción y los guarda en la rama `offline-assets`; cada despliegue los copia a `/offline/`.
Así los despliegues no dependen de servicios externos.

**Para los mapas completos de la siguiente fase** (varias ciudades, decenas o cientos de MB), alternativas
gratuitas: (1) extractos por ciudad < 95 MB cada uno en la propia GitHub Pages (Tokio, Kioto, Osaka…);
(2) publicarlos como *assets* de GitHub Releases (hasta 2 GB por archivo) descargados por la app — no admiten
CORS directo, por lo que habría que comprobarlo; (3) Cloudflare R2 (10 GB gratis, admite CORS y rangos) si las
dos anteriores no bastan. Recomendación: (1).

### Licencias
OpenStreetMap: ODbL — la atribución «© OpenStreetMap» debe verse en el mapa (control de atribución de
MapLibre). Protomaps basemap: datos OSM con licencia ODbL. OPUS-MT: CC-BY 4.0 (atribución en README).
Tesseract: Apache 2.0. Noto Sans JP: OFL 1.1.

### Dependencias y seguridad
Versiones exactas. `maplibre-gl` 6.15, `pdfjs-dist` 6.4 y `react-router-dom` 7.18 se eligieron por avisos de
seguridad en versiones anteriores. `npm audit` informa de `sharp`/`onnxruntime-node` dentro de
`@huggingface/transformers`: son dependencias solo de Node, que el navegador nunca carga.


## Decisiones de la v0.4.0

- **Traducción en línea (MyMemory) en vez de local.** El usuario decidió que traductor y mapa se usan con
  conexión. Se retiraron Transformers.js, los modelos ONNX y su Laboratorio (la vía local no era viable: ver la fila
  histórica de arriba). El traductor hace OCR local con Tesseract (`jpn`/`jpn_vert`, se descarga ≈ 8 MB la primera
  vez) y envía solo el texto a `https://api.mymemory.translated.net/get` (`langpair=ja|es`).
  Límites: 500 bytes por petición (se trocea), 5 000 caracteres/día anónimos por IP, 50 000 con un email en el
  parámetro `de` (campo opcional en la pantalla, guardado en localStorage). Una IP compartida (datos móviles con
  CGNAT) puede agotar antes el límite; el email lo evita porque cuenta por email. Calidad de MyMemory ja→es:
  correcta para frases cortas y carteles, peor con texto largo o jerga. El proveedor está aislado en
  `translate.ts` por si hay que cambiarlo. **No se ha podido probar contra el servicio real desde el entorno de
  desarrollo** (red restringida): los tests usan respuestas simuladas.
- **Traducción sobre la foto:** una captura fija (no vídeo en directo). Tesseract tarda varios segundos por
  imagen en un móvil; un overlay en directo no es viable con este motor. La foto se reduce a 1 600 px.
- **Sin conexión:** `OnlineGate` (usa `navigator.onLine`) cubre Traductor y Mapa. `onLine` puede decir «en línea» con
  una wifi sin salida; en ese caso el traductor mostrará el error de red real al traducir.
- **Datos (esquema v2):** `Booking.legs` (tramos de vuelo), `Day.lodgingId`; se eliminan `Booking.confirmationCode`
  y los adjuntos `kind: 'code'`. La migración v2 borra esos datos (decisión de seguridad del usuario). El formato de
  copia sigue en la versión 1: las copias antiguas se sanean al importarlas (`parseBackup`).
- **Aeropuertos:** lista local de ≈ 110 aeropuertos (España, Europa, Oriente Medio, Asia, Japón, América,
  Oceanía) con código IATA, nombres en español y zona horaria; escrita a mano, no exhaustiva. Si falta uno, se
  escribe a mano. Al elegir aeropuerto se propone su zona horaria para la hora de salida/llegada.
- **Lectura del japonés en fotos reales:** una sola pasada con el modo automático de Tesseract no encontraba texto en
  fotos con carteles de color. Ahora se prueban hasta 4 pasadas (imagen normal e invertida, modo de texto disperso y
  automático; en vertical, bloque vertical y disperso) con la imagen en gris y contraste ampliado, y se suman los
  bloques que no se solapan. Se descartan párrafos con menos de 25 % de confianza y caracteres sueltos dudosos. Si no se
  encuentra nada, la pantalla enseña lo único que se leyó para poder diagnosticar. Coste: varios segundos por foto
  en el móvil (sin medir en iPhone).

## Decisiones de la v0.5.0

- **Notificaciones:** iOS permite notificaciones push en PWA instaladas (16.4+), pero exigen un servidor que las envíe;
  no hay API de notificaciones programadas en local en Safari. Alternativa adoptada: exportar `.ics` con `VALARM`
  (el Calendario del iPhone avisa sin conexión). UID estables (`act-<id>@nihon-trip`) para que reimportar actualice
  los eventos sin duplicarlos. Horas en UTC (el Calendario las muestra en la zona del teléfono).
- **Traductor «como Google Lens»:** no existe API de Google Lens. Opciones reales: (a) Google Cloud Vision + Translation
  con clave propia (cuota gratuita mensual, requiere cuenta con tarjeta; la clave debe guardarse solo en el móvil,
  nunca en el repositorio público, y restringirse a la dirección de la app y a esas dos APIs); (b) la cámara de iOS
  / app Traducir de Apple o Google Lens, que ya son precisas y gratis. Sin decisión del usuario, se mantiene
  Tesseract + MyMemory.
- **Días de vuelo y plan del día** son funciones puras (`dayEvents.ts`) para poder probarlas sin interfaz.

## Decisiones de la v0.6.0

- **Cotización euro/yen.** Tres orígenes, por orden: `referencia` (1 € = 177,32 ¥, 12 oct 2026, incluida en la app), `bce`
  (Frankfurter, `https://api.frankfurter.dev/v1/latest?base=EUR&symbols=JPY`, tipos de referencia del BCE, gratis, sin
  clave, CORS abierto) y `manual`. Se guarda en localStorage (`nihon.fx`) y se intenta actualizar al abrir una pantalla con
  importes si hay conexión y han pasado más de 6 h; la manual nunca se sobrescribe sola. El BCE publica un valor medio: el
  cambio real de la tarjeta o el cajero será algo peor, y así se avisa en la pantalla del conversor.
- **Importes:** `parseAmount` acepta «12.500», «1.234,50», «68,5»; un punto seguido de exactamente 3 cifras se entiende como
  separador de miles. Solo se convierten EUR y JPY.
- **Cómo llegar:** enlace universal `https://www.google.com/maps/dir/?api=1&destination=…&travelmode=…` (sin clave, sin
  coste). Origen: ubicación actual del teléfono. En iPhone abre la app de Google Maps si está instalada. Necesita conexión.
- **Esquema v3:** `Booking.guests`/`taxes`, `Activity.allDay`; se elimina `addressJa` de reservas y actividades (la migración
  borra el dato; las copias antiguas se sanean al importar).

## Decisiones de la v0.7.0

- **Animaciones:** solo CSS (`page-in` 220 ms al cambiar de ruta con `key={pathname}`, pulsaciones con `transform: scale`, `nav-pop`
  en el icono activo). Sin librerías ni JavaScript de animación; coste de memoria despreciable. `prefers-reduced-motion` las anula
  (regla global en `global.css`).
- **Calendario de inicio:** funciones puras en `models/calendar.ts` (cuadrícula lunes–domingo, marcas por día). La selección es
  estado local de la pantalla; al abrir se elige hoy (si es día del viaje) o el primer día con plan.

## Decisiones de la v0.8.0

- **Trenes:** mismo modelo de tramos que los vuelos, con `car`, `seat` y `fare` (esquema v4). La Suica no lleva asiento; el Shinkansen
  suele necesitar billete aparte. Estaciones en `models/stations.ts` (lista local, no exhaustiva; se puede escribir cualquiera).
  Google Maps recibe el nombre en inglés de la estación (`stationQuery`) para encontrarla mejor.
- **Fallo de CI (tests con red real):** en GitHub Actions hay Internet y las descargas automáticas de la cotización podían llegar durante
  otro test y cambiar los importes. Ahora los tests no tienen red (`setup.ts`) y, en la app, una descarga automática tardía nunca
  sustituye a una cotización escrita a mano (solo lo hace el botón «Actualizar»).
- **Seguridad (repositorio público):** auditados archivos e historial: sin claves, correos ni datos personales. La app no tiene secretos
  porque no usa servicios con clave. CSP en `index.html`: `default-src 'self'`; `connect-src` solo a `api.mymemory.translated.net` y
  `api.frankfurter.dev`; `script-src 'self' 'wasm-unsafe-eval'` (necesario para el lector de japonés); `object-src 'none'`. GitHub Pages
  no permite cabeceras HTTP propias, por eso va como `<meta>` (no cubre `frame-ancestors`). Los datos del viaje viven solo en el
  almacenamiento de cada iPhone y nunca se suben a GitHub.

## Decisiones de la v0.9.0 — compartir con la pareja

- **Servidor:** Cloudflare Worker (`cloudflare/worker.js`, público, sin secretos) + KV `DATA`. Plan gratuito sin tarjeta: 100.000
  peticiones/día y, en KV, 100.000 lecturas y 1.000 escrituras al día. Cada registro es una clave `sala:tipo:id` con metadatos
  `{u, d}` (fecha y marca de borrado); los adjuntos cifrados son `sala:blob:id` (máx. 20 MB). El Worker valida salas, claves y tamaños,
  acepta peticiones del navegador solo desde `https://agallegosns.github.io` (variable opcional `ALLOWED_ORIGINS`) y, al escribir, no
  sobrescribe un registro más reciente.
- **Cifrado:** `code → material = "nihon-trip|v1|" + código`. Sala = SHA-256("room|" + material) (64 hex; lo único que ve el
  servidor). Clave = HKDF-SHA-256 → AES-GCM 256, `extractable: false`. Cada registro: IV aleatoria de 12 bytes y AAD = su nombre
  (`bookings:id`), así el servidor no puede cambiar ni intercambiar registros sin que se detecte. Adjuntos: IV + cifrado, AAD `blob:id`.
- **Lo que el servidor sí ve:** nombres de claves (tipo e id aleatorio), cuántos registros hay, sus fechas de modificación, tamaños y la
  dirección IP de quien se conecta. No ve nombres de hoteles, fechas, direcciones, precios ni documentos.
- **Riesgos y límites asumidos:** quien tenga el código lee y escribe los datos (tratarlo como una contraseña; se puede cambiar:
  «Borrar los datos de la nube» + crear código nuevo). El código se guarda en localStorage del móvil: protege el móvil con código.
  Los relojes de los móviles deben estar en hora (gana el cambio con fecha más reciente). KV es de consistencia eventual: dos cambios
  casi simultáneos al mismo elemento pueden tardar una sincronización en converger.
- **Datos:** esquema v5 (`Day.updatedAt`, tabla `tombstones`). Un hook de Dexie actualiza `updatedAt` en cualquier modificación; los
  datos recibidos se escriben en una transacción marcada (`noTouchTx`) para conservar la fecha original.
- **Voz e IA (v0.10.0):** el Safari de iPhone NO ofrece `SpeechRecognition` en apps de la pantalla de inicio, así que se graba con
  `MediaRecorder` (iOS: audio/mp4), se convierte en el móvil a WAV mono 16 kHz (`src/voice/`) y el Worker lo transcribe con
  `@cf/openai/whisper-large-v3-turbo` (Workers AI, plan gratuito: 10 000 «neuronas»/día, sin tarjeta; al agotarse devuelve 429 y no cobra).
  La traducción usa `@cf/meta/m2m100-1.2b` y cae a MyMemory si falla. Para que cualquiera no pueda gastar la cuota, las rutas de IA exigen que
  la sala esté registrada (`/v1/join`, que guarda la marca `<sala>:meta`): solo quien tiene el código de pareja puede usarlas. El Worker
  no guarda audio ni texto. Hablar usa las voces del propio iPhone (`speechSynthesis`), sin servidor.
  **Sin verificar con la IA real:** no se podía llamar a Workers AI desde el entorno de desarrollo; los tests usan una IA simulada. El
  formato de idiomas de m2m100 no está claro en la documentación (nombres «japanese» o códigos «ja»): el Worker prueba ambos.
- **Curso de japonés (v0.11.0):** todo ejercicio es hablado (`src/features/learn/LessonPage.tsx`): se graba, el Worker transcribe con Whisper (`ja`) y `src/learn/score.ts` compara con las formas aceptadas de la frase (kana, kanji, cifras: Whisper puede escribir la misma frase de varias maneras; katakana se pasa a hiragana y se ignoran signos y espacios). Parecido ≥ 0,75 = bien; ≥ 0,5 = «casi». Tres intentos por frase; 10 puntos a la primera, 5 después. Lección superada con ≥ 60 % de aciertos; estrellas 1/2/3 con 60/75/90 %. Progreso en `localStorage` (`nihon.learn.v1`), por móvil, no sincronizado y no incluido en «Borrar datos del viaje». El romaji se genera desde la lectura en kana (`src/learn/romaji.ts`). **Limitación:** una IA de voz puede fallar con sonidos sueltos; por eso las lecciones usan palabras y frases, no letras sueltas. Contenido escrito por Claude, sin revisión nativa.
- **Pruebas:** el motor se prueba con el código REAL del Worker y un KV simulado (15 escenarios) y el Worker, además, en el motor
  workerd de Cloudflare en local. No se ha probado todavía contra el Worker desplegado ni con los dos iPhones.
