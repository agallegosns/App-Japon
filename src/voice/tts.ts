/**
 * Voz del propio iPhone (speechSynthesis). Es gratuita, funciona sin conexión si la voz está instalada y no envía nada fuera.
 * La calidad depende de las voces del dispositivo: en iPhone, Ajustes → Accesibilidad → Contenido hablado → Voces → Japonés (Kyoko / Otoya).
 */

export type SpeechLang = 'ja' | 'es';

const BCP47: Record<SpeechLang, string> = { ja: 'ja-JP', es: 'es-ES' };

export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function pickVoice(voices: SpeechSynthesisVoice[], lang: SpeechLang): SpeechSynthesisVoice | null {
  const prefix = lang === 'ja' ? 'ja' : 'es';
  const matches = voices.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith(prefix));
  if (matches.length === 0) return null;
  const exact = matches.filter((v) => v.lang.replace('_', '-').toLowerCase() === BCP47[lang].toLowerCase());
  const pool = exact.length > 0 ? exact : matches;
  return pool.find((v) => v.localService) ?? pool[0] ?? null;
}

/** Hay que «desbloquear» la voz con un toque del usuario: Safari no deja hablar si antes pasó una espera de red. */
export function unlockSpeech(): void {
  if (!canSpeak()) return;
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    window.speechSynthesis.speak(u);
  } catch {
    // Sin voz disponible: speak() informará del problema cuando haga falta.
  }
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel();
}

export class SpeechError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SpeechError';
  }
}

/** Dice el texto en voz alta. Se resuelve al terminar. `rate` 1 = normal; 0.7 para frases lentas. */
export function speak(text: string, lang: SpeechLang, opts: { rate?: number } = {}): Promise<void> {
  if (!canSpeak()) return Promise.reject(new SpeechError('Este dispositivo no puede hablar en voz alta.'));
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = BCP47[lang];
  const voice = pickVoice(synth.getVoices(), lang);
  if (voice) utterance.voice = voice;
  utterance.rate = opts.rate ?? 1;
  return new Promise<void>((resolve, reject) => {
    const guard = setTimeout(() => resolve(), Math.max(8000, text.length * 600));
    utterance.onend = () => {
      clearTimeout(guard);
      resolve();
    };
    utterance.onerror = (ev) => {
      clearTimeout(guard);
      // «canceled» / «interrupted» ocurre al parar a propósito: no es un fallo.
      if (ev.error === 'canceled' || ev.error === 'interrupted') resolve();
      else reject(new SpeechError('No se pudo reproducir la voz. Comprueba que el iPhone no está en silencio y que hay una voz de japonés instalada.'));
    };
    synth.speak(utterance);
  });
}
