// Archivos de Cartografia que pide el mapa (maplibre-config.js): deben existir con las mismas mayúsculas en la raíz (web) y en
// www/ (apps). En iPhone, Android y GitHub Pages «Toledo_vias» y «Toledo_Vias» son archivos distintos; en el Mac, no.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const paths = [...new Set([...readFileSync(join(root, 'maplibre-config.js'), 'utf8').matchAll(/['"](Cartografia\/[^'"]+)['"]/g)].map(m => m[1]))];
const exact = (base, p) => { let dir = join(root, base); return p.split('/').every(n => { const ok = existsSync(dir) && readdirSync(dir).includes(n); dir = join(dir, n); return ok; }); };
// Mora no tiene archivo de puntos de interés en ningún sitio: el mapa lo da por vacío
const KNOWN_MISSING = ['Cartografia/Mora/Puntos_interes.geojson'];

describe('rutas de Cartografia', () => {
  it.each(['.', 'www'])('existen con las mayúsculas exactas en %s', base => {
    expect(paths.length).toBeGreaterThan(30);
    expect(paths.filter(p => !KNOWN_MISSING.includes(p) && !exact(base, p))).toEqual([]);
  });
});
