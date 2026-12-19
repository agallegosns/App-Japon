import { toHiragana } from './romaji';

/** Compara lo que ha dicho la persona (transcrito por Whisper) con lo que debía decir. */

/**
 * Una misma palabra se puede escribir de varias formas (下さい / ください, 有難う / ありがとう…). Whisper elige una al azar,
 * así que se pasa todo a una sola forma antes de comparar. Solo se incluyen grafías con UNA lectura posible: nada se da por bueno sin decirlo.
 */
const SPELLINGS: [RegExp, string][] = [
  [/下さい/g, 'ください'],
  [/有り?難う/g, 'ありがとう'],
  [/御座い/g, 'ござい'],
  [/宜しく/g, 'よろしく'],
  [/(分|解)かり/g, 'わかり'],
  [/頂きます/g, 'いただきます'],
  [/御?馳走様/g, 'ちそうさま'],
  [/御免なさい/g, 'ごめんなさい'],
  [/素晴らしい/g, 'すばらしい'],
  [/美味しい/g, 'おいしい'],
  [/お(勧|薦)め/g, 'おすすめ'],
  [/真っ直ぐ/g, 'まっすぐ'],
  [/初めまして/g, 'はじめまして'],
  [/大丈夫/g, 'だいじょうぶ'],
  [/お願い/g, 'おねがい'],
  [/すいません/g, 'すみません'],
];

/** Deja solo lo que cuenta al hablar: sin signos ni espacios, katakana pasado a hiragana y una sola grafía por palabra. */
export function normalizeJa(text: string): string {
  let out = text.normalize('NFKC');
  for (const [re, to] of SPELLINGS) out = out.replace(re, to);
  return toHiragana(out)
    .toLowerCase()
    .replace(/[\s、。，．,.!?！？「」『』（）()・…\-–—'"“”‘’:;：；~〜]/g, '');
}

/**
 * Frases que Whisper se inventa cuando apenas hay voz (vienen de los subtítulos con los que se entrenó).
 * Si sale una de estas, no se ha oído a la persona: se pide repetir SIN gastar un intento.
 */
const HALLUCINATIONS = ['ご視聴ありがとうございました', 'ご視聴ありがとうございます', 'チャンネル登録', '最後までご視聴', '字幕', 'お疲れ様でした', 'おやすみなさい', 'thankyou', 'thanksforwatching'];

export function looksLikeNoise(heard: string, accepted: string[]): boolean {
  const h = normalizeJa(heard);
  if (h.length === 0) return true;
  if (accepted.some((f) => h.includes(normalizeJa(f)))) return false;
  return HALLUCINATIONS.some((x) => h.includes(normalizeJa(x)));
}

function levenshtein(a: string[], b: string[]): number {
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = prev[0] ?? 0;
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = prev[j] ?? 0;
      prev[j] = Math.min(above + 1, (prev[j - 1] ?? 0) + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return prev[b.length] ?? 0;
}

/** Parecido entre 0 y 1 (1 = idéntico). */
export function similarity(a: string, b: string): number {
  const x = Array.from(normalizeJa(a));
  const y = Array.from(normalizeJa(b));
  const longest = Math.max(x.length, y.length);
  if (longest === 0) return 0;
  return 1 - levenshtein(x, y) / longest;
}

export type Verdict = 'ok' | 'close' | 'retry';

export const OK_THRESHOLD = 0.75;
export const CLOSE_THRESHOLD = 0.5;

export interface Judgement {
  verdict: Verdict;
  score: number;
}

/** Whisper puede escribir la misma frase en kana, con kanji o con cifras: se acepta cualquiera de las formas dadas. */
export function judge(heard: string, accepted: string[]): Judgement {
  let score = 0;
  const h = normalizeJa(heard);
  for (const form of accepted) {
    const f = normalizeJa(form);
    // Whisper a veces añade algo («あい、あい。», «はい、すみません»): si la frase entera está dentro, se ha dicho.
    // En palabras muy cortas solo vale la palabra sola o repetida («いいえ» contiene «いえ», pero no es lo mismo).
    if (f.length >= 3 ? h.includes(f) : f.length > 0 && h.split(f).join('') === '' && h.length > 0) return { score: 1, verdict: 'ok' };
    score = Math.max(score, similarity(heard, form));
  }
  return { score, verdict: score >= OK_THRESHOLD ? 'ok' : score >= CLOSE_THRESHOLD ? 'close' : 'retry' };
}
