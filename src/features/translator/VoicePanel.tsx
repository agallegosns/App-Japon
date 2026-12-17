import { Maximize2, Mic, Square, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { VoiceError, VoiceRecorder, canRecord, MAX_RECORD_SECONDS } from '../../voice/recorder';
import { canSpeak, speak, stopSpeaking, unlockSpeech, type SpeechLang } from '../../voice/tts';
import { useAi } from '../../voice/useAi';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Notice } from '../../ui/Notice';
import { errorMessage } from '../../ui/States';
import { BigText } from './BigText';
import { getStoredEmail, translateText, type Lang } from './translate';
import '../learn/learn.css';
import './translator.css';

type Who = 'me' | 'other';
type Step = 'idle' | 'recording' | 'working';

interface Turn {
  id: number;
  who: Who;
  heard: string;
  text: string;
  to: Lang;
}

const MAX_TURNS = 20;

const SIDES: Record<Who, { from: Lang; to: Lang }> = {
  me: { from: 'es', to: 'ja' },
  other: { from: 'ja', to: 'es' },
};

/** Conversación por voz: hablas en español y sale en japonés (escrito grande y en voz alta); la otra persona habla en japonés y lo lees en español. */
export function VoicePanel() {
  const ai = useAi();
  const [step, setStep] = useState<Step>('idle');
  const [who, setWho] = useState<Who>('me');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const starting = useRef(false);
  const [preparing, setPreparing] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [big, setBig] = useState<Turn | null>(null);
  const recorder = useRef<VoiceRecorder | null>(null);
  const nextId = useRef(1);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  // `finish` se llama también desde un temporizador: necesita ver siempre el lado actual.
  const whoRef = useRef<Who>('me');

  useEffect(
    () => () => {
      clearInterval(timer.current);
      recorder.current?.cancel();
      stopSpeaking();
    },
    [],
  );

  const begin = async (side: Who) => {
    // Mientras se prepara el micrófono se ignoran más toques: si no, se abrirían dos grabaciones.
    if (starting.current || recorder.current) return;
    starting.current = true;
    setPreparing(true);
    setError(null);
    unlockSpeech(); // tiene que ocurrir en el toque del usuario
    try {
      // Antes de grabar, se comprueba que el servidor está listo: así no hablas para nada.
      if (!(await ai.get())) throw new Error('La voz necesita «Compartir con tu pareja» activado.');
      const rec = new VoiceRecorder();
      await rec.start(() => void finish());
      recorder.current = rec;
      whoRef.current = side;
      setWho(side);
      setSeconds(0);
      setStep('recording');
      clearInterval(timer.current);
      timer.current = setInterval(() => setSeconds((s) => Math.min(s + 1, MAX_RECORD_SECONDS)), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : errorMessage(e));
    } finally {
      starting.current = false;
      setPreparing(false);
    }
  };

  const finish = async () => {
    const rec = recorder.current;
    if (!rec) return;
    recorder.current = null;
    clearInterval(timer.current);
    setStep('working');
    const side = whoRef.current;
    const { from, to } = SIDES[side];
    try {
      const recording = await rec.stop();
      const client = await ai.get();
      if (!client) throw new Error('La voz necesita «Compartir con tu pareja» activado.');
      const heard = (await client.transcribe(recording.wav, from)).trim();
      if (!heard) throw new VoiceError('No he entendido nada. Prueba otra vez, más cerca y con menos ruido.', 'empty');
      const translated = await translateText(heard, from, to, { ai: client, email: getStoredEmail() });
      const turn: Turn = { id: nextId.current++, who: side, heard, text: translated.text, to };
      setTurns((t) => [turn, ...t].slice(0, MAX_TURNS));
      if (side === 'me' && canSpeak()) void speak(turn.text, to).catch((e: unknown) => setError(errorMessage(e)));
    } catch (e) {
      setError(e instanceof Error ? e.message : errorMessage(e));
    } finally {
      setStep('idle');
    }
  };

  const listen = (turn: Turn) => {
    unlockSpeech();
    speak(turn.text, turn.to as SpeechLang).catch((e: unknown) => setError(errorMessage(e)));
  };

  if (!canRecord()) {
    return <Notice tone="warning">Este navegador no permite grabar voz dentro de la app. Usa la pestaña Texto (con el micrófono del teclado del iPhone).</Notice>;
  }

  return (
    <div className="stack">
      {!ai.shared && (
        <Notice tone="warning">
          La voz solo se activa con el código de pareja. Abre <Link to="/ajustes">Ajustes → Compartir con tu pareja</Link> y crea el código. La pestaña
          Texto funciona sin eso.
        </Notice>
      )}
      {error && (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      )}

      {step === 'idle' && (
        <div className="voice-pair">
          <button type="button" className="voice-btn primary" disabled={!ai.shared || preparing} onClick={() => void begin('me')}>
            <Mic size={26} aria-hidden="true" />
            Hablo yo
            <small>español → japonés</small>
          </button>
          <button type="button" className="voice-btn" disabled={!ai.shared || preparing} onClick={() => void begin('other')}>
            <Mic size={26} aria-hidden="true" />
            Habla la otra persona
            <small>japonés → español</small>
          </button>
        </div>
      )}

      {step === 'recording' && (
        <Card>
          <div className="mic-zone">
            <p role="status" aria-live="polite">
              Escuchando {who === 'me' ? 'en español' : 'en japonés'}… {seconds} s
            </p>
            <button type="button" className="mic-circle rec" aria-label="Terminar y traducir" onClick={() => void finish()}>
              <Square size={30} aria-hidden="true" />
            </button>
            <span className="muted small">Pulsa cuando hayas terminado</span>
            <button
              type="button"
              className="text-link"
              onClick={() => {
                recorder.current?.cancel();
                recorder.current = null;
                clearInterval(timer.current);
                setStep('idle');
              }}
            >
              Cancelar
            </button>
          </div>
        </Card>
      )}

      {step === 'working' && (
        <Card>
          <p role="status" aria-live="polite" className="muted">
            Traduciendo lo que has dicho…
          </p>
        </Card>
      )}

      {preparing && (
        <p className="muted small" role="status" aria-live="polite">
          Preparando el micrófono…
        </p>
      )}
      {turns.length === 0 && step === 'idle' && !preparing && ai.shared && <p className="muted small">Pulsa un botón, habla y termina. Lo que digas en español sale en japonés, escrito y en voz alta.</p>}

      {turns.map((t) => (
        <Card key={t.id} className={`turn ${t.who === 'me' ? 'tr-bubble-me' : 'tr-bubble-other'}`}>
          <p className="muted small">
            {t.who === 'me' ? 'Tú dijiste' : 'Han dicho'}: {t.heard}
          </p>
          <p className="tr-big" lang={t.to}>
            {t.text}
          </p>
          <div className="icon-row">
            {canSpeak() && (
              <Button small icon={<Volume2 size={18} />} onClick={() => listen(t)}>
                Escuchar
              </Button>
            )}
            <Button small icon={<Maximize2 size={18} />} onClick={() => setBig(t)}>
              En grande
            </Button>
          </div>
        </Card>
      ))}

      <details>
        <summary className="muted small">Privacidad y límites de la voz</summary>
        <p className="small" style={{ marginTop: 'var(--sp-2)' }}>
          El micrófono solo se activa mientras grabas. El audio va a tu Worker de Cloudflare, que lo transcribe con la IA Whisper y lo descarta. Necesita
          Internet y el código de pareja. El uso gratuito diario es limitado; si se agota, la app lo dirá. El historial se borra al salir. La voz que habla
          es la del iPhone: si no oyes nada, comprueba que no está en silencio.
        </p>
      </details>

      {big && <BigText text={big.text} lang={big.to} onClose={() => setBig(null)} />}
    </div>
  );
}
