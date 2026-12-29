// Dibujar una vía recién propuesta (sin routeId): no se manda undefined a Firestore y un fallo no se da por éxito
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync('route-drawing.js', 'utf8');
const start = src.indexOf('async function selectAnchorType');
const fn = src.slice(start, src.indexOf('\n}\n', start) + 2);

async function run(route, saved) {
  const calls = { drawing: null, toasts: [] };
  const ctx = vm.createContext({
    closeAnchorModal: () => {}, updateDrawingControls: () => {}, updateInstructions: () => {},
    closeRouteDrawingEditor: () => {}, setTimeout: () => {}, auth: { currentUser: { uid: 'u1' } },
    showRDToast: msg => calls.toasts.push(msg),
    saveRouteDrawing: async d => { calls.drawing = d; return saved; }
  });
  vm.runInContext(`var rdCurrentBranchId=-1, rdBifurcatingDrawing=null, rdEditMode=false, rdOriginalDrawing=null,
    rdCurrentRoute=${JSON.stringify(route)}, rdDrawingPoints=[{x:1,y:1},{x:2,y:2}], rdDrawingMode=true,
    rdBranchesData=[], rdMandatoryDrawingMode=true, rdPendingRouteInfo={docId:'d'};\n${fn}`, ctx);
  await vm.runInContext("selectAnchorType('reunion')", ctx);
  return { ...calls, points: vm.runInContext('rdDrawingPoints.length', ctx) };
}

describe('dibujo de una vía propuesta', () => {
  it('sin routeId no incluye el campo', async () => {
    const r = await run({ nombre: 'Nueva' }, true);
    expect(Object.keys(r.drawing)).not.toContain('routeId');
    expect(r.toasts).toContain('Vía añadida correctamente con su dibujo');
  });
  it('con routeId lo conserva', async () => {
    const r = await run({ nombre: 'Vieja', routeId: 7 }, true);
    expect(r.drawing.routeId).toBe(7);
  });
  it('si falla el guardado conserva el trazo y no anuncia éxito', async () => {
    const r = await run({ nombre: 'Nueva' }, false);
    expect(r.toasts).toEqual([]);
    expect(r.points).toBe(2);
  });
});
