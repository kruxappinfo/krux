// Vías pendientes de la comunidad: recuento de puntos, textos y dibujos de propuestas descartadas
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const { tally } = createRequire(import.meta.url)('../functions-push/community.js');
const grab = (file, name) => {
  const src = fs.readFileSync(file, 'utf8');
  const start = src.indexOf(`function ${name}(`);
  return src.slice(start, src.indexOf('\n}\n', start) + 2);
};
const v = (uid, vote) => ({ uid, vote });

describe('recuento', () => {
  it('publica con 3 puntos netos y descarta con −3', () => {
    expect(tally([v('a', 'yes'), v('b', 'yes')], {}, 'z').status).toBe('pending');
    expect(tally([v('a', 'yes'), v('s', 'yes')], { s: 'spotter' }, 'z').status).toBe('approved');
    expect(tally([v('a', 'no'), v('b', 'no'), v('c', 'no')], {}, 'z').status).toBe('rejected');
    expect(tally([v('adm', 'no')], { adm: 'admin' }, 'z').status).toBe('rejected');
  });
  it('los votos en contra restan y el del autor no cuenta', () => {
    expect(tally([v('a', 'yes'), v('b', 'yes'), v('c', 'yes'), v('d', 'no')], {}, 'z').status).toBe('pending');
    expect(tally([v('z', 'yes'), v('a', 'yes'), v('b', 'yes')], {}, 'z')).toEqual({ yes: 2, no: 0, status: 'pending' });
  });
  it('un voto con un valor raro no suma', () => {
    expect(tally([v('a', 'super'), v('b', null)], {}, 'z')).toEqual({ yes: 0, no: 0, status: 'pending' });
  });
});

describe('visor de fotos', () => {
  const ctx = vm.createContext({ Set });
  vm.runInContext(grab('sector-images.js', 'svHideDiscarded'), ctx);
  const data = { drawings: [{ routeId: 1 }, { routeName: 'antigua' }, { communityId: 'viva' }, { communityId: 'descartada' }] };
  it('oculta solo los dibujos de propuestas descartadas', () => {
    const out = ctx.svHideDiscarded(data, { communityIds: new Set(['viva']) });
    expect(out.drawings).toEqual([{ routeId: 1 }, { routeName: 'antigua' }, { communityId: 'viva' }]);
    expect(data.drawings).toHaveLength(4);
  });
  it('si no se sabe qué sigue vigente no oculta nada', () => {
    expect(ctx.svHideDiscarded(data, { communityIds: null }).drawings).toHaveLength(4);
    expect(ctx.svHideDiscarded(null, { communityIds: new Set() })).toBe(null);
  });
  it('distingue una pendiente de una confirmada', () => {
    const c = vm.createContext({ svRoutesList: [{ routeId: 'p', communityId: 'p', nombre: 'Nueva', isPending: true }, { routeId: 1, nombre: 'Vieja' }] });
    vm.runInContext(grab('sector-images.js', 'svIsPending'), c);
    expect(c.svIsPending({ communityId: 'p', routeName: 'Nueva' })).toBe(true);
    expect(c.svIsPending({ routeName: 'Nueva' })).toBe(true);
    expect(c.svIsPending({ communityId: 'aprobada', routeName: 'Nueva' })).toBe(false);
    expect(c.svIsPending({ routeId: 1, routeName: 'Vieja' })).toBe(false);
    expect(c.svIsPending(undefined)).toBe(false);
  });
});
