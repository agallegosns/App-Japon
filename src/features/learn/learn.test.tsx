import { render, screen, waitFor } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LEVELS } from '../../learn/content';
import { loadProgress } from '../../learn/progress';
import { buildSteps, isPick } from '../../learn/session';

const state = vi.hoisted(() => ({
  shared: true,
  heard: vi.fn(),
  serverError: null as string | null,
  started: 0,
  spoken: [] as { text: string; rate: number }[],
}));

vi.mock('../../voice/useAi', () => ({
  useAi: () => ({
    shared: state.shared,
    get: async () => {
      if (state.serverError) throw new Error(state.serverError);
      return state.shared ? { transcribe: state.heard, translate: vi.fn() } : null;
    },
  }),
}));
vi.mock('../../voice/recorder', () => {
  class VoiceRecorder {
    async start() {
      state.started++;
    }
    async stop() {
      return { wav: new Uint8Array(new ArrayBuffer(2000)), seconds: 2 };
    }
    cancel() {}
  }
  class VoiceError extends Error {}
  return { VoiceRecorder, VoiceError, canRecord: () => true, MAX_RECORD_SECONDS: 45 };
});
vi.mock('../../voice/tts', () => ({
  canSpeak: () => true,
  unlockSpeech: () => {},
  stopSpeaking: () => {},
  speak: async (text: string, _lang: string, opts: { rate?: number } = {}) => {
    state.spoken.push({ text, rate: opts.rate ?? 1 });
  },
}));

import { LearnPage } from './LearnPage';
import { LessonPage } from './LessonPage';

function show(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/traductor/aprender" element={<LearnPage />} />
        <Route path="/traductor/aprender/:id" element={<LessonPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const lesson = LEVELS[0]!.lessons[0]!;
const steps = buildSteps(lesson);
const spoken = steps.filter((st) => !isPick(st));

beforeEach(() => {
  localStorage.clear();
  state.shared = true;
  state.spoken = [];
  state.serverError = null;
  state.started = 0;
  state.heard = vi.fn();
});

/** Responde el paso actual: elige la opción correcta (o una mala) o habla. */
async function answer(user: ReturnType<typeof userEvent.setup>, i: number, right = true) {
  const st = steps[i]!;
  if (isPick(st)) {
    const choice = right ? st.answer : st.options.find((o) => o !== st.answer)!;
    await user.click(screen.getByRole('button', { name: choice }));
  } else {
    await speakOnce(user, /^Hablar$/);
  }
}

async function speakOnce(user: ReturnType<typeof userEvent.setup>, start: RegExp) {
  await user.click(screen.getByRole('button', { name: start }));
  await user.click(await screen.findByRole('button', { name: 'Terminar' }));
}

describe('pantalla del curso', () => {
  it('muestra los niveles, deja abierta solo la primera lección y ofrece empezar', () => {
    show('/traductor/aprender');
    expect(screen.getByRole('link', { name: /Empezar el curso/ })).toHaveAttribute('href', '/traductor/aprender/n0-vocales');
    for (const level of LEVELS) expect(screen.getByText(level.title)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Las cinco vocales/ })).toBeInTheDocument();
    expect(screen.getAllByLabelText('Bloqueada').length).toBe(LEVELS.flatMap((l) => l.lessons).length - 1);
  });

  it('avisa de que hace falta el código de pareja', () => {
    show('/traductor/aprender');
    expect(screen.getByText(/solo se activa con el código de pareja/)).toBeInTheDocument();
  });
});

