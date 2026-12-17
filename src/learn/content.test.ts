import { describe, expect, it } from 'vitest';
import { ALL_LESSONS, LEVELS, acceptedForms, findLesson } from './content';
import { toRomaji } from './romaji';
import { judge } from './score';

const KANA_ONLY = /^[ぁ-ゖァ-ヺー、。！？ ]+$/;

describe('contenido del curso', () => {
  it('tiene niveles numerados y ordenados', () => {
    expect(LEVELS.map((l) => l.number)).toEqual(LEVELS.map((_, i) => i));
    expect(LEVELS.length).toBeGreaterThanOrEqual(8);
  });

  it('los identificadores son únicos y cada lección tiene 6 elementos', () => {
    const ids = ALL_LESSONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of ALL_LESSONS) expect(l.items).toHaveLength(6);
  });

  it('cada elemento tiene japonés, lectura solo en kana y significado', () => {
    for (const l of ALL_LESSONS)
      for (const it of l.items) {
        expect(it.ja.trim(), `${l.id}`).not.toBe('');
        expect(it.es.trim(), `${l.id}: ${it.ja}`).not.toBe('');
        expect(it.kana, `${l.id}: ${it.ja}`).toMatch(KANA_ONLY);
      }
  });

  it('ninguna frase se repite en todo el curso', () => {
    const all = ALL_LESSONS.flatMap((l) => l.items.map((i) => i.ja));
    expect(new Set(all).size).toBe(all.length);
  });

  it('todas las formas aceptadas puntúan como correctas', () => {
    for (const l of ALL_LESSONS)
      for (const it of l.items) for (const form of acceptedForms(it)) expect(judge(form, acceptedForms(it)).verdict).toBe('ok');
  });

  it('el romaji se genera sin caracteres japoneses', () => {
    for (const l of ALL_LESSONS)
      for (const it of l.items) expect(toRomaji(it.kana), `${l.id}: ${it.kana}`).toMatch(/^[a-z' ,.?!]+$/);
  });

  it('encuentra lecciones por id', () => {
    expect(findLesson('n1-saludos')?.level.number).toBe(1);
    expect(findLesson('nope')).toBeNull();
  });
});
