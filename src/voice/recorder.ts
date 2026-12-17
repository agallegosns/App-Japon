import { encodeWav, mixToMono, peakLevel, resample, STT_SAMPLE_RATE } from './wav';

/**
 * Grabación de voz con el micrófono (MediaRecorder) y conversión a WAV mono de 16 kHz, que es lo que entiende Whisper.
 * En iPhone el navegador graba en audio/mp4; en otros, en webm. El audio no se guarda: solo se envía para transcribirlo.
 */

export const MAX_RECORD_SECONDS = 45;
const MIN_SECONDS = 0.4;
const SILENCE_PEAK = 0.012;

export type VoiceErrorKind = 'unsupported' | 'denied' | 'empty' | 'failed';

export class VoiceError extends Error {
  constructor(
    message: string,
    public readonly kind: VoiceErrorKind,
  ) {
    super(message);
    this.name = 'VoiceError';
  }
}

export interface Recording {
  wav: Uint8Array<ArrayBuffer>;
  seconds: number;
}

export function canRecord(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
}

function pickMime(): string | undefined {
  for (const m of ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus']) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(m)) return m;
  }
  return undefined;
}

/** Decodifica el audio grabado y lo deja en mono a 16 kHz. */
export async function decodeToMono16k(blob: Blob): Promise<Float32Array> {
  const data = await blob.arrayBuffer();
  const Ctx = window.OfflineAudioContext ?? (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  if (!Ctx) throw new VoiceError('Este navegador no puede procesar el audio.', 'unsupported');
  const ctx = new Ctx(1, STT_SAMPLE_RATE, STT_SAMPLE_RATE);
  let buffer: AudioBuffer;
  try {
    buffer = await ctx.decodeAudioData(data);
  } catch {
    throw new VoiceError('No se pudo leer el audio grabado. Inténtalo otra vez.', 'failed');
  }
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  return resample(mixToMono(channels), buffer.sampleRate, STT_SAMPLE_RATE);
}

export class VoiceRecorder {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;
  private stopped: Promise<Blob> | null = null;

  /** `onAutoStop` se llama si se alcanza el máximo de duración (la grabación se detiene sola). */
  async start(onAutoStop?: () => void): Promise<void> {
    if (!canRecord()) throw new VoiceError('Este navegador no permite grabar voz dentro de la app.', 'unsupported');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
    } catch (e) {
      const name = e instanceof DOMException ? e.name : '';
      if (name === 'NotAllowedError' || name === 'SecurityError')
        throw new VoiceError('No hay permiso para usar el micrófono. Actívalo en Ajustes → Safari → Micrófono (o al pulsar de nuevo).', 'denied');
      throw new VoiceError('No se encontró ningún micrófono disponible.', 'failed');
    }
    const mime = pickMime();
    this.chunks = [];
    this.recorder = new MediaRecorder(this.stream, mime ? { mimeType: mime } : undefined);
    this.recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) this.chunks.push(ev.data);
    };
    const recorder = this.recorder;
    this.stopped = new Promise<Blob>((resolve) => {
      recorder.onstop = () => resolve(new Blob(this.chunks, { type: recorder.mimeType || mime || 'audio/mp4' }));
    });
    recorder.start();
    this.timer = setTimeout(() => {
      if (recorder.state === 'recording') {
        recorder.stop();
        onAutoStop?.();
      }
    }, MAX_RECORD_SECONDS * 1000);
  }

  private release(): void {
    clearTimeout(this.timer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  /** Detiene la grabación y devuelve el audio convertido. */
  async stop(): Promise<Recording> {
    const recorder = this.recorder;
    const stopped = this.stopped;
    if (!recorder || !stopped) throw new VoiceError('No hay ninguna grabación en curso.', 'failed');
    if (recorder.state === 'recording') recorder.stop();
    const blob = await stopped;
    this.release();
    this.recorder = null;
    this.stopped = null;
    if (blob.size === 0) throw new VoiceError('No se oyó nada. Habla más cerca del micrófono.', 'empty');
    const samples = await decodeToMono16k(blob);
    const seconds = samples.length / STT_SAMPLE_RATE;
    if (seconds < MIN_SECONDS || peakLevel(samples) < SILENCE_PEAK) throw new VoiceError('No se oyó nada. Habla más cerca del micrófono.', 'empty');
    return { wav: encodeWav(samples, STT_SAMPLE_RATE), seconds };
  }

  cancel(): void {
    const recorder = this.recorder;
    this.recorder = null;
    this.stopped = null;
    if (recorder && recorder.state === 'recording') {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.stop();
    }
    this.release();
  }
}
