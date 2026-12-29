// Panel de admin de la app: la lista «Aprobar Vías» carga sin índice compuesto y muestra los datos reales de la vía
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync('app_3.js', 'utf8');
const start = src.indexOf('async function loadAdminRoutes()');
const fn = src.slice(start, src.indexOf('\n}\n', start) + 2);

// Como Firestore: igualdad + orden por otro campo exige un índice que el proyecto no tiene
function query(docs, filtered = false) {
  return {
    where: (f, _op, v) => query(docs.filter(d => d[f] === v), true),
    orderBy: () => { if (filtered) throw new Error('The query requires an index'); return query(docs, filtered); },
    limit: n => query(docs.slice(0, n), filtered),
    get: async () => docs.map(({ id, ...data }) => ({ id, data: () => data }))
  };
}

async function load(docs, filters = {}) {
  const list = { innerHTML: '', cards: [], replaceChildren(...c) { this.cards = c; } };
  const els = { 'admin-routes-list': list, 'admin-filter-school': { value: filters.school || 'all' }, 'admin-filter-status': { value: filters.status || 'pending' } };
  const ctx = vm.createContext({
    document: { getElementById: id => els[id] || null }, console: { error() {} }, adminData: {},
    firebase: { firestore: () => ({ collection: () => query(docs) }) },
    adminText: v => (typeof v === 'string' || typeof v === 'number' ? String(v) : ''),
    adminStatusSuffix: () => '', adminPendingCard: c => c
  });
  vm.runInContext(fn, ctx);
  await vm.runInContext('loadAdminRoutes()', ctx);
  return list;
}

const via = (id, seconds, extra = {}) => ({
  id, nombre: `Prueba ${id}`, grado1: '5c+', sector: 'Norte', schoolId: 'valeria', schoolName: 'Valeria',
  status: 'pending', createdAt: { seconds }, ...extra
});

describe('Aprobar Vías', () => {
  it('muestra las pendientes con nombre, escuela y grado, la más reciente primero', async () => {
    const list = await load([via('1', 10), via('2', 30), via('3', 20), via('4', 40, { status: 'approved' })]);
    expect(list.innerHTML).not.toContain('Error');
    expect(list.cards.map(c => c.title)).toEqual(['Prueba 2', 'Prueba 3', 'Prueba 1']);
    expect(list.cards[0].meta[0]).toBe('Valeria · Norte · 5c+');
  });
  it('filtra por escuela', async () => {
    const list = await load([via('1', 10), via('2', 30, { schoolId: 'cuenca', schoolName: 'Cuenca' })], { school: 'cuenca' });
    expect(list.cards.map(c => c.title)).toEqual(['Prueba 2']);
  });
});
