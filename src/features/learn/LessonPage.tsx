import { Check, Ear, Eye, Mic, RotateCcw, Square, Turtle, Volume2, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ALL_LESSONS, acceptedForms, findLesson } from '../../learn/content';
import { toRomaji } from '../../learn/romaji';
import { judge, type Verdict } from '../../learn/score';
import { MAX_TRIES, buildSteps, summarize, xpFor, type StepOutcome } from '../../learn/session';
import { useProgress } from '../../learn/useProgress';
import { VoiceError, VoiceRecorder, canRecord, MAX_RECORD_SECONDS } from '../../voice/recorder';
import { playWav, stopPlayback } from '../../voice/playback';
import { canSpeak, speak, stopSpeaking, unlockSpeech } from '../../voice/tts';
import { useAi } from '../../voice/useAi';
import { Button, LinkButton } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Notice } from '../../ui/Notice';
import { OnlineGate } from '../../ui/OnlineGate';
import { PageHeader } from '../../ui/PageHeader';
import { errorMessage } from '../../ui/States';
import { Stars } from './LearnPage';
import '../translator/translator.css';
import './learn.css';

type Phase = 'ready' | 'recording' | 'working' | 'feedback';
const AUTO_NEXT_MS = 1800;
const BAR_SHAPE = [0.35, 0.6, 0.85, 1, 0.8, 1, 0.85, 0.6, 0.35];

interface Feedback {
  verdict: Verdict;
  heard: string;
  quiet: boolean;
}

export function LessonPage() {
  const { id } = useParams();
  const found = findLesson(id);
  return (
    <>
      <PageHeader title={found?.lesson.title ?? 'Lección'} subtitle={found ? `Nivel ${found.level.number} · ${found.level.title}` : undefined} back="/traductor/aprender" />
      {!found ? (
        <Notice tone="danger" role="alert">
          Esa lección no existe. <Link to="/traductor/aprender">Volver al curso</Link>
        </Notice>
      ) : (
        <OnlineGate feature="Las lecciones habladas">
          <Session key={found.lesson.id} lessonId={found.lesson.id} />
        </OnlineGate>
      )}
    </>
  );
}

