import type { Item, Lesson } from './content';

/**
 * Una lección = primero repetir cada frase tras oírla («repeat») y luego decirlas desde el español («say»), en otro orden.
 * Todo se responde hablando.
 */

export type StepKind = 'repeat' | 'say';

export interface Step {
  kind: StepKind;
  item: Item;
}

export const MAX_TRIES = 3;
export const XP_FIRST_TRY = 10;
export const XP_RETRY = 5;

export function buildSteps(lesson: Lesson): Step[] {
  const repeat: Step[] = lesson.items.map((item) => ({ kind: 'repeat', item }));
  // Segunda vuelta en orden distinto (determinista, para que sea comprobable): empieza por la mitad.
  const half = Math.ceil(lesson.items.length / 2);
  const reordered = [...lesson.items.slice(half), ...lesson.items.slice(0, half)];
  const say: Step[] = reordered.map((item) => ({ kind: 'say', item }));
  return [...repeat, ...say];
}

export interface StepOutcome {
  passed: boolean;
  tries: number;
}

export function xpFor(outcome: StepOutcome): number {
  if (!outcome.passed) return 0;
  return outcome.tries <= 1 ? XP_FIRST_TRY : XP_RETRY;
}

export interface LessonSummary {
  xp: number;
  passed: number;
  total: number;
  stars: 0 | 1 | 2 | 3;
  /** Se da por superada con al menos el 60 % de acierto. */
  completed: boolean;
}

export function summarize(outcomes: StepOutcome[]): LessonSummary {
  const total = outcomes.length;
  const passed = outcomes.filter((o) => o.passed).length;
  const ratio = total === 0 ? 0 : passed / total;
  const stars = ratio >= 0.9 ? 3 : ratio >= 0.75 ? 2 : ratio >= 0.6 ? 1 : 0;
  return { xp: outcomes.reduce((sum, o) => sum + xpFor(o), 0), passed, total, stars, completed: stars > 0 };
}