describe('lección hablada', () => {
  it('completa una lección diciendo todo bien: suma puntos, 3 estrellas y desbloquea la siguiente', async () => {
    let n = 0;
    state.heard.mockImplementation(async () => spoken[n++]?.item.ja ?? '');
    const user = userEvent.setup();
    show(`/traductor/aprender/${lesson.id}`);
    await user.click(screen.getByRole('button', { name: 'Empezar' }));
    await waitFor(() => expect(state.spoken[0]?.text).toBe(lesson.items[0]!.ja)); // la primera frase se oye al empezar

    for (let i = 0; i < steps.length; i++) {
      await answer(user, i);
      expect(await screen.findByText(isPick(steps[i]!) ? /¡Correcto!/ : /¡Muy bien!/)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    }
    expect(await screen.findByText('¡Lección superada!')).toBeInTheDocument();
    // 12 hablados × 10 + 6 de elegir × 5
    expect(screen.getByText(/\+150 puntos/)).toBeInTheDocument();
    expect(state.heard).toHaveBeenCalledTimes(12);
    expect(state.heard.mock.calls[0]?.[1]).toBe('ja');

    const p = loadProgress();
    expect(p.xp).toBe(150);
    expect(p.lessons[lesson.id]?.stars).toBe(3);
    expect(screen.getByRole('link', { name: /Siguiente lección/ })).toHaveAttribute('href', '/traductor/aprender/n0-ka');
  });

  it('si no se entiende, da tres intentos y luego sigue sin puntos', async () => {
    state.heard.mockResolvedValue('zzzzzz');
    const user = userEvent.setup();
    show(`/traductor/aprender/${lesson.id}`);
    await user.click(screen.getByRole('button', { name: 'Empezar' }));

    await speakOnce(user, /^Hablar$/);
    expect(await screen.findByText(/Inténtalo otra vez \(1 de 3\)/)).toBeInTheDocument();
    await speakOnce(user, /^Intentarlo otra vez$/);
    expect(await screen.findByText(/\(2 de 3\)/)).toBeInTheDocument();
    await speakOnce(user, /^Intentarlo otra vez$/);
    expect(await screen.findByText(/Sin puntos esta vez/)).toBeInTheDocument();
    expect(screen.getByText(/Escucha y repite · 1 de 18/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(screen.getByText(/Escucha y repite · 2 de 18/)).toBeInTheDocument();
    expect(loadProgress().xp).toBe(0);
  });

  it('se puede saltar un ejercicio, pero una lección casi toda saltada no se da por superada', async () => {
    const user = userEvent.setup();
    show(`/traductor/aprender/${lesson.id}`);
    await user.click(screen.getByRole('button', { name: 'Empezar' }));
    for (let i = 0; i < steps.length; i++) {
      if (isPick(steps[i]!)) {
        await answer(user, i, false);
        await user.click(screen.getByRole('button', { name: 'Siguiente' }));
      } else await user.click(screen.getByRole('button', { name: /Saltar/ }));
    }
    expect(await screen.findByText(/Hace falta acertar al menos el 60 %/)).toBeInTheDocument();
    expect(loadProgress().lessons[lesson.id]).toBeUndefined();
    expect(state.heard).not.toHaveBeenCalled();
  });

  it('en la segunda vuelta oculta la frase hasta pedir la pista', async () => {
    const user = userEvent.setup();
    show(`/traductor/aprender/${lesson.id}`);
    await user.click(screen.getByRole('button', { name: 'Empezar' }));
    for (let i = 0; i < 12; i++) {
      if (isPick(steps[i]!)) {
        await answer(user, i);
        await user.click(screen.getByRole('button', { name: 'Siguiente' }));
      } else await user.click(screen.getByRole('button', { name: /Saltar/ }));
    }
    expect(screen.getByText(/Dilo en japonés · 13 de 18/)).toBeInTheDocument();
    const target = steps[12]!.item;
    expect(screen.getByText(target.es)).toBeInTheDocument();
    expect(screen.queryByText(target.ja)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Ver pista/ }));
    expect(screen.getByText(target.ja)).toBeInTheDocument();
  });

  it('sin código de pareja solo ofrece practicar sin voz, y una lección inexistente da error', () => {
    state.shared = false;
    const first = show(`/traductor/aprender/${lesson.id}`);
    expect(screen.getByText(/solo se activan con el código de pareja/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Empezar' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Empezar sin voz/ })).toBeInTheDocument();
    first.unmount();
    show('/traductor/aprender/no-existe');
    expect(screen.getByRole('alert')).toHaveTextContent('Esa lección no existe');
  });

  it('si el servidor está desactualizado avisa antes de grabar nada', async () => {
    state.serverError = 'Tu servidor de Cloudflare todavía tiene el código antiguo.';
    const user = userEvent.setup();
    show(`/traductor/aprender/${lesson.id}`);
    await user.click(screen.getByRole('button', { name: 'Empezar' }));
    await user.click(screen.getByRole('button', { name: 'Hablar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('código antiguo');
    expect(state.started).toBe(0);
  });

  it('dos toques seguidos en «Hablar» abren una sola grabación', async () => {
    const user = userEvent.setup();
    show(`/traductor/aprender/${lesson.id}`);
    await user.click(screen.getByRole('button', { name: 'Empezar' }));
    const mic = screen.getByRole('button', { name: 'Hablar' });
    fireEvent.click(mic);
    fireEvent.click(mic);
    fireEvent.click(mic);
    expect(await screen.findByRole('button', { name: 'Terminar' })).toBeInTheDocument();
    expect(state.started).toBe(1);
  });

  it('sin voz se completa entera eligiendo, sin micrófono ni IA', async () => {
    state.shared = false;
    const silent = buildSteps(lesson, { voice: false });
    const user = userEvent.setup();
    show(`/traductor/aprender/${lesson.id}`);
    await user.click(screen.getByRole('button', { name: /Empezar sin voz/ }));
    for (const st of silent) {
      if (!isPick(st)) throw new Error('sin voz solo hay ejercicios de elegir');
      await user.click(screen.getByRole('button', { name: st.answer }));
      expect(await screen.findByText(/¡Correcto!/)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    }
    expect(await screen.findByText('¡Lección superada!')).toBeInTheDocument();
    expect(screen.getByText(/\+60 puntos/)).toBeInTheDocument();
    expect(state.heard).not.toHaveBeenCalled();
    expect(state.started).toBe(0);
  });

  it('elegir mal enseña la respuesta buena y no da puntos', async () => {
    const user = userEvent.setup();
    show(`/traductor/aprender/${lesson.id}`);
    await user.click(screen.getByRole('button', { name: /Sin voz/ }));
    const st = buildSteps(lesson, { voice: false })[0]!;
    if (!isPick(st)) throw new Error('debería ser de elegir');
    const wrong = st.options.find((o) => o !== st.answer)!;
    await user.click(screen.getByRole('button', { name: wrong }));
    expect(screen.getByRole('status')).toHaveTextContent(`Era «${st.answer}»`);
    for (const o of st.options) expect(screen.getByRole('button', { name: o })).toBeDisabled();
  });

  it('«Seguir sin voz» pasa lo que queda a ejercicios de elegir', async () => {
    const user = userEvent.setup();
    show(`/traductor/aprender/${lesson.id}`);
    await user.click(screen.getByRole('button', { name: 'Empezar' }));
    await user.click(screen.getByRole('button', { name: 'Seguir sin voz' }));
    expect(screen.getByText(/¿Qué significa\? · 1 de 18/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hablar' })).not.toBeInTheDocument();
  });

  it('si la IA no oye nada o se inventa una frase, no gasta intento', async () => {
    state.heard.mockResolvedValueOnce('ご視聴ありがとうございました').mockResolvedValueOnce(lesson.items[0]!.ja);
    const user = userEvent.setup();
    show(`/traductor/aprender/${lesson.id}`);
    await user.click(screen.getByRole('button', { name: 'Empezar' }));
    await speakOnce(user, /^Hablar$/);
    expect(await screen.findByText(/No cuenta como intento/)).toBeInTheDocument();
    await speakOnce(user, /^Intentarlo otra vez$/);
    // Acierta «a la primera» porque el intento anterior no contó: 10 puntos, no 5.
    expect(await screen.findByText(/¡Muy bien!.*\+10 puntos/)).toBeInTheDocument();
  });
});
