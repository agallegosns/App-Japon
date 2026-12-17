import { useCallback } from 'react';
import { getAiClient, useSync, type AiClient } from '../sync/service';

/**
 * La IA (voz y traducción) vive en el Worker propio y solo la pueden usar quienes tienen el código de «Compartir con tu pareja».
 * `shared` indica si este móvil ya tiene código; `get()` devuelve el cliente listo para usar.
 */
export function useAi(): { shared: boolean; get: () => Promise<AiClient | null> } {
  const { config } = useSync();
  const get = useCallback(() => getAiClient(), []);
  return { shared: !!config, get };
}