function Session({ lessonId }: { lessonId: string }) {
  const lesson = findLesson(lessonId)!.lesson;
  const steps = useMemo(() => buildSteps(lesson), [lesson]);
  const ai = useAi();
  const { finishLesson } = useProgress();
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [outcomes, setOutcomes] = useState<StepOutcome[]>([]);
  const [tries, setTries] = useState(0);
  const [phase, setPhase] = useState<Phase>('ready');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [hint, setHint] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const recorder = useRef<VoiceRecorder | null>(null);
  const saved = useRef(false);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const speechId = useRef(0);
  const starting = useRef(false);
  const [preparing, setPreparing] = useState(false);
  const lastWav = useRef<Uint8Array<ArrayBuffer> | null>(null);

  const step = steps[index];
  const finished = index >= steps.length;
  const summary = useMemo(() => summarize(outcomes), [outcomes]);

  useEffect(
    () => () => {
      clearInterval(timer.current);
      stopPlayback();
      recorder.current?.cancel();
      stopSpeaking();
    },
    [],
  );

  // Al terminar, se anota el resultado una sola vez.
  useEffect(() => {
    if (finished && !saved.current && summary.completed && summary.stars > 0) {
      saved.current = true;
      finishLesson(lessonId, summary.stars as 1 | 2 | 3, summary.xp);
    }
  }, [finished, summary, finishLesson, lessonId]);

  // Tras acertar, la app pasa sola a la siguiente frase (o se puede pulsar «Siguiente» para ir antes).
  const advance = useRef<() => void>(() => undefined);
  useEffect(() => {
    if (phase !== 'feedback' || feedback?.verdict !== 'ok') return;
    try {
      navigator.vibrate?.(40);
    } catch {
      /* sin vibración */
    }
    const t = setTimeout(() => advance.current(), AUTO_NEXT_MS);
    return () => clearTimeout(t);
  }, [phase, feedback]);

  const say = (text: string, rate = 1) => {
    unlockSpeech();
    const id = ++speechId.current;
    setSpeaking(true);
    speak(text, 'ja', { rate })
      .catch((e: unknown) => setError(errorMessage(e)))
      .finally(() => {
        if (speechId.current === id) setSpeaking(false);
      });
  };
  const hush = () => {
    stopSpeaking();
    setSpeaking(false);
  };

  const enterStep = (nextIndex: number) => {
    setIndex(nextIndex);
    setTries(0);
    setFeedback(null);
    setHint(false);
    setError(null);
    setPhase('ready');
    const upcoming = steps[nextIndex];
    if (upcoming?.kind === 'repeat' && canSpeak()) say(upcoming.item.ja);
  };

  const start = () => {
    setStarted(true);
    const first = steps[0];
    if (first && canSpeak()) say(first.item.ja);
  };

  const finishStep = (passed: boolean, usedTries: number) => {
    setOutcomes((o) => [...o, { passed, tries: usedTries }]);
    enterStep(index + 1);
  };

  const begin = async () => {
    // Mientras se prepara el micrófono (casi un segundo) se ignoran más toques: si no, se abrirían dos grabaciones.
    if (starting.current || recorder.current) return;
    starting.current = true;
    setPreparing(true);
    setError(null);
    unlockSpeech();
    hush();
    try {
      // Se comprueba que el servidor está listo antes de grabar, para no hablar en vano.
      if (!(await ai.get())) throw new Error('Las lecciones necesitan «Compartir con tu pareja» activado.');
      const rec = new VoiceRecorder();
      try {
        await rec.start(() => void stop());
      } catch (e) {
        throw e instanceof VoiceError ? e : new Error(errorMessage(e));
      }
      recorder.current = rec;
      setSeconds(0);
      clearInterval(timer.current);
      timer.current = setInterval(() => setSeconds((n) => Math.min(n + 1, MAX_RECORD_SECONDS)), 1000);
      setPhase('recording');
    } catch (e) {
      setError(e instanceof Error ? e.message : errorMessage(e));
    } finally {
      starting.current = false;
      setPreparing(false);
    }
  };

  const stop = async () => {
    const rec = recorder.current;
    if (!rec || !step) return;
    recorder.current = null;
    clearInterval(timer.current);
    setPhase('working');
    try {
      const recording = await rec.stop();
      const client = await ai.get();
      if (!client) throw new Error('Las lecciones necesitan «Compartir con tu pareja» activado.');
      lastWav.current = recording.wav;
      const heard = (await client.transcribe(recording.wav, 'ja')).trim();
      const result = judge(heard, acceptedForms(step.item));
      setTries((t) => t + 1);
      setFeedback({ verdict: result.verdict, heard, quiet: recording.quiet });
      setPhase('feedback');
    } catch (e) {
      setError(e instanceof Error ? e.message : errorMessage(e));
      setPhase('ready');
    }
  };

  if (!ai.shared) {
    return (
      <Notice tone="warning">
        Las lecciones solo se activan con el código de pareja. Abre <Link to="/ajustes">Ajustes → Compartir con tu pareja</Link> y vuelve aquí.
      </Notice>
    );
  }
  if (!canRecord()) {
    return <Notice tone="warning">Este navegador no permite grabar voz dentro de la app, así que no se pueden hacer lecciones habladas aquí.</Notice>;
  }

  if (!started) {
    return (
      <Card>
        <div className="stack">
          <p>
            <strong>{lesson.goal}</strong>
          </p>
          <p className="muted small">
            {lesson.items.length} frases: primero las repites tras oírlas y luego las dices tú. Habla cerca del micrófono; la primera vez el iPhone pedirá
            permiso.
          </p>
          <Button variant="primary" block icon={<Volume2 size={22} />} onClick={start}>
            Empezar
          </Button>
        </div>
      </Card>
    );
  }

  if (finished) {
    const next = ALL_LESSONS[ALL_LESSONS.findIndex((l) => l.id === lessonId) + 1];
    return (
      <Card>
        <div className="stack">
          {summary.completed ? <Notice tone="success">¡Lección superada!</Notice> : <Notice tone="warning">Casi. Hace falta acertar al menos el 60 %: repite la lección.</Notice>}
          <p style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
            <Stars count={summary.stars} />
            <span>
              {summary.passed} de {summary.total} bien · <strong>+{summary.xp} puntos</strong>
            </span>
          </p>
          {summary.completed && next && (
            <LinkButton to={`/traductor/aprender/${next.id}`} variant="primary" block>
              Siguiente lección: {next.title}
            </LinkButton>
          )}
          <Button
            block
            icon={<RotateCcw size={20} />}
            onClick={() => {
              saved.current = false;
              setOutcomes([]);
              setIndex(0);
              setTries(0);
              setFeedback(null);
              setHint(false);
              setError(null);
              setPhase('ready');
              setStarted(false);
            }}
          >
            Repetir lección
          </Button>
          <LinkButton to="/traductor/aprender" variant="ghost" block>
            Volver al curso
          </LinkButton>
        </div>
      </Card>
    );
  }

  if (!step) return null;
  const item = step.item;
  const passed = feedback?.verdict === 'ok';
  const exhausted = feedback !== null && !passed && tries >= MAX_TRIES;
  const reveal = step.kind === 'repeat' || hint || exhausted || passed;
  advance.current = () => finishStep(passed, tries);
  const mood = phase === 'feedback' ? (passed ? 'is-ok' : exhausted ? 'is-miss' : 'is-retry') : phase === 'recording' ? 'is-rec' : '';

  return (
    <div className="stack">
      <div className="step-dots" role="progressbar" aria-label="Progreso de la lección" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={index}>
        {steps.map((s, i) => {
          const o = outcomes[i];
          const cls = o ? (o.passed ? 'done' : 'missed') : i === index ? 'now' : '';
          return <span key={`${s.kind}-${i}`} className={cls} />;
        })}
      </div>

      <div className={`lesson-card ${mood}`}>
        <p className="lesson-kind">
          {step.kind === 'repeat' ? <Volume2 size={16} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
          {step.kind === 'repeat' ? 'Escucha y repite' : 'Dilo en japonés'} · {index + 1} de {steps.length}
        </p>
        {step.kind === 'say' && <p className="lesson-es">{item.es}</p>}
        {reveal ? (
          <div className="lesson-reveal">
            <p className="lesson-ja" lang="ja">
              {item.ja}
            </p>
            <p className="lesson-romaji">{toRomaji(item.kana)}</p>
            {step.kind === 'repeat' && <p className="muted">{item.es}</p>}
          </div>
        ) : (
          <Button small icon={<Eye size={16} />} onClick={() => setHint(true)}>
            Ver pista
          </Button>
        )}
        {canSpeak() && reveal && (
          <div className="icon-row">
            {speaking ? (
              <Button small icon={<Square size={16} />} onClick={hush}>
                Parar
              </Button>
            ) : (
              <>
                <Button small icon={<Volume2 size={16} />} onClick={() => say(item.ja)}>
                  Escuchar
                </Button>
                <Button small icon={<Turtle size={16} />} onClick={() => say(item.ja, 0.6)}>
                  Más lento
                </Button>
              </>
            )}
          </div>
        )}
        {phase === 'feedback' && feedback && (
          <div className={`fb ${passed ? 'fb-ok' : feedback.verdict === 'close' ? 'fb-close' : 'fb-miss'}`} role="status">
            <span className="fb-icon" aria-hidden="true">
              {passed ? <Check size={22} /> : <X size={22} />}
            </span>
            <span>
              {passed ? (
                <>¡Muy bien! Te he entendido: «{feedback.heard}» · +{xpFor({ passed: true, tries })} puntos</>
              ) : exhausted ? (
                <>Sin puntos esta vez. Entendí «{feedback.heard || '…'}». Escucha la frase correcta y sigue.</>
              ) : (
                <>
                  {feedback.verdict === 'close' ? 'Casi.' : 'No te he entendido bien.'} Entendí «{feedback.heard || '…'}». Inténtalo otra vez ({tries} de {MAX_TRIES}).
                  {feedback.quiet && ' Se oyó muy bajito: acerca el móvil a la boca.'}
                </>
              )}
            </span>
          </div>
        )}
        {phase === 'feedback' && feedback && lastWav.current && (
          <div className="icon-row">
            <Button small icon={<Ear size={16} />} onClick={() => lastWav.current && playWav(lastWav.current)}>
              Oír mi grabación
            </Button>
          </div>
        )}
        {passed && phase === 'feedback' && <div className="auto-next" style={{ animationDuration: `${AUTO_NEXT_MS}ms` }} aria-hidden="true" />}
      </div>

      {error && (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      )}

      {phase === 'ready' && (
        <div className="mic-zone">
          <button type="button" className="mic-circle" aria-label={tries === 0 ? 'Hablar' : 'Intentarlo otra vez'} disabled={preparing} onClick={() => void begin()}>
            <Mic size={34} aria-hidden="true" />
          </button>
          <span className="muted small" role="status" aria-live="polite">
            {preparing ? 'Preparando el micrófono…' : 'Pulsa, espera «Te escucho» y habla'}
          </span>
          <button type="button" className="text-link" onClick={() => finishStep(false, MAX_TRIES)}>
            Saltar (no puedo hablar ahora)
          </button>
        </div>
      )}

      {phase === 'recording' && (
        <div className="mic-zone">
          <div className="mic-stage">
            <span className="mic-ring" aria-hidden="true" />
            <button type="button" className="mic-circle rec" aria-label="Terminar" onClick={() => void stop()}>
              <Square size={30} aria-hidden="true" />
            </button>
          </div>
          <div className="meter" aria-hidden="true">
            {BAR_SHAPE.map((w, i) => (
              <span key={i} style={{ ['--w' as string]: w, animationDelay: `${i * 90}ms` }} />
            ))}
          </div>
          <span role="status" aria-live="polite" className="muted small">
            Te escucho… {seconds} s · pulsa al terminar
          </span>
        </div>
      )}

      {phase === 'working' && (
        <div className="mic-zone" role="status" aria-live="polite">
          <span className="thinking" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="muted">Comprobando tu pronunciación…</span>
        </div>
      )}

      {phase === 'feedback' && feedback && (
        <div className="stack">
          {passed || exhausted ? (
            <Button variant="primary" block onClick={() => finishStep(passed, tries)}>
              Siguiente
            </Button>
          ) : (
            <div className="mic-zone">
              <button type="button" className="mic-circle" aria-label="Intentarlo otra vez" disabled={preparing} onClick={() => void begin()}>
                <Mic size={34} aria-hidden="true" />
              </button>
              <span className="muted small">{preparing ? 'Preparando el micrófono…' : 'Pulsa para intentarlo otra vez'}</span>
              {canSpeak() && (
                <Button small icon={<Volume2 size={16} />} onClick={() => say(item.ja)}>
                  Escuchar de nuevo
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
