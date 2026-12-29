// Dibujar vías recién propuestas (sin routeId) de principio a fin, en el editor sin lista lateral
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync('route-drawing.js', 'utf8');
const grab = name => {
  const m = new RegExp(`^(async )?function ${name}\\(`, 'm').exec(src);
  return src.slice(m.index, src.indexOf('\n}\n', m.index) + 2);
};
const FNS = ['selectAnchorType', 'saveRouteDrawing', 'selectRouteForDrawingMandatory', 'rdDrawingIsOfRoute',
  'rdRefreshRouteList', 'rdInImage', 'rdSameDrawing'].map(grab).join('\n');

// Como Firestore: un campo undefined hace fallar el guardado
const rejectUndefined = v => {
  if (v === undefined) throw new Error('Unsupported field value: undefined');
  if (v && typeof v === 'object') Object.values(v).forEach(rejectUndefined);
};

function editor(existing, { failSet = false } = {}) {
  const state = { saved: { drawings: existing }, toasts: [] };
  const ref = {
    get: async () => ({ exists: true, data: () => structuredClone(state.saved) }),
    set: async d => { rejectUndefined(d); if (failSet) throw new Error('sin red'); state.saved = structuredClone(d); }
  };
  const ctx = vm.createContext({
    closeAnchorModal() {}, updateDrawingControls() {}, updateInstructions() {}, redrawCanvas() {},
    closeRouteDrawingEditor() {}, setTimeout() {}, kxEsc: x => x, console: { log() {}, error() {} },
    normalizeSectorName: x => x, kxBackupRouteDrawings: async () => null,
    renderRoutesList: () => '', document: { getElementById: () => null }, // esta pantalla no tiene lista
    auth: { currentUser: { uid: 'u1' } }, db: { collection: () => ({ doc: () => ref }) },
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 'ts' } } },
    showRDToast: (msg, type) => state.toasts.push(`${type}: ${msg}`)
  });
  vm.runInContext(`var rdDrawingsLoadFailed=false, rdCurrentBranchId=-1, rdBifurcatingDrawing=null, rdEditMode=false,
    rdOriginalDrawing=null, rdCurrentRoute=null, rdDrawingPoints=[], rdDrawingMode=false, rdBranchesData=[],
    rdMandatoryDrawingMode=true, rdPendingRouteInfo=null, rdRoutesList=[],
    rdCurrentSector={schoolId:'e', sectorName:'s', imageId:'img1'}, rdRouteDrawings=${JSON.stringify(existing)};\n${FNS}`, ctx);
  state.draw = async name => {
    vm.runInContext(`rdPendingRouteInfo={docId:'d', routeName:'${name}'}; rdRoutesList=[{nombre:'${name}', grado:'6a'}];
      selectRouteForDrawingMandatory('${name}');`, ctx);
    if (!vm.runInContext('rdDrawingMode', ctx)) return 'bloqueada';
    vm.runInContext('rdDrawingPoints=[{x:1,y:1},{x:2,y:2}]', ctx);
    await vm.runInContext("selectAnchorType('reunion')", ctx);
    return vm.runInContext('rdDrawingPoints.length', ctx);
  };
  return state;
}
const names = s => s.saved.drawings.map(d => d.routeName);

describe('dibujo de una vía propuesta', () => {
  it('se guarda sin errores y conserva los dibujos de la foto y de otras fotos', async () => {
    const s = editor([{ routeId: 7, routeName: 'Vieja', imageId: 'img1', points: [] }, { routeId: 8, routeName: 'Otra foto', imageId: 'img2', points: [] }]);
    await s.draw('Prueba 2');
    expect(s.toasts.filter(t => t.startsWith('error'))).toEqual([]);
    expect(s.toasts).toContain('success: Vía añadida correctamente con su dibujo');
    expect(names(s).filter(n => n === 'Prueba 2')).toHaveLength(1);
    expect(names(s)).toEqual(expect.arrayContaining(['Vieja', 'Otra foto', 'Prueba 2']));
  });
  it('se puede dibujar otra vía nueva en la misma foto', async () => {
    const s = editor([{ routeName: 'Prueba 2', imageId: 'img1', points: [] }]);
    expect(await s.draw('Prueba 3')).not.toBe('bloqueada');
    expect(names(s).sort()).toEqual(['Prueba 2', 'Prueba 3']);
  });
  it('la misma vía no se dibuja dos veces', async () => {
    const s = editor([{ routeName: 'Prueba 2', imageId: 'img1', points: [] }]);
    expect(await s.draw('Prueba 2')).toBe('bloqueada');
  });
  it('si falla el guardado conserva el trazo y no anuncia éxito', async () => {
    const s = editor([], { failSet: true });
    expect(await s.draw('Prueba 2')).toBe(2);
    expect(s.toasts).toEqual(['error: Error al guardar: sin red']);
  });
});
