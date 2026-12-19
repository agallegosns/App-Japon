# Tareas

Leyenda: **[hecho]** implementado y probado en CI/Chromium · **[dispositivo]** pendiente de verificar en
iPhone · **[pendiente]** sin hacer · **[bloqueado]** depende de algo externo.

## Fase 1 — Base y Laboratorio

- [hecho] Proyecto Vite + React + TS estricto, ESLint, Vitest, versiones exactas y lockfile.
- [hecho] Manifest PWA con iconos propios (192, 512, maskable, apple-touch-icon); base `/App-Japon/`.
- [hecho] Service worker propio (Workbox injectManifest) que precachea la app completa (≈ 14 MB).
- [hecho] CI en GitHub Actions (typecheck, lint, tests, build, límites de Pages) y despliegue en `main`.
- [hecho] Laboratorio (`#/lab`, desde Ajustes) con «Copiar informe» y datos del dispositivo.
- [hecho] a) Almacenamiento: persist, estimate, 100 MB de Blobs escritos/releídos, contador de aperturas.
  Verificado en Chromium. **[dispositivo]**
- [hecho] b) OCR jpn + jpn_vert con recursos autoalojados y cacheados. Verificado en Chromium con y sin red
  (97 % y 100 %). **[dispositivo]**
- [hecho] c) Traducción con Transformers.js (ja→en→es con modelos Xenova desde Hugging Face), detección de
  cierre de Safari. **[dispositivo]** — no verificable en el entorno de desarrollo (Hugging Face bloqueado).
- [bloqueado] Modelo directo opus-mt-ja-es: la conversión con los scripts de Transformers.js 3.8.1 genera un
  decodificador que falla al ejecutarse (`Slice: Starts must be a 1-D array`) y pesa 185 MB (más de los
  100 MB por archivo de GitHub Pages; ≈ 236 MB en total). No se ha publicado. Ver ARCHITECTURE.md.
- [hecho] d) Mapas MapLibre + PMTiles desde archivo local en IndexedDB. Extracto de Kioto generado (6,2 MB)
  y verificado en Chromium sin red. **[dispositivo]**
- [hecho] e) GPS, f) Cámara (input capture vs getUserMedia), g) Conexión. **[dispositivo]**
- Workflow «Recursos offline»: ver la sección «Recursos offline».

## Fase 2 — Interfaz y navegación

- [hecho] Tokens (color, tipografía, espaciado, radios) y componentes: botón, tarjeta, campos, fecha/hora con
  zona, hoja inferior, diálogo de confirmación (con confirmación escrita), estados vacío/carga/error, toast,
  etiqueta de estado, segmentado, lista reordenable.
- [hecho] Navegación inferior fija (Viaje, Itinerario, Mapa, Traductor, Reservas) con safe areas.
- [hecho] Accesos a Ajustes y «Preparar Japón sin conexión» desde la cabecera de Viaje.
- [hecho] Mapa y Traductor: estado honesto «En desarrollo — próxima fase» con enlace al Laboratorio.
- [dispositivo] Revisar tamaños táctiles, safe areas (isla dinámica, barra de inicio) y Dynamic Type.

## Fase 3 — Reservas, itinerario y almacenamiento

- [hecho] Modelos y repositorios Dexie con esquema versionado y test de migración.
- [hecho] Reservas: crear/editar/eliminar (con confirmación), lista por fecha y por categoría, filtros, detalle,
  adjuntos (PDF, imagen, QR/código), visor a pantalla completa, dirección en japonés a pantalla completa,
  copiar dirección y localizador, enlaces externos, avisos de datos que faltan.
- [hecho] Itinerario: días y ciudades, vista diaria y cronológica, reordenar (arrastre y botones), añadir/
  eliminar paradas, asociar reservas, marcar hecha/omitida, copiar dirección, solapes y avisos.
- [hecho] Pantalla Viaje con cuenta atrás, día/ciudad actual, próxima actividad y reserva, accesos rápidos,
  información pendiente, aviso de copia y estado sin conexión. Estados vacíos con acción.
