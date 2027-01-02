// Coherencia de la publicación del cliente de fotos de vía (route-photos.js): las copias de raíz y de www/ deben ser idénticas y las dos subidas de versión
// (CACHE_VERSION del Service Worker y ?v= del <script> en index.html) deben hacerse JUNTAS: ni a medias ni solo en una de las dos carpetas.
// Estado: v306 / ?v=2 y v307 / ?v=3 (publicados); v308 / ?v=3 (push en la web), v309 a v393 / ?v=3 (datos de vía, popup, estilos, historial, croquis, libro de ascensiones, compartir por mensaje y Entrena): el script de fotos no cambia. Cualquier otra combinación es un error.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const swVersion = f => (read(f).match(/const CACHE_VERSION = '(v\d+)'/) || [])[1];
const scriptV = f => (read(f).match(/<script defer src="\.\/route-photos\.js\?v=(\d+)"><\/script>/) || [])[1];

describe('publicación del cliente de fotos de vía: raíz y www/ sincronizadas', () => {
  it.each(['route-photos.js', 'sw.js', 'index.html'])('%s es idéntico en la raíz y en www/', (f) => {
    expect(read(f)).toBe(read(`www/${f}`));
  });
  it('sw.js precachea route-photos.js', () => {
    expect(read('sw.js')).toMatch(/'\.\/route-photos\.js'/);
  });
  it('la versión del Service Worker y el ?v= del script van juntos (v306 con ?v=2, v307 a v447 con ?v=3)', () => {
    const pair = `${swVersion('sw.js')}|${scriptV('index.html')}`;
    expect(['v306|2', 'v307|3', 'v308|3', 'v309|3', 'v310|3', 'v311|3', 'v312|3', 'v313|3', 'v314|3', 'v315|3', 'v316|3', 'v317|3', 'v318|3', 'v319|3', 'v320|3', 'v321|3', 'v322|3', 'v323|3', 'v324|3', 'v325|3', 'v326|3', 'v327|3', 'v328|3', 'v329|3', 'v330|3', 'v331|3', 'v332|3', 'v333|3', 'v334|3', 'v335|3', 'v336|3', 'v337|3', 'v338|3', 'v339|3', 'v340|3', 'v341|3', 'v342|3', 'v343|3', 'v344|3', 'v345|3', 'v346|3', 'v347|3', 'v348|3', 'v349|3', 'v350|3', 'v351|3', 'v352|3', 'v353|3', 'v354|3', 'v355|3', 'v356|3', 'v357|3', 'v358|3', 'v359|3', 'v360|3', 'v361|3', 'v362|3', 'v363|3', 'v364|3', 'v365|3', 'v366|3', 'v367|3', 'v368|3', 'v369|3', 'v370|3', 'v371|3', 'v372|3', 'v373|3', 'v374|3', 'v375|3', 'v376|3', 'v377|3', 'v378|3', 'v379|3', 'v380|3', 'v381|3', 'v382|3', 'v383|3', 'v384|3', 'v385|3', 'v386|3', 'v387|3', 'v388|3', 'v389|3', 'v390|3', 'v391|3', 'v392|3', 'v393|3', 'v394|3', 'v397|3', 'v398|3', 'v399|3', 'v400|3', 'v401|3', 'v402|3', 'v403|3', 'v404|3', 'v405|3', 'v406|3', 'v407|3', 'v408|3', 'v409|3', 'v410|3', 'v411|3', 'v412|3', 'v413|3', 'v414|3', 'v415|3', 'v416|3', 'v417|3', 'v418|3', 'v419|3', 'v420|3', 'v421|3', 'v422|3', 'v423|3', 'v424|3', 'v425|3', 'v426|3', 'v427|3', 'v428|3', 'v429|3', 'v430|3', 'v431|3', 'v432|3', 'v433|3', 'v434|3', 'v435|3', 'v436|3', 'v437|3', 'v438|3', 'v439|3', 'v440|3', 'v441|3', 'v442|3', 'v443|3', 'v444|3', 'v445|3', 'v446|3', 'v447|3']).toContain(pair);
  });
  it('index.html carga route-photos.js una sola vez', () => {
    expect((read('index.html').match(/route-photos\.js/g) || []).length).toBe(1);
  });
});
