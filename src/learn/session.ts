import { ALL_LESSONS, type Item, type Lesson } from './content';

/**
 * Una lección mezcla ejercicios hablados y de elegir:
 * 1. «repeat»: oír cada frase y repetirla (voz).
 * 2. «pick-es» / «pick-ja»: ver la frase en japonés y elegir qué significa, o al revés (sin voz).
 * 3. «say»: decir en japonés la frase que se ve en español (voz).
 * Sin voz (en la calle, en el avión…) la lección se hace solo con ejercicios de elegir.
 */

export type VoiceKind = 'repeat' | 'say';
export type PickKind = 'pick-es' | 'pick-ja';
export type StepKind = VoiceKind | PickKind;

export interface VoiceStep {
  kind: VoiceKind;
  item: Item;
}
export interface PickStep {
  kind: PickKind;
  item: Item;
  /** Opciones en el orden en que se muestran; una es la correcta. */
  options: string[];
  answer: string;
}
export type Step = VoiceStep | PickStep;

export const MAX_TRIES = 3;
export const XP_FIRST_TRY = 10;
export const XP_RETRY = 5;
export const XP_PICK = 5;
export const PICK_OPTIONS = 4;

export const isPick = (s: Step): s is PickStep => s.kind === 'pick-es' || s.kind === 'pick-ja';

/** Mezcla determinista (misma lección → mismo orden): así se puede comprobar en las pruebas y nada depende del azar. */
function seeded(seed: string): () => number {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}
function shuffle<T>(list: T[], rnd: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

const show = (item: Item, kind: PickKind) => (kind === 'pick-es' ? item.es : item.ja);

/** Opciones falsas: primero de la misma lección, luego de las vecinas. Nunca dos opciones iguales. */
export function pickStep(lesson: Lesson, item: Item, kind: PickKind, seed: string): PickStep {
  const rnd = seeded(seed);
  const answer = show(item, kind);
  const pos = ALL_LESSONS.findIndex((l) => l.id === lesson.id);
  const pool = [
    ...shuffle(lesson.items, rnd),
    ...shuffle([...(ALL_LESSONS[pos - 1]?.items ?? []), ...(ALL_LESSONS[pos + 1]?.items ?? [])], rnd),
    ...shuffle(ALL_LESSONS.flatMap((l) => l.items), rnd),
  ];
  const wrong: string[] = [];
  for (const other of pool) {
    const text = show(other, kind);
    if (text !== answer && !wrong.includes(text)) wrong.push(text);
    if (wrong.length === PICK_OPTIONS - 1) break;
  }
  return { kind, item, answer, options: shuffle([answer, ...wrong], rnd) };
}

function rotated(items: Item[]): Item[] {
  const half = Math.ceil(items.length / 2);
  return [...items.slice(half), ...items.slice(0, half)];
}

export function buildSteps(lesson: Lesson, opts: { voice: boolean } = { voice: true }): Step[] {
  const items = lesson.items;
  if (!opts.voice) {
    // Sin voz: cada frase dos veces, una en cada sentido.
    const a = items.map((item, i) => pickStep(lesson, item, 'pick-es', `${lesson.id}:a${i}`));
    const b = rotated(items).map((item, i) => pickStep(lesson, item, 'pick-ja', `${lesson.id}:b${i}`));
    return [...a, ...b];
  }
  const repeat: Step[] = items.map((item) => ({ kind: 'repeat', item }));
  const picks: Step[] = items.map((item, i) => pickStep(lesson, item, i % 2 === 0 ? 'pick-es' : 'pick-ja', `${lesson.id}:p${i}`));
  const say: Step[] = rotated(items).map((item) => ({ kind: 'say', item }));
  return [...repeat, ...shuffle(picks, seeded(`${lesson.id}:mix`)), ...say];
}

/** Lo que queda de lección pasado a ejercicios de elegir (botón «Seguir sin voz»). */
export function withoutVoice(lesson: Lesson, steps: Step[], from: number): Step[] {
  return steps.map((s, i) => (i < from || isPick(s) ? s : pickStep(lesson, s.item, s.kind === 'repeat' ? 'pick-es' : 'pick-ja', `${lesson.id}:nv${i}`)));
}

export interface StepOutcome {
  passed: boolean;
  tries: number;
  /** Ejercicio de elegir (vale menos puntos que hablar). */
  pick?: boolean;
}

export function xpFor(outcome: StepOutcome): number {
  if (!outcome.passed) return 0;
  if (outcome.pick) return XP_PICK;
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