- [hecho] Ajustes: exportar (zip, hoja de compartir), importar con vista previa (combinar/reemplazar), borrar
  todo con doble confirmación, almacenamiento persistente y espacio, versión y búsqueda de actualización.
- [hecho] «Preparar Japón sin conexión» con comprobaciones reales; mapas y traducción «pendiente de fase».
- [hecho] Tests: CRUD de reservas y actividades, adjuntos, reordenación, solapes, exportar→importar, migraciones.
- [hecho] Recorrido completo probado en Chromium (crear, adjuntar, exportar, borrar, importar, modo sin conexión).
- [dispositivo] Hoja de compartir con el zip → Guardar en Archivos y AirDrop.
- [dispositivo] Importar el zip desde Archivos en el otro iPhone.
- [dispositivo] Visor de PDF real de una reserva (varias páginas, japonés).
- [dispositivo] Arrastre para reordenar con el dedo.
- [dispositivo] Pantalla completa del QR y que no se apague la pantalla (Wake Lock).
- [dispositivo] Aviso «Actualización disponible» tras un despliegue y que no se recargue sola.

## Recursos offline (workflow manual)

- [hecho] Extracto PMTiles del centro de Kioto (6,2 MB, Protomaps 4.15) en la rama `offline-assets`.
- [hecho] Primer intento de conversión de opus-mt-ja-es: la exportación a ONNX funcionó, pero la validación
  estricta rechazó el decodificador cuantizado (`ShapeInferenceError`). Corregido: se relaja solo ese caso y el
  workflow ahora comprueba que el modelo traduce de verdad con Transformers.js antes de publicarlo.
- [bloqueado] Conversión de opus-mt-ja-es: tres intentos. La exportación funciona, pero el decodificador
  fusionado cuantizado no se puede ejecutar (error real de ONNX Runtime en la comprobación de traducción) y su
  tamaño (185 MB) supera el límite de Pages. El workflow no publica nada que no traduzca o no quepa.

## v0.4.0 — Cambios pedidos por el usuario

- [hecho] Vuelos con escalas: tramos con aeropuerto, hora local y zona; duración de cada escala; aviso de escala corta.
- [hecho] Buscador de aeropuertos/ciudades sin conexión (p. ej. Hong Kong).
- [hecho] Alojamiento de cada noche en el Itinerario (automático por fechas o elegido a mano) y avisos de check-in/out.
- [hecho] Traductor solo con cámara (foto → OCR → traducción sobre la foto); aviso «Sin conexión en este momento».
- [hecho] Traductor y Mapa con conexión; «Preparar Japón sin conexión» limitado a reservas, documentos e itinerario.
- [hecho] Sin localizadores ni QR/códigos de barras; migración v2 y saneado de copias antiguas.
- [hecho] Retirada de la traducción local (Transformers.js) y de su Laboratorio.
- [dispositivo] Cámara en vivo en la app instalada (si falla: botón «Hacer una foto»).
- [dispositivo] Calidad del OCR con fotos reales (carteles, menús, máquinas) y tiempo de la primera carga.
- [dispositivo] Traducción real con MyMemory desde datos móviles y desde wifi; comprobar el aviso de límite diario.
- [dispositivo] Revisar el formulario de vuelo con teclado en el iPhone (buscador de aeropuertos).
- [hecho] Aviso de actualización rojo, grande y fijo arriba, con botón «Actualizar ahora».
- [hecho] Lector del traductor mejorado tras un fallo real («no se ha encontrado texto japonés» con fotos): contraste,
  imagen invertida (letras blancas sobre rojo/azul), modos de lectura disperso/automático y suma de resultados.
  Probado en Chromium con 3 fotos sintéticas (cartel rojo, menú, señal de estación) que antes no daban nada;
  la lectura sigue siendo imperfecta con fotos borrosas o muy inclinadas (límite de Tesseract).
