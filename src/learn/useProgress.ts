import { useCallback, useState } from 'react';
import { loadProgress, localDate, recordLesson, saveProgress, type Progress } from './progress';

export function useProgress(): { progress: Progress; finishLesson: (lessonId: string, stars: 1 | 2 | 3, xp: number) => void } {
  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  const finishLesson = useCallback((lessonId: string, stars: 1 | 2 | 3, xp: number) => {
    setProgress((current) => {
      const next = recordLesson(current, lessonId, stars, xp, localDate());
      saveProgress(next);
      return next;
    });
  }, []);
  return { progress, finishLesson };
}
