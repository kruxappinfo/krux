// Bloques de rocódromo: mínimo de presas de mano, igual en la app y en las reglas
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const src = fs.readFileSync('gym-blocks.js', 'utf8');
const min = Number(/const KXB_MIN_HANDS = (\d+);/.exec(src)[1]);
const hands = new Function(/const kxbHands = .*;/.exec(src)[0] + ' return kxbHands;')();

describe('mínimo de presas', () => {
  it('cuentan inicio, mano y top; los pies no', () => {
    expect(hands([{ t: 'start' }, { t: 'hand' }, { t: 'top' }, { t: 'foot' }, { t: 'foot' }])).toBe(3);
    expect(hands(undefined)).toBe(0);
  });
  it('el servidor usa el mismo y en pantalla no se dice', () => {
    expect(fs.readFileSync('functions-push/photos.js', 'utf8')).toContain(`const MIN_HANDS = ${min};`);
    expect(src).not.toMatch(/\$\{KXB_MIN_HANDS\}|faltan? \$\{/);
  });
  it('las reglas piden el mismo número', () => {
    const rules = fs.readFileSync('firestore.rules', 'utf8');
    if (rules.includes('d.holds.size() >=')) expect(rules).toContain(`d.holds.size() >= ${min} && d.holds.size() <= 60`);
  });
});