- [pendiente] Borrar a mano `src/features/lab/TranslationLab.tsx` y `translation.worker.ts` (están vacíos a propósito).

## v0.5.0 — Diseño, itinerario y avisos

- [hecho] Itinerario rediseñado: cabecera compacta del día, actividades como línea de tiempo con la hora a la izquierda,
  alojamiento de la noche en un chip; «parada» pasa a «actividad» con una explicación en el estado vacío.
- [hecho] Días de vuelo diferenciados: chip rojo con avión en el selector y bloque «Día de vuelo» (ruta, horas locales, escalas).
- [hecho] Reservas del día (restaurantes, entradas, trenes) en el itinerario sin repetir las enlazadas desde una actividad.
- [hecho] Inicio: el itinerario de hoy (o del próximo día con plan) sustituye a «Próxima actividad»; tarjeta del viaje renovada.
- [hecho] Pulido general: tarjetas, títulos, accesos rápidos, barra inferior.
- [hecho] Avisos: exportación al Calendario del iPhone (.ics) con alarmas. Probado: formato, zonas horarias, escapes.
- [dispositivo] Que la hoja de compartir abra «Calendario» con el .ics y añada los eventos con sus avisos.
- [dispositivo] Revisar el aspecto del rediseño en el iPhone (tamaños, selector de ciudad, texto largo).
- [bloqueado] Notificaciones push reales: requieren un servidor de envío; descartado por la regla de no usar backend.
- [pendiente] Traductor más preciso con Google Cloud (Vision + Translation) usando una clave del usuario guardada solo
  en el móvil: pendiente de que el usuario decida si crea la cuenta (requiere tarjeta; cuota gratuita mensual).

## v0.6.0 — Yenes/euros, tasas, todo el día y formularios

- [hecho] Conversor yenes ↔ euros (pantalla propia + acceso en inicio) con cotización guardada, actualización del BCE con
  conexión y cotización manual. Probado: fórmulas, formato, lectura de importes, guardado y respuestas del servicio simuladas.
- [hecho] Precio de las reservas y tasas con su equivalente en la otra moneda (formulario y ficha).
- [hecho] Sección de tasas en alojamientos (personas, noches, por persona y noche / total, pagada, totales y por pagar).
- [hecho] Actividades de todo el día (modelo, formulario, tarjeta, inicio, calendario).
- [hecho] «Cómo llegar» con Google Maps (transporte público, a pie, coche) en actividades y alojamientos/restaurantes/entradas.
- [hecho] Dirección en japonés retirada (interfaz, modelo, copias antiguas y migración v3).
- [hecho] Formularios de reserva y actividad rediseñados; tarjeta de actividad con botón de hecho y menú de opciones.
- [dispositivo] Que «Cómo llegar» abra la app de Google Maps en el iPhone con la ruta desde la ubicación actual.
- [dispositivo] Actualización real de la cotización con conexión (no se pudo probar contra Frankfurter desde el entorno de desarrollo).
- [pendiente] Borrar a mano `src/features/bookings/JapaneseAddressView.tsx` del repositorio (ya no se usa; GitHub no deja borrar al subir).

## v0.6.1 — Actividades en línea de tiempo

- [hecho] Las actividades de cada día se muestran como una línea de tiempo compacta en una sola tarjeta (hora, punto y línea,
  título y lugar en pequeño, círculo para marcar como hecha) en lugar de una tarjeta grande por actividad.
- [hecho] Botón «Ordenar por hora» cuando las actividades no están en orden cronológico (el orden manual se respeta mientras no se pulse).
- [dispositivo] Arrastrar con el dedo en la línea de tiempo y que el botón de hecho sea cómodo de pulsar.

## v0.7.0 — Calendario de inicio, conversor en el menú y animaciones

- [hecho] Inicio con calendario mensual (L–D, días del viaje teñidos, marcas de vuelo/actividades/reservas/hotel, «Ir a hoy») y
  agenda automática del día seleccionado. Antes del viaje se selecciona el primer día con plan.
