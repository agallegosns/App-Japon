import { describe, expect, it } from 'vitest';
import { judge, normalizeJa, similarity } from './score';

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
});
