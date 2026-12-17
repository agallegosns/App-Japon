/** Kana → romaji (Hepburn sencillo, sin macrones: las vocales largas se escriben dobles, como suenan). */

const BASE: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'o', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ゔ: 'vu',
};

/** Sílabas con ゃゅょ pequeñas. */
const YOON: Record<string, string> = { ゃ: 'a', ゅ: 'u', ょ: 'o' };
const YOON_BASE: Record<string, string> = {
  き: 'ky', ぎ: 'gy', し: 'sh', じ: 'j', ち: 'ch', ぢ: 'j', に: 'ny', ひ: 'hy', び: 'by', ぴ: 'py', み: 'my', り: 'ry',
};
/** Combinaciones con vocal pequeña, para palabras extranjeras (ファ, ティ…). */
const SMALL_VOWEL: Record<string, string> = {
  ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo', てぃ: 'ti', でぃ: 'di', うぃ: 'wi', うぇ: 'we', うぉ: 'wo',
  しぇ: 'she', ちぇ: 'che', じぇ: 'je', つぁ: 'tsa', ゔぁ: 'va', ゔぃ: 'vi', ゔぇ: 've', ゔぉ: 'vo',
};

export function toHiragana(text: string): string {
  let out = '';
  for (const ch of text.normalize('NFKC')) {
    const c = ch.codePointAt(0) ?? 0;
    out += c >= 0x30a1 && c <= 0x30f6 ? String.fromCodePoint(c - 0x60) : ch;
  }
  return out;
}

export function toRomaji(text: string): string {
  const s = Array.from(toHiragana(text));
  let out = '';
  let doubleNext = false;
  let lastVowel = '';
  const push = (syl: string) => {
    let piece = syl;
    if (doubleNext) {
      piece = syl.startsWith('ch') ? `t${syl}` : `${syl[0] ?? ''}${syl}`;
      doubleNext = false;
    }
    out += piece;
    const v = /[aiueo]$/.exec(piece);
    lastVowel = v ? v[0] : '';
  };
  for (let i = 0; i < s.length; i++) {
    const ch = s[i] ?? '';
    const next = s[i + 1] ?? '';
    if (ch === 'っ') {
      doubleNext = true;
    } else if (ch === 'ー') {
      out += lastVowel;
    } else if (SMALL_VOWEL[ch + next]) {
      push(SMALL_VOWEL[ch + next] ?? '');
      i++;
    } else if (next in YOON && ch in YOON_BASE) {
      const head = YOON_BASE[ch] ?? '';
      const vowel = YOON[next] ?? '';
      // しゃ→sha, じゅ→ju, ちょ→cho: la «y» se pierde tras sh/ch/j.
      push(head + vowel);
      i++;
    } else if (ch === 'ん') {
      const after = BASE[next] ?? '';
      push(/^[aiueoy]/.test(after) ? "n'" : 'n');
    } else if (ch in BASE) {
      push(BASE[ch] ?? '');
    } else if (ch === ' ' || ch === '　') {
      out += ' ';
      lastVowel = '';
    } else if (/[、，,]/.test(ch)) {
      out += ',';
    } else if (/[。．.]/.test(ch)) {
      out += '.';
    } else if (/[？?]/.test(ch)) {
      out += '?';
    } else if (/[！!]/.test(ch)) {
      out += '!';
    } else {
      out += ch;
    }
  }
  return out;
}
