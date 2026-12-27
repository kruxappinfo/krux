// Interruptor de Entrena (train-coach-ui.js): el diseño nuevo es el de siempre en web y app; solo ?coach=0 lo apaga.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const src = readFileSync(new URL('../train-coach-ui.js', import.meta.url), 'utf8');
const code = src.slice(src.indexOf('window.KRUX_COACH = (() =>'), src.indexOf('const PR = window.KruxProfile'));
function open(search, store = {}, broken = false) {
  const window = {};
  const localStorage = broken ? { getItem() { throw new Error(); }, setItem() { throw new Error(); } }
    : { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } };
  vm.runInNewContext(code, { window, localStorage, location: { search }, URLSearchParams });
  return window.KRUX_COACH;
}

describe('interruptor de Entrena', () => {
  it('encendido por defecto, también para quien ya lo tenía activado o sin almacenamiento', () => {
    expect(open('')).toBe(true);
    expect(open('', { 'krux.coach': '1' })).toBe(true);
    expect(open('', {}, true)).toBe(true);
  });
  it('?coach=0 lo apaga y se recuerda; ?coach=1 lo devuelve', () => {
    const store = {};
    expect(open('?coach=0', store)).toBe(false);
    expect(open('', store)).toBe(false);
    expect(open('?coach=1', store)).toBe(true);
    expect(open('', store)).toBe(true);
  });
});
