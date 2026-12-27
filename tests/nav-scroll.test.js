// Barra inferior: se encoge al bajar y vuelve a su tamaño al subir (nav-scroll.js)
import { describe, it, expect } from 'vitest';
import { createRequire } from 'module';
const { kxNavScrollStep } = createRequire(import.meta.url)('../nav-scroll.js');

const run = (ys, max = 1000) => { const s = {}; return ys.map(y => kxNavScrollStep(s, y, max)); };

describe('barra inferior según el scroll', () => {
  it('se encoge al bajar y se agranda al subir', () => {
    expect(run([50, 100, 80])).toEqual(['compact', 'compact', 'full']);
  });
  it('ignora movimientos de menos de 8 px', () => {
    expect(run([100, 97, 100])).toEqual(['compact', null, null]);
  });
  it('suma los pasos pequeños de un scroll lento', () => {
    expect(run([100, 97, 94, 91])).toEqual(['compact', null, null, 'full']);
  });
  it('arriba del todo siempre está completa', () => {
    expect(run([5])).toEqual(['full']);
  });
  it('el rebote del final y del principio no la cambian', () => {
    expect(run([1000, 1040, 1000])).toEqual(['compact', null, null]);
    expect(run([-30, 0])).toEqual([null, null]);
  });
});