- [hecho] Botón ¥ ⇄ € en el menú superior de todas las pantallas: hoja con el conversor y acceso al conversor completo.
- [hecho] Animaciones solo con CSS: entrada de pantalla, pulsación de botones, icono activo de la barra inferior, agenda, marcar como hecha.
- [dispositivo] Que la barra superior no quede apretada en iPhone con tres botones y que las animaciones se sientan fluidas.
- [propuesta] Mapa: pendiente de decisión (ver conversación).
- [propuesta] Transportes (trenes entre ciudades): pendiente de decisión (ver conversación).

## v0.8.0 — Trenes, arreglo de CI y seguridad

- [hecho] Trenes por trayectos con transbordos, estaciones (≈ 50, con kanji), tipo de billete con Suica, vagón y asiento.
- [hecho] «Día de traslado» en itinerario, calendario e inicio; «Hoy te mueves de A a B»; avisos de transbordo justo y de asiento sin rellenar.
- [hecho] Calendario del iPhone con los trenes; rutas de Google Maps entre estaciones.
- [hecho] Arreglo del fallo de GitHub (tests con red real) y protección contra que una descarga tardía pise la cotización manual.
- [hecho] Auditoría del repositorio público y del historial (14 commits): sin claves, sin correos, sin datos del viaje.
- [hecho] Política de seguridad CSP en la app (solo código propio y los dos servicios usados). Probada: OCR, PDF, service worker y bloqueo de sitios no permitidos.
- [dispositivo] Que el buscador de estaciones y los campos de vagón y asiento sean cómodos en el iPhone.
- [propuesta] Compartir los datos con la pareja (sincronización) y repositorio privado: pendiente de decisión del usuario.

## v0.9.0 — Compartir con la pareja

- [hecho] Worker propio en Cloudflare (buzón cifrado, KV `DATA`) desplegado por el usuario y comprobado con `/v1/ping`.
- [hecho] Código secreto de 20 caracteres, cifrado AES-GCM, sala derivada por hash; registros y adjuntos cifrados.
- [hecho] Motor de sincronización por elemento (el último cambio gana), borrados con marcas, adjuntos, tandas; unirse con confirmación.
- [hecho] Pantalla «Compartir con tu pareja» (crear, unirse, mostrar/ocultar, enviar, sincronizar, dejar de compartir, borrar de la nube) y estado en el inicio.
- [hecho] Probado: cifrado, servidor (simulado y en el motor real de Cloudflare en local), 2 móviles simulados, navegador real.
- [dispositivo] Probar con los dos iPhones y el Worker real: crear código, unirse, editar en uno y ver en el otro, adjuntos.
- [dispositivo] Comprobar el límite gratuito de KV (1.000 escrituras al día) con un uso normal.
- [bloqueado] Notificaciones push cuando la pareja cambia algo (requieren más servidor): no se hace.

## v0.9.1 — Inicio más limpio

- [hecho] Calendario de una semana por defecto (≈ 1/4 de alto) con botón para ver el mes completo; flechas por semana.
- [hecho] Agenda del día con resumen («3 actividades · 1 vuelo · 1 reserva»).
- [hecho] «Próxima reserva» e «Información pendiente» fusionadas en una tarjeta («Lo próximo y lo pendiente»); lo pendiente va plegado.
- [hecho] Barra de estado compacta (conexión, datos protegidos, pareja) en lugar de una tarjeta alta; avisos y tarjeta del viaje más cortos.
- [dispositivo] Ver en el iPhone si la semana y los atajos quedan bien repartidos y cómodos de pulsar.

## v0.10.0 — Traductor por voz y texto

