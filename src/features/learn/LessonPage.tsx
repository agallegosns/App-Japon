import { Eye, Mic, RotateCcw, SkipForward, Square, Turtle, Volume2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ALL_LESSONS, acceptedForms, findLesson } from '../../learn/content';
import { toRomaji } from '../../learn/romaji';
import { judge, type Verdict } from '../../learn/score';
import { MAX_TRIES, buildSteps, summarize, xpFor, type StepOutcome } from '../../learn/session';
import { useProgress } from '../../learn/useProgress';
import { VoiceError, VoiceRecorder, canRecord, MAX_RECORD_SECONDS } from '../../voice/recorder';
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

interface Feedback {
  verdict: Verdict;
  heard: string;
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
  const recorder = useRef<VoiceRecorder | null>(null);
  const saved = useRef(false);

  const step = steps[index];
  const finished = index >= steps.length;
  const summary = useMemo(() => summarize(outcomes), [outcomes]);

  useEffect(
    () => () => {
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

  const say = (text: string, rate = 1) => {
    unlockSpeech();
    speak(text, 'ja', { rate }).catch((e: unknown) => setError(errorMessage(e)));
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
    setError(null);
    unlockSpeech();
    stopSpeaking();
    const rec = new VoiceRecorder();
    try {
      await rec.start(() => void stop());
    } catch (e) {
      setError(e instanceof VoiceError ? e.message : errorMessage(e));
      return;
    }
    recorder.current = rec;
    setPhase('recording');
  };

  const stop = async () => {
    const rec = recorder.current;
    if (!rec || !step) return;
    recorder.current = null;
    setPhase('working');
    try {
      const recording = await rec.stop();
      const client = await ai.get();
      if (!client) throw new Error('Las lecciones necesitan «Compartir con tu pareja» activado.');
      const heard = (await client.transcribe(recording.wav, 'ja')).trim();
      const result = judge(heard, acceptedForms(step.item));
      setTries((t) => t + 1);
      setFeedback({ verdict: result.verdict, heard });
      setPhase('feedback');
    } catch (e) {
      setError(e instanceof Error ? e.message : errorMessage(e));
      setPhase('ready');
    }
  };

  if (!ai.shared) {
    return (
      <Notice tone="warning">
        Las lecciones usan la IA de tu servidor, que solo se activa con el código de pareja. Abre <Link to="/ajustes">Ajustes → Compartir con tu pareja</Link> y
        vuelve aquí.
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
          <p>{lesson.goal}</p>
          <p className="muted small">
            {lesson.items.length} frases. Primero escuchas y repites cada una; después las dices tú desde el español. Habla despacio y cerca del micrófono: la
            primera vez el iPhone te pedirá permiso.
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

  return (
    <div className="stack-lg">
      <div
        className="learn-bar"
        role="progressbar"
        aria-label="Progreso de la lección"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={index}
      >
        <span style={{ width: `${(index / steps.length) * 100}%` }} />
      </div>

      <Card>
        <div className="stack">
          <p className="muted small">
            {step.kind === 'repeat' ? 'Escucha y repite' : 'Dilo en japonés'} · {index + 1} de {steps.length}
          </p>
          {step.kind === 'repeat' ? (
            <>
              <p className="learn-ja" lang="ja">
                {item.ja}
              </p>
              <p>{toRomaji(item.kana)}</p>
              <p className="muted">{item.es}</p>
            </>
          ) : (
            <>
              <p className="tr-big">{item.es}</p>
              {hint || exhausted || passed ? (
                <>
                  <p className="learn-ja" lang="ja">
                    {item.ja}
                  </p>
                  <p>{toRomaji(item.kana)}</p>
                </>
              ) : (
                <Button small icon={<Eye size={16} />} onClick={() => setHint(true)}>
                  Ver pista
                </Button>
              )}
            </>
          )}
          {canSpeak() && (
            <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
              {(step.kind === 'repeat' || hint || exhausted || passed) && (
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
        </div>
      </Card>

      {error && (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      )}

      {phase === 'ready' && (
        <div className="stack">
          <Button variant="primary" block className="tr-mic" icon={<Mic size={24} />} onClick={() => void begin()}>
            {tries === 0 ? 'Hablar' : 'Intentarlo otra vez'}
          </Button>
          <Button variant="ghost" block icon={<SkipForward size={18} />} onClick={() => finishStep(false, MAX_TRIES)}>
            Saltar (no puedo hablar ahora)
          </Button>
        </div>
      )}

      {phase === 'recording' && (
        <Card>
          <div className="stack">
            <p role="status" aria-live="polite" style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
              <span className="tr-rec-dot" aria-hidden="true" />
              Te escucho… (máximo {MAX_RECORD_SECONDS} s)
            </p>
            <Button variant="primary" block className="tr-mic" icon={<Square size={22} />} onClick={() => void stop()}>
              Terminar
            </Button>
          </div>
        </Card>
      )}

      {phase === 'working' && (
        <Card>
          <p role="status" aria-live="polite">
            Comprobando tu pronunciación…
          </p>
        </Card>
      )}

      {phase === 'feedback' && feedback && (
        <div className="stack">
          {passed ? (
            <Notice tone="success" role="status">
              ¡Muy bien! Te he entendido: «{feedback.heard}» · +{xpFor({ passed: true, tries })} puntos
            </Notice>
          ) : exhausted ? (
            <Notice tone="warning" role="status">
              Sin puntos esta vez. Entendí «{feedback.heard || '…'}». Escucha la frase correcta y sigue.
            </Notice>
          ) : (
            <Notice tone="info" role="status">
              {feedback.verdict === 'close' ? 'Casi.' : 'No te he entendido bien.'} Entendí «{feedback.heard || '…'}». Inténtalo otra vez ({tries} de {MAX_TRIES}).
            </Notice>
          )}
          {passed || exhausted ? (
            <Button variant="primary" block onClick={() => finishStep(passed, tries)}>
              Siguiente
            </Button>
          ) : (
            <>
              <Button variant="primary" block className="tr-mic" icon={<Mic size={24} />} onClick={() => void begin()}>
                Intentarlo otra vez
              </Button>
              {canSpeak() && (
                <Button block icon={<Volume2 size={18} />} onClick={() => say(item.ja)}>
                  Escuchar de nuevo
                </Button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
