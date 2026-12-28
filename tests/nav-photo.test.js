// Foto de perfil en el botón Perfil de la barra (auth.js): el icono solo cede el sitio a una foto ya cargada.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../auth.js', import.meta.url), 'utf8');
const block = src.slice(src.indexOf('function kxPaintNavPhoto'), src.indexOf('function updateAuthUI'));

function bar() {
  const cls = new Set();
  const img = { src: null, getAttribute() { return this.src; }, removeAttribute() { this.src = null; } };
  const box = {
    classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c) },
    querySelector: () => img,
  };
  const ctx = vm.createContext({ document: { querySelector: () => box } });
  vm.runInContext(block, ctx);
  return { img, paint: ctx.kxPaintNavPhoto, shown: () => cls.has('has-photo') };
}

describe('foto en el botón Perfil', () => {
  it('el icono se queda hasta que la foto carga', () => {
    const b = bar();
    b.paint('https://x/a.jpg');
    expect(b.shown()).toBe(false);
    b.img.onload();
    expect(b.shown()).toBe(true);
  });
  it('si la foto falla vuelve el icono', () => {
    const b = bar();
    b.paint('https://x/a.jpg'); b.img.onload();
    b.paint('https://x/b.jpg'); b.img.onerror();
    expect(b.shown()).toBe(false);
  });
  it('sin sesión o sin foto se ve el icono', () => {
    const b = bar();
    b.paint('https://x/a.jpg'); b.img.onload();
    b.paint(null);
    expect(b.shown()).toBe(false);
    expect(b.img.src).toBe(null);
  });
});
