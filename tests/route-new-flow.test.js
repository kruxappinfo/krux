// Registrar una vía: no llega a Firestore (ni al panel de admin) hasta que se termina el proceso
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import vm from 'node:vm';

const read = f => fs.readFileSync(f, 'utf8');
const tick = () => new Promise(r => setTimeout(r, 20));

function app({ photos, failSet = 0 }) {
  const log = { routes: {}, toasts: [], uploads: [], prompt: null, editor: 0 };
  const node = () => ({ style: {}, classList: { add() {}, remove() {} }, setAttribute() {}, appendChild() {}, remove() {}, addEventListener() {}, querySelector: () => node(), querySelectorAll: () => [] });
  const fields = { 'dev-route-name': 'Nueva', 'dev-route-grade': '6a', 'dev-route-sector': 'Norte' };
  const box = {
    console: { log() {}, warn() {}, error() {} }, setTimeout, clearTimeout, setInterval() {}, navigator: {}, localStorage: { getItem() {}, setItem() {} },
    document: { getElementById: id => (fields[id] ? { value: fields[id] } : null), createElement: node, body: node(), head: node(), addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], readyState: 'complete' },
    addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }),
    auth: { currentUser: { uid: 'u1', email: 'spotter@test.local' }, onAuthStateChanged() {} },
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 'ts' } } },
    db: { collection: c => ({
      doc: (id = 'nuevo') => ({ id,
        get: async () => (c === 'admins' ? { exists: true, data: () => ({ role: 'spotter' }) } : { exists: false, data: () => ({}) }),
        set: async d => { if (failSet-- > 0) throw new Error('sin red'); log.routes[id] = d; } }),
      add: async () => { throw new Error('no se guarda antes de terminar'); }
    }) },
    MAPLIBRE_SCHOOLS: { valeria: { name: 'Valeria' } }, mlCurrentSchool: 'valeria', mlMap: null,
    kxEsc: x => x, showToast: m => log.toasts.push(m), showConfirm: async () => false, confirm: () => true,
    normalizeSectorName: x => x.toLowerCase(), getSectorGalleryImages: async () => photos, sectorHasImage: async () => photos.length > 0,
    showSectorUploadModal: (_s, _n, flow) => log.uploads.push(flow),
    Image: class { set src(_) { this.onload(); } }
  };
  box.window = box;
  const ctx = vm.createContext(box);
  vm.runInContext(read('route-drawing.js'), ctx);
  vm.runInContext(read('dev-route-editor.js'), ctx);
  box.__log = log;
  vm.runInContext(`createDrawingEditorMandatory = () => { __log.editor++; }; deactivateDevMode = () => {};
    showDevToast = m => __log.toasts.push(m); devPendingRouteCoords = [1, 2];
    const realPrompt = promptSectorPhoto;
    promptSectorPhoto = (s, n, onNo, flow) => { __log.prompt = { onNo, flow }; };`, ctx);
  log.save = async () => { vm.runInContext('saveDevRoute()', ctx); await tick(); };
  log.run = async code => { const r = vm.runInContext(code, ctx); await tick(); return r; };
  return log;
}

describe('la vía nueva se guarda al terminar', () => {
  it('con foto abre el dibujo y todavía no guarda nada; descartar no deja rastro', async () => {
    const a = app({ photos: [{ id: 'i', url: 'u' }] });
    await a.save();
    expect(a.editor).toBe(1);
    expect(a.routes).toEqual({});
    await a.run('rdCancelMandatoryDrawing()');
    expect(a.routes).toEqual({});
    expect(await a.run('rdPendingDraft')).toBe(null);
  });
  it('sin foto pregunta, y solo guarda al elegir seguir sin ella', async () => {
    const a = app({ photos: [] });
    await a.save();
    expect(a.routes).toEqual({});
    a.prompt.onNo();
    await tick();
    expect(a.routes.nuevo).toMatchObject({ nombre: 'Nueva', status: 'pending', createdBy: "u1", comunidad: true });
    expect(a.routes.nuevo).not.toHaveProperty("createdByEmail");
  });
  it('si falla al guardar sin foto vuelve a preguntar', async () => {
    const a = app({ photos: [], failSet: 1 });
    await a.save();
    const first = a.prompt;
    first.onNo();
    await tick();
    expect(a.routes).toEqual({});
    expect(a.prompt).not.toBe(first);
  });
  it('tras subir la foto pasa al dibujo sin guardar aún', async () => {
    const photos = [];
    const a = app({ photos });
    await a.save();
    photos.push({ id: 'i', url: 'u' });
    a.prompt.flow.onUploaded();
    await tick();
    expect(a.editor).toBe(1);
    expect(a.routes).toEqual({});
  });
});