- [hecho] Traductor con pestañas Cámara | Voz | Texto (`src/features/translator/`).
- [hecho] Worker v2: `/v1/join` (registra la sala), `/v1/ai/translate` (m2m100) y `/v1/ai/stt` (Whisper large-v3-turbo); solo para salas registradas.
- [hecho] Grabación de voz (`src/voice/recorder.ts`): MediaRecorder → mono 16 kHz → WAV; probada en Chromium con micrófono simulado.
- [hecho] Voz del iPhone para hablar (`src/voice/tts.ts`, speechSynthesis ja-JP / es-ES).
- [dispositivo] Probar en los iPhones con el Worker real: permiso de micrófono, calidad de Whisper y m2m100 en japonés, voz japonesa instalada.
- [hecho] Curso de japonés hablado (v0.11.0): `src/learn/` (contenido, puntuación, progreso, sesión) y `src/features/learn/` (pantallas). 8 niveles, 24 lecciones.
- [dispositivo] Comprobar en el iPhone que Whisper puntúa bien el japonés hablado (umbral «bien» 0,75 en `src/learn/score.ts`; ajustarlo si es muy estricto o muy laxo).
- [pendiente] Que una persona nativa revise los niveles 6 y 7 (matices de cortesía) y las lecturas de todo el curso.
- [pendiente] Ideas siguientes: repaso espaciado de frases falladas, katakana, lecciones de lectura de kanji de carteles de estación.

## Siguientes fases (no empezar sin petición)

- [pendiente] Mapa con conexión (marcadores de actividades y alojamientos, ubicación GPS).
- [hecho] v0.11.1: traductor por voz y curso más compactos y amables (botón de micro redondo, niveles plegables, resultado en una línea, «En grande» para enseñar el texto). La app comprueba el servidor antes de grabar y avisa si el Worker tiene el código antiguo o falta el enlace «AI». `/v1/ping` informa de `ai`.
- [hecho] v0.12.0: página del traductor rediseñada: selector grande Voz / Texto / Cámara (empieza en Voz) y tarjeta destacada «Aprende japonés» con racha y siguiente lección.
- [hecho] v0.12.1: reconocimiento de voz más preciso: espera de 0,4 s antes de grabar y 0,45 s de cola al terminar, volumen normalizado, 0,3 s de silencio a cada lado, pista de vocabulario de la lección a Whisper (initial_prompt, con reintento sin ella), «Oír mi grabación» y aviso de volumen bajo. Worker actualizado en Cloudflare.
- [hecho] v0.13.0: ejercicios más dinámicos (puntos de progreso, medidor de voz en vivo, animaciones de acierto y fallo, avance automático tras acertar) y se quitan la pista de vocabulario y el control automático de ganancia del micrófono (la voz entendía peor). Itinerario por días rediseñado: días con día de la semana, navegación anterior/siguiente, contador de hechas y una tarjeta por actividad.
- [hecho] v0.13.1: se quita el medidor de volumen en vivo (podía estorbar a la grabación en iPhone; ahora son barras animadas, sin simular volumen), el botón de terminar ya no puede quedarse esperando (límite de 3 s) y «Escuchar» pasa a «Parar» mientras habla la voz.
- [hecho] v0.13.2: arreglado que no se pudiera parar la grabación en las lecciones (el aro animado tapaba el botón de parar; error de la v0.13.0). Además, un doble toque en «Hablar» ya no abre dos micrófonos (lección y traductor por voz). Probado con toques reales en Chromium: lección completa de 12 frases con fallos y reintentos. Tests de regresión añadidos.
- [hecho] v0.14.0: lecciones con ejercicios de elegir (¿qué significa? / ¿cómo se dice?, 4 opciones) entre los hablados; modo «Sin voz» (funciona sin conexión ni código de pareja) y botón «Seguir sin voz». Voz: el audio vuelve a enviarse sin subir volumen ni rellenar silencio (como la v0.11); el corrector acepta las grafías con kanji que elige Whisper (愛, 青, 聞く…), las grafías dobles (下さい/ください…) y la frase dentro de algo más largo (salvo palabras de 2 sílabas); si la IA no oye nada o se inventa una frase de subtítulos, no gasta intento.
- [pendiente] Medir el acierto de Whisper con voz real (no se pudo desde aquí): banco de 40 audios sintéticos listo para probar contra el servidor cuando haya Chrome en el PC.
