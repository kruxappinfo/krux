// Equivalencia del recomendador: los planes y propuestas de Entrena deben ser idénticos a la línea base
// fijada antes de ampliar la biblioteca de ejercicios (117 900 casos: perfiles, material, limitaciones,
// historial, modalidades y tests de dedos). Si un cambio es intencionado, regenerar con:
//   node tests/fixtures/recommender-baseline-gen.cjs --digest > tests/fixtures/recommender-baseline.json
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
// Barrera de edad (INC-01): estas pruebas describen a una persona adulta. Sin edad no se proponen suspensiones ni colgados.
require('../train-age-gate.js').setSource(() => '1990-05');
const gen = require('./fixtures/recommender-baseline-gen.cjs');
const base = require('./fixtures/recommender-baseline.json');

describe('recomendador: equivalencia con la línea base', () => {
  it('genera exactamente las mismas salidas para todos los casos', () => {
    const now = gen.digest(gen());
    expect(now.cases).toBe(base.cases);
    const changed = Object.keys(base.groups).filter(g => now.groups[g] !== base.groups[g]);
    expect(changed, `grupos con cambios: ${changed.join(', ')}`).toEqual([]);
  }, 120000);
});
