import { describe, expect, it } from 'vitest';
import { ALL_LESSONS, acceptedForms } from './content';
import { judge, looksLikeNoise, normalizeJa, similarity } from './score';

describe('puntuación de la pronunciación', () => {
  it('normaliza signos, espacios y katakana', () => {
    expect(normalizeJa('ラーメン、 ください。')).toBe('らーめんください');
    expect(normalizeJa('1,000円')).toBe('1000円');
  });

  it('idénticas dan 1 y distintas dan poco', () => {
    expect(similarity('ありがとう', 'ありがとう')).toBe(1);
    expect(similarity('ありがとう', 'さようなら')).toBeLessThan(0.3);
    expect(similarity('', '')).toBe(0);
  });

  it('acepta cualquiera de las formas escritas (kana, kanji, cifras)', () => {
    expect(judge('水', ['みず', '水']).verdict).toBe('ok');
    expect(judge('1000円', ['せんえん', '千円', '1000円']).verdict).toBe('ok');
    expect(judge('こんにちわ', ['こんにちは', 'こんにちわ']).verdict).toBe('ok');
  });

  it('distingue bien, casi y otra vez', () => {
    expect(judge('おはようございます', ['おはようございます']).verdict).toBe('ok');
    expect(judge('おはようございま', ['おはようございます']).verdict).toBe('ok');
    expect(judge('おはようごさ', ['おはようございます']).verdict).toBe('close');
    expect(judge('おはよう', ['おはようございます']).verdict).toBe('retry');
    expect(judge('ありがとう', ['おはようございます']).verdict).toBe('retry');
    expect(judge('', ['あ']).verdict).toBe('retry');
  });

  it('una palabra corta escrita con kanji por la IA cuenta como dicha (あい → 愛)', () => {
    const item = (ja: string) => ALL_LESSONS.flatMap((l) => l.items).find((i) => i.ja === ja)!;
    for (const [said, heard] of [['あい', '愛'], ['あお', '青'], ['きく', '聞く'], ['さけ', '鮭'], ['ここ', '此処'], ['はい', 'ハイ']]) {
      expect(judge(heard!, acceptedForms(item(said!))).verdict, `${said} ← ${heard}`).toBe('ok');
    }
  });

  it('acepta la frase si la IA añade algo alrededor, pero no confunde palabras cortas', () => {
    expect(judge('はい、ラーメンを一つください。', ['ラーメンを一つください']).verdict).toBe('ok');
    expect(judge('あいあい', ['あい']).verdict).toBe('ok');
    expect(judge('いいえ', ['いえ', '家']).verdict).not.toBe('ok'); // «no» no es «casa»
    expect(judge('こんにちは', ['こんにちは']).verdict).toBe('ok');
  });

  it('da igual cómo escriba la IA las palabras con varias grafías', () => {
    expect(judge('これを下さい', ['これをください']).verdict).toBe('ok');
    expect(judge('有難うございます', ['ありがとうございます']).verdict).toBe('ok');
    expect(judge('すいません', ['すみません']).verdict).toBe('ok');
    expect(judge('宜しくお願いします', ['よろしくおねがいします']).verdict).toBe('ok');
  });

  it('no regala nada: una vocal larga o una palabra distinta siguen contando', () => {
    expect(judge('ビル', ['ビール']).verdict).not.toBe('ok');
    expect(judge('すし', ['さけ', '酒', '鮭']).verdict).toBe('retry');
  });

  it('reconoce lo que la IA se inventa cuando no hay voz (no gasta intento)', () => {
    expect(looksLikeNoise('', ['あい'])).toBe(true);
    expect(looksLikeNoise('ご視聴ありがとうございました', ['あい'])).toBe(true);
    expect(looksLikeNoise('ご視聴ありがとうございました。', ['ありがとうございます'])).toBe(true);
    expect(looksLikeNoise('ありがとうございます', ['ありがとうございます'])).toBe(false);
    expect(looksLikeNoise('かさ', ['あい'])).toBe(false); // una palabra equivocada sí es un intento
  });
});
