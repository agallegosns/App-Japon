import { ArrowLeftRight, ClipboardCopy, Languages, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { canSpeak, speak, stopSpeaking, unlockSpeech } from '../../voice/tts';
import { useAi } from '../../voice/useAi';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { copyText } from '../../ui/copy';
import { Notice } from '../../ui/Notice';
import { errorMessage } from '../../ui/States';
import { useToast } from '../../ui/Toast';
import { getStoredEmail, translateText, TranslateError, type Lang, type Translated } from './translate';
import './translator.css';

const NAMES: Record<Lang, string> = { es: 'Español', ja: 'Japonés' };

/** Traducir texto escrito o dictado con el micrófono del teclado del iPhone. Funciona sin código de pareja (con MyMemory). */
export function TextPanel() {
  const toast = useToast();
  const ai = useAi();
  const [from, setFrom] = useState<Lang>('es');
  const [text, setText] = useState('');
  const [result, setResult] = useState<(Translated & { to: Lang }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const to: Lang = from === 'es' ? 'ja' : 'es';

  useEffect(
    () => () => {
      abort.current?.abort();
      stopSpeaking();
    },
    [],
  );

  const run = async () => {
    unlockSpeech();
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    setBusy(true);
    setError(null);
    try {
      const client = ai.shared ? await ai.get().catch(() => null) : null;
      const out = await translateText(text, from, to, { ai: client, email: getStoredEmail(), signal: ctl.signal });
      setResult({ ...out, to });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setError(e instanceof TranslateError ? e.message : errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const swap = () => {
    setFrom(to);
    if (result) setText(result.text);
    setResult(null);
    setError(null);
  };

  const copy = async (value: string) => {
    try {
      await copyText(value);
      toast.show('Traducción copiada');
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div className="stack-lg">
      <div className="stack">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', justifyContent: 'space-between' }}>
          <strong>{NAMES[from]}</strong>
          <Button small icon={<ArrowLeftRight size={16} />} onClick={swap}>
            Cambiar a {NAMES[to].toLowerCase()}
          </Button>
        </div>
        <label className="field-label" htmlFor="tx-input">
          Escribe o dicta en {NAMES[from].toLowerCase()}
        </label>
        <textarea
          id="tx-input"
          className="input"
          rows={4}
          lang={from}
          maxLength={1000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={from === 'es' ? '¿Dónde está la estación?' : '駅はどこですか'}
        />
        <p className="muted small">Para dictar, pulsa el micrófono del teclado del iPhone.</p>
        <Button variant="primary" block icon={<Languages size={20} />} disabled={busy || !text.trim()} onClick={() => void run()}>
          {busy ? 'Traduciendo…' : `Traducir a ${NAMES[to].toLowerCase()}`}
        </Button>
      </div>

      {error && (
        <Notice tone="danger" role="alert">
          {error}
        </Notice>
      )}

      {result && (
        <Card>
          <div className="stack">
            <p className="tr-big" lang={result.to}>
              {result.text}
            </p>
            <p className="muted small">{result.engine === 'ia' ? 'Traducido con tu IA de Cloudflare' : 'Traducido con MyMemory'}</p>
            <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
              {canSpeak() && (
                <Button small icon={<Volume2 size={16} />} onClick={() => { unlockSpeech(); speak(result.text, result.to).catch((e: unknown) => setError(errorMessage(e))); }}>
                  Escuchar
                </Button>
              )}
              <Button small icon={<ClipboardCopy size={16} />} onClick={() => void copy(result.text)}>
                Copiar
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
