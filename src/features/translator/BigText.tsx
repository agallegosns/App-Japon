import { X } from 'lucide-react';
import { useEffect } from 'react';
import { Button } from '../../ui/Button';
import '../learn/learn.css';

/** Pantalla completa con el texto muy grande, para enseñárselo a alguien (conductor, camarero…). */
export function BigText({ text, lang, onClose }: { text: string; lang: 'ja' | 'es'; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="big-overlay" role="dialog" aria-modal="true" aria-label="Texto a pantalla completa">
      <p className="big-text" lang={lang}>
        {text}
      </p>
      <Button variant="primary" icon={<X size={22} />} onClick={onClose}>
        Cerrar
      </Button>
    </div>
  );
}
