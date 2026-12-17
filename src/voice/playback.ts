/** Reproduce la grabación propia (WAV) para que la persona oiga exactamente lo que se ha enviado a reconocer. */
let current: HTMLAudioElement | null = null;

export function playWav(wav: Uint8Array<ArrayBuffer>): void {
  stopPlayback();
  const url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
  const audio = new Audio(url);
  current = audio;
  const done = () => {
    URL.revokeObjectURL(url);
    if (current === audio) current = null;
  };
  audio.onended = done;
  audio.onerror = done;
  void audio.play().catch(done);
}

export function stopPlayback(): void {
  if (!current) return;
  current.pause();
  current = null;
}
