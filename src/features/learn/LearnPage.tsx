import { ChevronRight, Flame, Lock, Mic, Star, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LEVELS } from '../../learn/content';
import { DAILY_GOAL, isDone, isUnlocked, localDate, nextLessonId, streak, todayXp } from '../../learn/progress';
import { useProgress } from '../../learn/useProgress';
import { useSync } from '../../sync/service';
import { LinkButton } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Notice } from '../../ui/Notice';
import { PageHeader } from '../../ui/PageHeader';
import './learn.css';

export function Stars({ count }: { count: number }) {
  return (
    <span className="learn-stars" role="img" aria-label={count === 0 ? 'Sin estrellas' : `${count} de 3 estrellas`}>
      {[1, 2, 3].map((n) => (
        <Star key={n} size={16} className={n <= count ? '' : 'off'} fill={n <= count ? 'currentColor' : 'none'} aria-hidden="true" />
      ))}
    </span>
  );
}

export function LearnPage() {
  const { progress } = useProgress();
  const { config } = useSync();
  const today = localDate();
  const xp = todayXp(progress, today);
  const goal = Math.min(100, Math.round((xp / DAILY_GOAL) * 100));
  const nextId = nextLessonId(progress);
  const days = streak(progress, today);
  const currentLevel = LEVELS.find((l) => l.lessons.some((x) => x.id === nextId)) ?? LEVELS[LEVELS.length - 1];
  const started = Object.keys(progress.lessons).length > 0;

  return (
    <>
      <PageHeader title="Aprender japonés" subtitle="Siempre hablando" back="/traductor" />
      <div className="stack">
        {!config && (
          <Notice tone="warning">
            Las lecciones usan el micrófono y la IA de tu servidor, que solo se activa con el código de pareja. Abre{' '}
            <Link to="/ajustes">Ajustes → Compartir con tu pareja</Link>. Necesitas Internet para practicar.
          </Notice>
        )}

        <Card>
          <div className="stack">
            <div className="chips">
              <span className="chip">
                <Flame size={16} aria-hidden="true" />
                {days} {days === 1 ? 'día seguido' : 'días seguidos'}
              </span>
              <span className="chip">
                <Target size={16} aria-hidden="true" />
                Hoy {Math.min(xp, DAILY_GOAL)}/{DAILY_GOAL}
              </span>
              <span className="chip">
                <Star size={16} aria-hidden="true" />
                {progress.xp} puntos
              </span>
            </div>
            <div className="learn-bar" role="progressbar" aria-label="Meta de hoy" aria-valuemin={0} aria-valuemax={DAILY_GOAL} aria-valuenow={Math.min(xp, DAILY_GOAL)}>
              <span style={{ width: `${goal}%` }} />
            </div>
            {nextId ? (
              <LinkButton to={`/traductor/aprender/${nextId}`} variant="primary" block icon={<Mic size={22} />}>
                {started ? 'Continuar' : 'Empezar el curso'}
              </LinkButton>
            ) : (
              <Notice tone="success">Has completado todas las lecciones. Repite las que quieras para conseguir tres estrellas.</Notice>
            )}
          </div>
        </Card>

        {LEVELS.map((level) => {
          const done = level.lessons.filter((l) => isDone(progress, l.id)).length;
          return (
            <Card key={level.id} className="learn-level">
              <details className="learn-details" open={level.id === currentLevel?.id}>
                <summary>
                  <span className="learn-level-num">{level.number}</span>
                  <span className="grow">
                    <strong>{level.title}</strong>
                    <span className="muted small" style={{ display: 'block' }}>
                      {done} de {level.lessons.length} lecciones
                    </span>
                  </span>
                  <ChevronRight size={20} className="chev" aria-hidden="true" />
                </summary>
                <p className="muted small" style={{ margin: 'var(--sp-1) 0 var(--sp-2)' }}>
                  {level.summary}
                </p>
                {level.lessons.map((lesson) => {
                  const open = isUnlocked(progress, lesson.id);
                  const result = progress.lessons[lesson.id];
                  const body = (
                    <>
                      <span className="grow">
                        <strong>{lesson.title}</strong>
                        <span className="muted small" style={{ display: 'block' }}>
                          {lesson.goal}
                        </span>
                      </span>
                      {open ? <Stars count={isDone(progress, lesson.id) ? (result?.stars ?? 0) : 0} /> : <Lock size={18} aria-label="Bloqueada" />}
                    </>
                  );
                  return open ? (
                    <Link key={lesson.id} to={`/traductor/aprender/${lesson.id}`} className="learn-lesson">
                      {body}
                    </Link>
                  ) : (
                    <div key={lesson.id} className="learn-lesson" aria-disabled="true">
                      {body}
                    </div>
                  );
                })}
              </details>
            </Card>
          );
        })}

        <details>
          <summary className="muted small">Sobre el curso</summary>
          <p className="small" style={{ marginTop: 'var(--sp-2)' }}>
            El progreso se guarda solo en este móvil (cada uno lleva el suyo). El contenido lo ha escrito Claude: los niveles 6 y 7 conviene que los revise
            una persona nativa, y la voz que corrige es una IA, así que puede equivocarse con algún sonido.
          </p>
        </details>
      </div>
    </>
  );
}
