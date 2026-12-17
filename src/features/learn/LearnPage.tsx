import { Flame, Lock, Mic, Star, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LEVELS } from '../../learn/content';
import { DAILY_GOAL, isDone, isUnlocked, localDate, nextLessonId, streak, todayXp } from '../../learn/progress';
import { useProgress } from '../../learn/useProgress';
import { useSync } from '../../sync/service';
import { Button, LinkButton } from '../../ui/Button';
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
  const goal = Math.min(100, Math.round((todayXp(progress, today) / DAILY_GOAL) * 100));
  const next = nextLessonId(progress);
  const days = streak(progress, today);

  return (
    <>
      <PageHeader title="Aprender japonés" subtitle="Siempre hablando: escuchas, repites y la app te corrige" back="/traductor" />
      <div className="stack-lg">
        {!config && (
          <Notice tone="warning">
            Las lecciones usan tu micrófono y la IA de tu servidor, que solo se activa con el código de pareja. Abre{' '}
            <Link to="/ajustes">Ajustes → Compartir con tu pareja</Link> para activarlo. Necesitas Internet para practicar.
          </Notice>
        )}

        <Card>
          <div className="stack">
            <div className="learn-stats">
              <div className="learn-stat">
                <Flame size={20} aria-hidden="true" />
                <strong>{days}</strong>
                <span className="muted small">{days === 1 ? 'día seguido' : 'días seguidos'}</span>
              </div>
              <div className="learn-stat">
                <Target size={20} aria-hidden="true" />
                <strong>{todayXp(progress, today)}</strong>
                <span className="muted small">puntos hoy</span>
              </div>
              <div className="learn-stat">
                <Star size={20} aria-hidden="true" />
                <strong>{progress.xp}</strong>
                <span className="muted small">puntos totales</span>
              </div>
            </div>
            <div
              className="learn-bar"
              role="progressbar"
              aria-label="Meta de hoy"
              aria-valuemin={0}
              aria-valuemax={DAILY_GOAL}
              aria-valuenow={Math.min(todayXp(progress, today), DAILY_GOAL)}
            >
              <span style={{ width: `${goal}%` }} />
            </div>
            <p className="muted small">Meta de hoy: {DAILY_GOAL} puntos (unos 5 minutos).</p>
            {next ? (
              <LinkButton to={`/traductor/aprender/${next}`} variant="primary" block icon={<Mic size={22} />}>
                {Object.keys(progress.lessons).length === 0 ? 'Empezar el curso' : 'Continuar'}
              </LinkButton>
            ) : (
              <Notice tone="success">Has completado todas las lecciones. Repite las que quieras para conseguir tres estrellas.</Notice>
            )}
          </div>
        </Card>

        {LEVELS.map((level) => (
          <Card
            key={level.id}
            title={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
                <span className="learn-level-num">{level.number}</span>
                {level.title}
              </span>
            }
          >
            <p className="muted small" style={{ marginBottom: 'var(--sp-2)' }}>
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
          </Card>
        ))}

        <Card>
          <p className="small">
            El progreso se guarda solo en este móvil (cada uno lleva el suyo). El contenido lo ha escrito Claude: los niveles 6 y 7 conviene que los
            revise una persona nativa, y la voz que corrige es una IA, así que puede equivocarse con algún sonido.
          </p>
          <Button variant="ghost" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            Volver arriba
          </Button>
        </Card>
      </div>
    </>
  );
}
