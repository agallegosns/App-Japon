import { ALL_LESSONS } from './content';

/** Progreso del curso: solo en este móvil (localStorage). No se sincroniza con la pareja: cada uno lleva el suyo. */

export const DAILY_GOAL = 30;
const KEY = 'nihon.learn.v1';

export interface LessonResult {
  stars: 1 | 2 | 3;
  /** Fecha (YYYY-MM-DD) de la última vez que se completó. */
  on: string;
}

export interface Progress {
  xp: number;
  lessons: Record<string, LessonResult>;
  /** Puntos ganados por día (YYYY-MM-DD). */
  days: Record<string, number>;
}

export const EMPTY_PROGRESS: Progress = { xp: 0, lessons: {}, days: {} };

/** Fecha local del dispositivo como YYYY-MM-DD. */
export function localDate(d: Date = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function addDays(date: string, delta: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return localDate(new Date(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + delta));
}

export function parseProgress(raw: string | null): Progress {
  if (!raw) return EMPTY_PROGRESS;
  try {
    const data = JSON.parse(raw) as Partial<Progress>;
    const lessons: Record<string, LessonResult> = {};
    for (const [id, r] of Object.entries(data.lessons ?? {})) {
      if (r && (r.stars === 1 || r.stars === 2 || r.stars === 3) && typeof r.on === 'string') lessons[id] = { stars: r.stars, on: r.on };
    }
    const days: Record<string, number> = {};
    for (const [d, xp] of Object.entries(data.days ?? {})) if (typeof xp === 'number' && xp > 0) days[d] = xp;
    return { xp: typeof data.xp === 'number' && data.xp > 0 ? data.xp : 0, lessons, days };
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function loadProgress(): Progress {
  try {
    return parseProgress(localStorage.getItem(KEY));
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function saveProgress(p: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Sin almacenamiento disponible (modo privado): el progreso de esta sesión no se conservará.
  }
}

export function resetProgress(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nada que borrar.
  }
}

/** Anota una lección terminada. Si ya estaba hecha, conserva las mejores estrellas. */
export function recordLesson(p: Progress, lessonId: string, stars: 1 | 2 | 3, xpGained: number, today: string): Progress {
  const before = p.lessons[lessonId];
  const best = before && before.stars > stars ? before.stars : stars;
  return {
    xp: p.xp + xpGained,
    lessons: { ...p.lessons, [lessonId]: { stars: best, on: today } },
    days: xpGained > 0 ? { ...p.days, [today]: (p.days[today] ?? 0) + xpGained } : p.days,
  };
}

export function todayXp(p: Progress, today: string): number {
  return p.days[today] ?? 0;
}

/** Días seguidos con puntos. Si hoy aún no has practicado, la racha sigue viva hasta que acabe el día. */
export function streak(p: Progress, today: string): number {
  let day = p.days[today] ? today : addDays(today, -1);
  let count = 0;
  while ((p.days[day] ?? 0) > 0) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}

export function isDone(p: Progress, lessonId: string): boolean {
  return !!p.lessons[lessonId];
}

/** Una lección se abre cuando la anterior está hecha (la primera siempre). */
export function isUnlocked(p: Progress, lessonId: string): boolean {
  const index = ALL_LESSONS.findIndex((l) => l.id === lessonId);
  if (index < 0) return false;
  if (index === 0) return true;
  const previous = ALL_LESSONS[index - 1];
  return !!previous && isDone(p, previous.id);
}

/** La primera lección sin hacer (la que toca ahora). */
export function nextLessonId(p: Progress): string | null {
  return ALL_LESSONS.find((l) => !isDone(p, l.id))?.id ?? null;
}
