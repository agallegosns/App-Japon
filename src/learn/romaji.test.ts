import { describe, expect, it } from 'vitest';
import { toRomaji } from './romaji';

describe('kana → romaji', () => {
  it.each([
    ['ありがとうございます', 'arigatougozaimasu'],
    ['こんにちは', 'konnichiha'],
    ['しゃしん', 'shashin'],
    ['じゅう', 'juu'],
    ['ちょっと', 'chotto'],
    ['まって', 'matte'],
    ['いっしょ', 'issho'],
    ['まっちゃ', 'matcha'],
    ['ほんや', "hon'ya"],
    ['ぎんこう', 'ginkou'],
    ['ラーメン', 'raamen'],
    ['スイカ', 'suika'],
    ['ファミリー', 'famirii'],
    ['ティー', 'tii'],
    ['すみません', 'sumimasen'],
    ['はい、いいえ。', 'hai,iie.'],
    ['おねがいします ?', 'onegaishimasu ?'],
  ])('%s', (kana, romaji) => {
    expect(toRomaji(kana)).toBe(romaji);
  });
});
