import { Mic, Square, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { VoiceError, VoiceRecorder, canRecord, MAX_RECORD_SECONDS } from '../../voice/recorder';
import { canSpeak, speak, stopSpeaking, unlockSpeech, type SpeechLang } from '../../voice/tts';
import { useAi } from '../../voice/useAi';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Notice } from '../../ui/Notice';
import { errorMessage } from '../../ui/States';
import { getStoredEmail, translateText, type Lang } from './translate';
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
  const [turns, setTurns] = useState<Turn[]>([]);
  const recorder = useRef<VoiceRecorder | null>(null);
  const nextId = useRef(1);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  useEffect(
    () => () => {
      clearInterval(timer.current);
      recorder.current?.cancel();
      stopSpeaking();
    },
    [],
  );

  const supported = canRecord();

  const begin = async (side: Who) => {
    setError(null);
    unlockSpeech(); // tiene que ocurrir en el toque del usuario
    const rec = new VoiceRecorder();
    try {
      await rec.start(() => void finish());
    } catch (e) {
      setError(e instanceof VoiceError ? e.message : errorMessage(e));
      return;
    }
    recorder.current = rec;
    setWho(side);
    setSeconds(0);
    setStep('recording');
    clearInterval(timer.current);
    timer.current = setInterval(() => setSeconds((s) => Math.min(s + 1, MAX_RECORD_SECONDS)), 1000);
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

  // `finish` se llama desde un temporizador: necesita ver siempre el lado actual.
  const whoRef = useRef<Who>('me');
  useEffect(() => {
    whoRef.current = who;
  }, [who]);

  const listen = (turn: Turn) => {
    unlockSpeech();
    speak(turn.text, turn.to as SpeechLang).catch((e: unknown) => setError(errorMessage(e)));
  };

  if (!supported) {
    return <Notice tone="warning">Este navegador no permite grabar voz dentro de la app. Usa la pestaña Texto (con el micrófono del teclado del iPhone).</Notice>;
  }

  return (
    <div className="stack-lg">
      {!ai.shared && (
        <Notice tone="warning">
          La voz usa la IA de tu propio servidor, que solo se activa con el código de pareja. Abre{' '}
          <Link to="/ajustes">Ajustes → Compartir con tu pareja</Link> y crea el código (aunque luego no uses el segundo móvil). Mientras tanto, la
          pestaña Texto funciona sin eso.
        </Notice>
      )}
      {error && (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      )}

      {step === 'idle' && (
        <div className="stack">
          <Button variant="primary" block className="tr-mic" icon={<Mic size={24} />} disabled={!ai.shared} onClick={() => void begin('me')}>
            Hablo yo (español → japonés)
          </Button>
          <Button block className="tr-mic" icon={<Mic size={24} />} disabled={!ai.shared} onClick={() => void begin('other')}>
            Habla la otra persona (japonés → español)
          </Button>
        </div>
      )}

      {step === 'recording' && (
        <Card>
          <div className="stack">
            <p role="status" aria-live="polite" style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
              <span className="tr-rec-dot" aria-hidden="true" />
              Escuchando {who === 'me' ? 'en español' : 'en japonés'}… {seconds} s
            </p>
            <Button variant="primary" block className="tr-mic" icon={<Square size={22} />} onClick={() => void finish()}>
              Terminar y traducir
            </Button>
            <Button
              variant="ghost"
              block
              onClick={() => {
                recorder.current?.cancel();
                recorder.current = null;
                clearInterval(timer.current);
                setStep('idle');
              }}
            >
              Cancelar
            </Button>
          </div>
        </Card>
      )}

      {step === 'working' && (
        <Card>
          <p role="status" aria-live="polite">
            Traduciendo lo que has dicho…
          </p>
        </Card>
      )}

      {turns.length === 0 && step === 'idle' && ai.shared && (
        <p className="muted small">Pulsa uno de los botones, habla y pulsa «Terminar». Lo que digas en español sale escrito en japonés y se reproduce en voz alta.</p>
      )}

      {turns.map((t) => (
        <Card key={t.id} className={t.who === 'me' ? 'tr-bubble-me' : 'tr-bubble-other'}>
          <div className="stack">
            <p className="muted small">{t.who === 'me' ? 'Tú dijiste' : 'Han dicho'}: {t.heard}</p>
            <p className="tr-big" lang={t.to}>
              {t.text}
            </p>
            {canSpeak() && (
              <Button small icon={<Volume2 size={16} />} onClick={() => listen(t)}>
                Escuchar
              </Button>
            )}
          </div>
        </Card>
      ))}

      <details>
        <summary>Privacidad y límites de la voz</summary>
        <div className="stack" style={{ marginTop: 'var(--sp-2)' }}>
          <p className="small">
            El micrófono solo se activa mientras grabas. El audio se envía a tu Worker de Cloudflare, que lo transcribe con la IA Whisper y lo
            descarta: no se guarda. Solo funciona con el código de pareja activado y con Internet. El uso gratuito diario de Cloudflare es
            limitado; si se agota, la app lo dirá y volverá a funcionar al día siguiente.
          </p>
          <p className="small">
            Las frases del historial se borran al salir de esta pantalla. La voz que habla es la del iPhone: si no oyes nada, comprueba que no
            está en silencio.
          </p>
        </div>
      </details>
    </div>
  );
}
