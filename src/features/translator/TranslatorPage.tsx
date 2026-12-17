import { Camera, ChevronRight, Flame, GraduationCap, Keyboard, Mic, type LucideIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { findLesson } from '../../learn/content';
import { DAILY_GOAL, loadProgress, localDate, nextLessonId, streak, todayXp } from '../../learn/progress';
import { OnlineGate } from '../../ui/OnlineGate';
import { PageHeader } from '../../ui/PageHeader';
import { CameraPanel } from './CameraPanel';
import { TextPanel } from './TextPanel';
import { VoicePanel } from './VoicePanel';

type Tab = 'voz' | 'texto' | 'camara';

const MODES: { value: Tab; label: string; hint: string; Icon: LucideIcon }[] = [
  { value: 'voz', label: 'Voz', hint: 'Hablar', Icon: Mic },
  { value: 'texto', label: 'Texto', hint: 'Escribir', Icon: Keyboard },
  { value: 'camara', label: 'Cámara', hint: 'Carteles', Icon: Camera },
];

/** Tarjeta grande del curso: lo primero que se ve tras elegir el modo, para que no pase desapercibido. */
function CourseBanner() {
  const progress = useMemo(() => loadProgress(), []);
  const today = localDate();
  const nextId = nextLessonId(progress);
  const next = nextId ? findLesson(nextId) : null;
  const days = streak(progress, today);
  const xp = Math.min(todayXp(progress, today), DAILY_GOAL);
  const started = Object.keys(progress.lessons).length > 0;
  return (
    <Link to={next ? `/traductor/aprender/${next.lesson.id}` : '/traductor/aprender'} className="course-banner">
      <span className="course-banner-icon" aria-hidden="true">
        <GraduationCap size={30} />
      </span>
      <span className="course-banner-body">
        <strong>Aprende japonés</strong>
        <span>{next ? (started ? `Siguiente: ${next.lesson.title}` : 'Curso hablado, desde cero') : 'Curso completado'}</span>
        <span className="course-banner-meta">
          <Flame size={14} aria-hidden="true" />
          {days} {days === 1 ? 'día' : 'días'} · hoy {xp}/{DAILY_GOAL}
        </span>
      </span>
      <ChevronRight size={24} aria-hidden="true" />
    </Link>
  );
}

export function TranslatorPage() {
  const [tab, setTab] = useState<Tab>('voz');
  return (
    <>
      <PageHeader title="Traductor" subtitle="Japonés y español" />
      <OnlineGate feature="El traductor">
        <div className="stack-lg">
          <div className="mode-grid" role="group" aria-label="Modo del traductor">
            {MODES.map(({ value, label, hint, Icon }) => (
              <button key={value} type="button" className="mode-card" aria-pressed={tab === value} onClick={() => setTab(value)}>
                <Icon size={28} aria-hidden="true" />
                <strong>{label}</strong>
                <span>{hint}</span>
              </button>
            ))}
          </div>
          <CourseBanner />
          {tab === 'voz' && <VoicePanel />}
          {tab === 'texto' && <TextPanel />}
          {tab === 'camara' && <CameraPanel />}
        </div>
      </OnlineGate>
    </>
  );
}
