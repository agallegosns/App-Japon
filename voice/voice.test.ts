import { normalizePeak, padSilence } from './wav';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { encodeWav, mixToMono, peakLevel, resample } from './wav';
import { pickVoice, speak, stopSpeaking } from './tts';

describe('audio WAV', () => {
  it('mezcla canales a mono promediando', () => {
    expect(Array.from(mixToMono([new Float32Array([1, 0]), new Float32Array([0, 1])]))).toEqual([0.5, 0.5]);
    expect(mixToMono([]).length).toBe(0);
  });

  it('reduce 48 kHz a 16 kHz promediando y conserva la duración', () => {
    const input = new Float32Array(48_000).fill(0.5);
    const out = resample(input, 48_000, 16_000);
    expect(out.length).toBe(16_000);
    expect(out[100]).toBeCloseTo(0.5, 5);
    const rampa = resample(new Float32Array([0, 3, 6, 9, 12, 15]), 48_000, 16_000);
    expect(Array.from(rampa)).toEqual([3, 12]);
  });

  it('sube la frecuencia por interpolación y no cambia si coincide', () => {
    const out = resample(new Float32Array([0, 1]), 8_000, 16_000);
    expect(out.length).toBe(4);
    expect(out[1]).toBeCloseTo(0.5, 5);
    const igual = new Float32Array([0.1, 0.2]);
    expect(resample(igual, 16_000, 16_000)).toBe(igual);
  });

  it('empaqueta un WAV válido de 16 bits mono', () => {
    const wav = encodeWav(new Float32Array([0, 1, -1, 2, -2]), 16_000);
    const view = new DataView(wav.buffer);
    const ascii = (o: number, n: number) => String.fromCharCode(...wav.slice(o, o + n));
    expect(ascii(0, 4)).toBe('RIFF');
    expect(ascii(8, 4)).toBe('WAVE');
    expect(ascii(36, 4)).toBe('data');
    expect(wav.length).toBe(44 + 10);
    expect(view.getUint32(4, true)).toBe(wav.length - 8);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(16_000);
    expect(view.getUint32(40, true)).toBe(10);
    expect(view.getInt16(46, true)).toBe(32767);
    expect(view.getInt16(48, true)).toBe(-32768);
    expect(view.getInt16(50, true)).toBe(32767); // recorta lo que se pasa de 1
    expect(view.getInt16(52, true)).toBe(-32768);
  });

  it('mide el nivel máximo', () => {
    expect(peakLevel(new Float32Array([0.1, -0.7, 0.3]))).toBeCloseTo(0.7);
    expect(peakLevel(new Float32Array(0))).toBe(0);
  });
});

describe('voz del dispositivo', () => {
  const voice = (lang: string, name = lang, local = true) => ({ lang, name, localService: local, default: false, voiceURI: name }) as SpeechSynthesisVoice;

  it('elige una voz de japonés o de español, y null si no hay', () => {
    const voices = [voice('en-US'), voice('es-MX', 'mx'), voice('es-ES', 'es'), voice('ja_JP', 'kyoko')];
    expect(pickVoice(voices, 'ja')?.name).toBe('kyoko');
    expect(pickVoice(voices, 'es')?.name).toBe('es');
    expect(pickVoice([voice('en-US')], 'ja')).toBeNull();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function fakeSynth(outcome: 'end' | 'error' | 'canceled') {
    const spoken: { text: string; lang: string; rate: number }[] = [];
    const synth = {
      cancel: vi.fn(),
      getVoices: () => [voice('ja-JP', 'kyoko')],
      speak: (u: { text: string; lang: string; rate: number; onend?: () => void; onerror?: (e: { error: string }) => void }) => {
        spoken.push({ text: u.text, lang: u.lang, rate: u.rate });
        queueMicrotask(() => (outcome === 'end' ? u.onend?.() : u.onerror?.({ error: outcome === 'canceled' ? 'canceled' : 'synthesis-failed' })));
      },
    };
    vi.stubGlobal('speechSynthesis', synth);
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    vi.stubGlobal(
      'SpeechSynthesisUtterance',
      class {
        text: string;
        lang = '';
        rate = 1;
        voice: unknown = null;
        constructor(text: string) {
          this.text = text;
        }
      },
    );
    return { synth, spoken };
  }

  it('habla en japonés con la velocidad pedida', async () => {
    const { spoken } = fakeSynth('end');
    await speak('こんにちは', 'ja', { rate: 0.7 });
    expect(spoken).toEqual([{ text: 'こんにちは', lang: 'ja-JP', rate: 0.7 }]);
  });

  it('parar a propósito no es un error, pero un fallo real sí', async () => {
    fakeSynth('canceled');
    await expect(speak('a', 'es')).resolves.toBeUndefined();
    fakeSynth('error');
    await expect(speak('a', 'es')).rejects.toThrow(/No se pudo reproducir/);
    stopSpeaking();
  });
});

describe('mejora del audio antes de enviarlo', () => {
  it('sube el volumen de lo bajito sin pasar de 12 veces y deja intacto lo que ya suena fuerte', () => {
    const quiet = normalizePeak(new Float32Array([0.05, -0.1, 0.02]));
    expect(Math.max(...Array.from(quiet).map(Math.abs))).toBeCloseTo(0.9, 5);
    const veryQuiet = normalizePeak(new Float32Array([0.01, -0.02]));
    expect(Math.abs(veryQuiet[1] ?? 0)).toBeCloseTo(0.24, 5);
    const loud = new Float32Array([0.9, -0.5]);
    expect(normalizePeak(loud)).toBe(loud);
    expect(normalizePeak(new Float32Array(3)).length).toBe(3);
  });

  it('añade silencio por delante y por detrás', () => {
    const out = padSilence(new Float32Array([1, 1]), 16000, 300);
    expect(out.length).toBe(2 + 2 * 4800);
    expect(out[4800]).toBe(1);
    expect(out[0]).toBe(0);
    expect(out[out.length - 1]).toBe(0);
  });
});
