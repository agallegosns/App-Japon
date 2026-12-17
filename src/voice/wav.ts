/** Utilidades de audio puras (sin navegador): mezclar a mono, cambiar la frecuencia y empaquetar como WAV. */

export const STT_SAMPLE_RATE = 16_000;

export function mixToMono(channels: Float32Array[]): Float32Array {
  const first = channels[0];
  if (!first) return new Float32Array(0);
  if (channels.length === 1) return first;
  const out = new Float32Array(first.length);
  for (const ch of channels) for (let i = 0; i < out.length; i++) out[i] = (out[i] ?? 0) + (ch[i] ?? 0) / channels.length;
  return out;
}

/** Cambia la frecuencia de muestreo. Al reducirla promedia las muestras de cada tramo (evita distorsión). */
export function resample(input: Float32Array, from: number, to: number): Float32Array {
  if (from === to || input.length === 0) return input;
  const ratio = from / to;
  const length = Math.max(1, Math.floor(input.length / ratio));
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const start = i * ratio;
    const end = Math.min(input.length, (i + 1) * ratio);
    if (ratio > 1) {
      const a = Math.floor(start);
      const b = Math.max(a + 1, Math.ceil(end));
      let sum = 0;
      for (let j = a; j < b && j < input.length; j++) sum += input[j] ?? 0;
      out[i] = sum / (Math.min(b, input.length) - a);
    } else {
      const a = Math.floor(start);
      const frac = start - a;
      const x0 = input[a] ?? 0;
      const x1 = input[Math.min(a + 1, input.length - 1)] ?? x0;
      out[i] = x0 + (x1 - x0) * frac;
    }
  }
  return out;
}

export function peakLevel(samples: Float32Array): number {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = Math.abs(samples[i] ?? 0);
    if (v > peak) peak = v;
  }
  return peak;
}

/** Sube el volumen de grabaciones bajas (hasta 12 veces) para que el pico llegue a ~0,9; no toca las que ya suenan fuerte. */
export function normalizePeak(samples: Float32Array, target = 0.9, maxGain = 12): Float32Array {
  const peak = peakLevel(samples);
  if (peak === 0) return samples;
  const gain = Math.min(maxGain, target / peak);
  if (gain <= 1.05) return samples;
  const out = new Float32Array(samples.length);
  for (let i = 0; i < samples.length; i++) out[i] = (samples[i] ?? 0) * gain;
  return out;
}

/** Añade silencio al principio y al final: Whisper reconoce mejor las palabras cortas si no empiezan de golpe. */
export function padSilence(samples: Float32Array, sampleRate: number, ms: number): Float32Array {
  const pad = Math.round((sampleRate * ms) / 1000);
  const out = new Float32Array(samples.length + pad * 2);
  out.set(samples, pad);
  return out;
}

/** WAV PCM de 16 bits, mono. */
export function encodeWav(samples: Float32Array, sampleRate: number = STT_SAMPLE_RATE): Uint8Array<ArrayBuffer> {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i] ?? 0));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Uint8Array(buffer);
}
