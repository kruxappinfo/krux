// Gráfico por grado vacío (map-ui.js): el marcador de plantilla se cambia por el texto.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = vm.createContext({});
vm.runInContext(readFileSync(new URL('../map-ui.js', import.meta.url), 'utf8'), ctx);
const text = v => ({ nodeType: 3, nodeValue: v });

describe('texto del gráfico vacío', () => {
  it('cambia el marcador, también dentro de otros elementos', () => {
    const inner = text('${kxEsc(emptyLabel)}');
    ctx.kxFixEmptyChartLabel({ nodeType: 1, childNodes: [{ nodeType: 1, childNodes: [inner] }] });
    expect(inner.nodeValue).toBe('¡Estrena tu gráfico!');
  });
  it('no toca otros textos', () => {
    const t = text('Sin restricciones');
    ctx.kxFixEmptyChartLabel(t);
    expect(t.nodeValue).toBe('Sin restricciones');
  });
});
