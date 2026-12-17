// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * El simulador de los tests no calcula dónde cae el dedo, así que se comprueba en el CSS:
 * el aro animado que rodea el botón de parar NO debe poder quedarse los toques (pasó en la v0.13.0 y no se podía parar).
 */
const css = readFileSync(new URL('./learn.css', import.meta.url), 'utf8');
const rule = (selector: string) => {
  const i = css.indexOf(`${selector} {`);
  expect(i, `falta la regla ${selector}`).toBeGreaterThanOrEqual(0);
  return css.slice(i, css.indexOf('}', i));
};

describe('botón de parar de las lecciones', () => {
  it('el aro decorativo deja pasar los toques', () => {
    expect(rule('.mic-ring')).toMatch(/pointer-events:\s*none/);
    expect(rule('.meter')).toMatch(/pointer-events:\s*none/);
  });
  it('el botón va por encima del aro', () => {
    const r = rule('.mic-stage .mic-circle');
    expect(r).toMatch(/position:\s*relative/);
    expect(r).toMatch(/z-index:\s*1/);
  });
});
