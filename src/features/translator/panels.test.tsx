import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../ui/Toast';

const state = vi.hoisted(() => ({
  shared: true,
  transcribe: vi.fn(),
  translate: vi.fn(),
  recordError: null as Error | null,
  spoken: [] as { text: string; lang: string }[],
}));

vi.mock('../../voice/useAi', () => ({
  useAi: () => ({
    shared: state.shared,
    get: async () => (state.shared ? { transcribe: state.transcribe, translate: state.translate } : null),
  }),
}));

vi.mock('../../voice/recorder', () => {
  class VoiceError extends Error {
    constructor(
      message: string,
      public readonly kind: string,
    ) {
      super(message);
    }
  }
  class VoiceRecorder {
    async start() {
      if (state.recordError) throw state.recordError;
    }
    async stop() {
      return { wav: new Uint8Array(new ArrayBuffer(2000)), seconds: 2 };
    }
    cancel() {}
  }
  return { VoiceError, VoiceRecorder, canRecord: () => true, MAX_RECORD_SECONDS: 45 };
});

vi.mock('../../voice/tts', () => ({
  canSpeak: () => true,
  unlockSpeech: () => {},
  stopSpeaking: () => {},
  speak: async (text: string, lang: string) => {
    state.spoken.push({ text, lang });
  },
}));

import { TextPanel } from './TextPanel';
import { VoicePanel } from './VoicePanel';

function show(ui: React.ReactElement) {
  return render(
    <MemoryRouter>
      <ToastProvider>{ui}</ToastProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  state.shared = true;
  state.recordError = null;
  state.spoken = [];
  state.transcribe = vi.fn();
  state.translate = vi.fn();
});
afterEach(() => vi.restoreAllMocks());

describe('traductor por voz', () => {
  it('sin código de pareja explica qué hacer y no deja grabar', async () => {
    state.shared = false;
    show(<VoicePanel />);
    expect(screen.getByText(/solo se activa con el código de pareja/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Hablo yo/ })).toBeDisabled();
  });

  it('hablo en español: transcribe, traduce a japonés y lo dice en voz alta', async () => {
    state.transcribe.mockResolvedValue('¿Dónde está el baño?');
    state.translate.mockResolvedValue('トイレはどこですか');
    const user = userEvent.setup();
    show(<VoicePanel />);
    await user.click(screen.getByRole('button', { name: /Hablo yo/ }));
    expect(await screen.findByText(/Escuchando en español/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Terminar y traducir/ }));
    expect(await screen.findByText('トイレはどこですか')).toBeInTheDocument();
    expect(state.transcribe).toHaveBeenCalledWith(expect.any(Uint8Array), 'es');
    expect(state.translate).toHaveBeenCalledWith('¿Dónde está el baño?', 'es', 'ja');
    await waitFor(() => expect(state.spoken).toEqual([{ text: 'トイレはどこですか', lang: 'ja' }]));
    expect(screen.getByText(/Tú dijiste: ¿Dónde está el baño\?/)).toBeInTheDocument();
  });

  it('habla la otra persona: transcribe en japonés y muestra el español sin hablar solo', async () => {
    state.transcribe.mockResolvedValue('次の電車は五分後です');
    state.translate.mockResolvedValue('El próximo tren sale en cinco minutos');
    const user = userEvent.setup();
    show(<VoicePanel />);
    await user.click(screen.getByRole('button', { name: /Habla la otra persona/ }));
    await user.click(await screen.findByRole('button', { name: /Terminar y traducir/ }));
    expect(await screen.findByText('El próximo tren sale en cinco minutos')).toBeInTheDocument();
    expect(state.transcribe).toHaveBeenCalledWith(expect.any(Uint8Array), 'ja');
    expect(state.spoken).toEqual([]);
  });

  it('enseña el error si el micrófono está denegado o la IA falla', async () => {
    const { VoiceError } = await import('../../voice/recorder');
    state.recordError = new VoiceError('No hay permiso para usar el micrófono.', 'denied');
    const user = userEvent.setup();
    const view = show(<VoicePanel />);
    await user.click(screen.getByRole('button', { name: /Hablo yo/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No hay permiso para usar el micrófono.');
    view.unmount();

    state.recordError = null;
    state.transcribe.mockRejectedValue(new Error('Se ha agotado el límite diario gratuito de la IA.'));
    show(<VoicePanel />);
    await user.click(screen.getByRole('button', { name: /Hablo yo/ }));
    await user.click(await screen.findByRole('button', { name: /Terminar y traducir/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('límite diario');
    expect(screen.getByRole('button', { name: /Hablo yo/ })).toBeEnabled();
  });

  it('si no se entiende nada no inventa una traducción', async () => {
    state.transcribe.mockResolvedValue('   ');
    const user = userEvent.setup();
    show(<VoicePanel />);
    await user.click(screen.getByRole('button', { name: /Hablo yo/ }));
    await user.click(await screen.findByRole('button', { name: /Terminar y traducir/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No he entendido nada');
    expect(state.translate).not.toHaveBeenCalled();
  });
});

describe('traductor de texto', () => {
  it('traduce español → japonés con la IA y permite escuchar', async () => {
    state.translate.mockResolvedValue('駅はどこですか');
    const user = userEvent.setup();
    show(<TextPanel />);
    await user.type(screen.getByLabelText(/Escribe o dicta en español/), '¿Dónde está la estación?');
    await user.click(screen.getByRole('button', { name: /Traducir a japonés/ }));
    expect(await screen.findByText('駅はどこですか')).toBeInTheDocument();
    expect(screen.getByText(/Traducido con tu IA/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Escuchar' }));
    await waitFor(() => expect(state.spoken).toEqual([{ text: '駅はどこですか', lang: 'ja' }]));
  });

  it('sin código usa MyMemory y puede invertir el sentido', async () => {
    state.shared = false;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ responseData: { translatedText: 'ありがとう' }, responseStatus: 200 }))),
    );
    const user = userEvent.setup();
    show(<TextPanel />);
    await user.type(screen.getByLabelText(/Escribe o dicta en español/), 'Gracias');
    await user.click(screen.getByRole('button', { name: /Traducir a japonés/ }));
    expect(await screen.findByText('ありがとう')).toBeInTheDocument();
    expect(screen.getByText(/Traducido con MyMemory/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Cambiar a japonés/ }));
    expect(screen.getByLabelText(/Escribe o dicta en japonés/)).toHaveValue('ありがとう');
    vi.unstubAllGlobals();
  });

  it('el botón está desactivado sin texto', () => {
    show(<TextPanel />);
    expect(screen.getByRole('button', { name: /Traducir a japonés/ })).toBeDisabled();
  });
});
