import { beforeEach, describe, expect, it } from 'vitest';
import { ALL_LESSONS, LEVELS } from './content';
import { EMPTY_PROGRESS, isUnlocked, loadProgress, localDate, nextLessonId, parseProgress, recordLesson, resetProgress, saveProgress, streak, todayXp } from './progress';
import { buildSteps, summarize, xpFor } from './session';

const first = ALL_LESSONS[0]!.id;
const second = ALL_LESSONS[1]!.id;

describe('progreso del curso', () => {
  beforeEach(() => localStorage.clear());

  it('empieza vacío y solo la primera lección está abierta', () => {
    expect(isUnlocked(EMPTY_PROGRESS, first)).toBe(true);
    expect(isUnlocked(EMPTY_PROGRESS, second)).toBe(false);
    expect(isUnlocked(EMPTY_PROGRESS, 'no-existe')).toBe(false);
    expect(nextLessonId(EMPTY_PROGRESS)).toBe(first);
  });

  it('al completar una lección suma puntos, abre la siguiente y guarda las mejores estrellas', () => {
    let p = recordLesson(EMPTY_PROGRESS, first, 2, 40, '2027-01-10');
    expect(p.xp).toBe(40);
    expect(isUnlocked(p, second)).toBe(true);
    expect(nextLessonId(p)).toBe(second);
    p = recordLesson(p, first, 1, 20, '2027-01-11');
    expect(p.lessons[first]?.stars).toBe(2);
    expect(p.xp).toBe(60);
    expect(todayXp(p, '2027-01-11')).toBe(20);
  });

  it('cuando todo está hecho no queda lección pendiente', () => {
    let p = EMPTY_PROGRESS;
    for (const l of ALL_LESSONS) p = recordLesson(p, l.id, 3, 10, '2027-01-10');
    expect(nextLessonId(p)).toBeNull();
  });

  it('calcula la racha: sigue viva ayer, se rompe si faltan días', () => {
    const days = { '2027-01-08': 10, '2027-01-09': 5, '2027-01-10': 30 };
    const p = { ...EMPTY_PROGRESS, days };
    expect(streak(p, '2027-01-10')).toBe(3);
    expect(streak(p, '2027-01-11')).toBe(3);
    expect(streak(p, '2027-01-12')).toBe(0);
    expect(streak(EMPTY_PROGRESS, '2027-01-10')).toBe(0);
    expect(streak({ ...EMPTY_PROGRESS, days: { '2026-12-31': 5, '2027-01-01': 5 } }, '2027-01-01')).toBe(2);
  });

  it('se guarda y se recupera, y ignora datos corruptos', () => {
    saveProgress(recordLesson(EMPTY_PROGRESS, first, 3, 60, '2027-01-10'));
    expect(loadProgress().lessons[first]?.stars).toBe(3);
    expect(loadProgress().xp).toBe(60);
    expect(parseProgress('{no es json')).toEqual(EMPTY_PROGRESS);
    expect(parseProgress(JSON.stringify({ xp: 'x', lessons: { a: { stars: 9, on: 1 } }, days: { d: -3 } }))).toEqual(EMPTY_PROGRESS);
    resetProgress();
    expect(loadProgress()).toEqual(EMPTY_PROGRESS);
  });

  it('da la fecha local con ceros', () => {
    expect(localDate(new Date(2027, 0, 5))).toBe('2027-01-05');
  });
});

describe('sesión de una lección', () => {
  const lesson = LEVELS[1]!.lessons[0]!;

  it('primero repite todas las frases y luego las dice desde el español, en otro orden', () => {
    const steps = buildSteps(lesson);
    expect(steps).toHaveLength(12);
    expect(steps.slice(0, 6).map((s) => s.kind)).toEqual(Array(6).fill('repeat'));
    expect(steps.slice(6).map((s) => s.kind)).toEqual(Array(6).fill('say'));
    expect(steps.slice(6).map((s) => s.item.ja).sort()).toEqual(lesson.items.map((i) => i.ja).sort());
    expect(steps[6]?.item.ja).not.toBe(steps[0]?.item.ja);
  });

  it('puntúa 10 a la primera, 5 si hay que repetir y 0 si falla', () => {
    expect(xpFor({ passed: true, tries: 1 })).toBe(10);
    expect(xpFor({ passed: true, tries: 3 })).toBe(5);
    expect(xpFor({ passed: false, tries: 3 })).toBe(0);
  });

  it('da estrellas según el acierto y exige el 60 % para superarla', () => {
    const run = (ok: number, total = 12) => summarize(Array.from({ length: total }, (_, i) => ({ passed: i < ok, tries: 1 })));
    expect(run(12).stars).toBe(3);
    expect(run(11).stars).toBe(3);
    expect(run(9).stars).toBe(2);
    expect(run(8).stars).toBe(1);
    expect(run(7).completed).toBe(false);
    expect(run(7).stars).toBe(0);
    expect(run(12).xp).toBe(120);
    expect(summarize([]).completed).toBe(false);
  });
});
