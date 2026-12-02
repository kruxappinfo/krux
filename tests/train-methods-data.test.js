import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
const M = createRequire(import.meta.url)('../train-methods-data.js');

const adult = { age: 30, experience: 'gt4', level: 'alto', limits: { none: true }, done: ['max'] };
// La base vive en la skill del usuario (fuera del repo): si no está, se omite la comprobación de fichas.
const FICHAS = new URL('../../.claude/skills/krux-entrenamiento/references/fichas.md', import.meta.url);
const fichas = existsSync(FICHAS) ? readFileSync(FICHAS, 'utf8') : null;

describe('KruxMethods — datos', () => {
  it('cada método tiene variante por defecto, rangos coherentes y evidencia válida', () => {
    for (const m of M.METHODS) {
      expect(m.variants[m.defaultVariant], m.id).toBeTruthy();
      expect(M.EVIDENCE[m.evidence], m.id).toBeTruthy();
      for (const [vk, v] of Object.entries(m.variants)) {
        expect(M.EVIDENCE[v.evidence], `${m.id}.${vk}`).toBeTruthy();
        for (const [k, r] of Object.entries(v.params)) {
          expect(r.length, `${m.id}.${vk}.${k}`).toBe(2);
          expect(r[0] <= r[1], `${m.id}.${vk}.${k}`).toBe(true);
        }
      }
    }
  });

  it('las configuraciones de inicio caen dentro de los rangos de su variante', () => {
    for (const m of M.METHODS) {
      for (const [lv, s] of Object.entries(m.start)) {
        const v = m.variants[s.variant];
        expect(v, `${m.id}.${lv}`).toBeTruthy();
        for (const k of Object.keys(v.params)) {
          if (typeof s[k] === 'number') {
            expect(s[k] >= v.params[k][0] && s[k] <= v.params[k][1], `${m.id}.${lv}.${k}=${s[k]}`).toBe(true);
          }
        }
      }
    }
  });

  it.skipIf(!fichas)('todas las fichas citadas existen en la base de conocimiento', () => {
    const cited = new Set();
    const add = arr => (arr || []).forEach(f => cited.add(f));
    for (const m of M.METHODS) {
      Object.values(m.variants).forEach(v => add(v.fichas));
      Object.values(m.start).forEach(s => add(s.fichas));
      m.progression.forEach(p => add(p.fichas));
      add(m.overload.fichas);
    }
    M.TESTS.forEach(t => add(t.fichas));
    for (const f of cited) {
      if (/^[A-Z]$/.test(f)) continue; // bloque entero
      expect(new RegExp('^' + f + '\\. ', 'm').test(fichas), f).toBe(true);
    }
  });

  it('intermitentes usan 7:3 por defecto y con lastre solo en nivel muy alto', () => {
    const int = M.get('int');
    expect(int.defaultRatio).toEqual([7, 3]);
    expect(M.variantsFor(int, 'alto')).toEqual(['minreg']);
    expect(M.variantsFor(int, 'muy-alto').sort()).toEqual(['maxl', 'minreg']);
  });

  it('máximas usan lastre por defecto (Q2)', () => {
    expect(M.get('max').defaultVariant).toBe('maxl');
  });
});

describe('KruxMethods — seguridad', () => {
  it('menores de 18 nunca pueden hacer ningún método', () => {
    for (const m of M.METHODS) {
      const r = M.eligibility(m, { ...adult, age: 17 });
      expect(r.ok, m.id).toBe(false);
      expect(r.blockers).toContain('menor');
    }
  });
  it('sin edad o sin experiencia se bloquea y se pide el dato', () => {
    expect(M.eligibility('max', { ...adult, age: null }).blockers).toContain('falta-edad');
    expect(M.eligibility('max', { ...adult, experience: null }).blockers).toContain('falta-experiencia');
  });
  it('menos de 2 años de experiencia bloquea', () => {
    expect(M.eligibility('max', { ...adult, experience: '1-2' }).blockers).toContain('poca-experiencia');
  });
  it('molestias en dedos u otra limitación sin comprobar bloquean', () => {
    expect(M.eligibility('low', { ...adult, limits: { items: ['dedos'] } }).blockers).toContain('molestias');
    expect(M.eligibility('low', { ...adult, limits: { other: 'algo' } }).blockers).toContain('limitacion-sin-comprobar');
  });
  it('explosivas exigen nivel alto y un bloque previo de máximas', () => {
    expect(M.eligibility('exp', adult).ok).toBe(true);
    expect(M.eligibility('exp', { ...adult, done: [] }).blockers).toContain('falta-bloque-previo');
    expect(M.eligibility('exp', { ...adult, level: 'medio' }).blockers).toContain('nivel');
  });
  it('un adulto experimentado de nivel inicial puede empezar por máximas pero no por submáximas', () => {
    const ctx = { ...adult, level: 'inicial' };
    expect(M.eligibility('max', ctx).ok).toBe(true);
    expect(M.eligibility('sub', ctx).blockers).toContain('nivel');
  });
  it('clampParams ajusta a los rangos sin inventar campos', () => {
    expect(M.clampParams('max', 'maxl', { sets: 12, hangS: 1 })).toEqual({ sets: 8, hangS: 3 });
    expect(M.clampParams('max', 'nada', { sets: 3 })).toBeNull();
  });
  it('el test de fuerza crítica pide sensor', () => {
    expect(M.TESTS.find(t => t.id === 'fuerza-critica').requiresSensor).toBe(true);
  });
});
