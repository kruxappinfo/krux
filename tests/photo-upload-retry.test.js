// onPhotoUpload: si no se puede apuntar una foto huérfana, el error sale para que Google lo reintente; un fallo al moderar no.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../functions-push/index.js', import.meta.url), 'utf8');
const at = src.indexOf('.onFinalize(') + '.onFinalize('.length;
const handler = (photos, account) => new Function('photos', 'account', 'admin', 'functions',
  `return ${src.slice(at, src.indexOf('exports.onPhotoDecision')).trim().replace(/\);$/, '')}`)(photos, account, {}, { logger: { info() {}, error() {} } });

describe('onPhotoUpload', () => {
  it('modera y comprueba la cuenta', async () => {
    const log = [];
    await handler({ moderate: async () => { log.push('modera'); } }, { noteOrphan: async () => { log.push('cuenta'); } })({ name: 'x' });
    expect(log).toEqual(['modera', 'cuenta']);
  });
  it('si falla la moderación, comprueba la cuenta igualmente y no se reintenta', async () => {
    let checked = false;
    await handler({ moderate: async () => { throw new Error('caído'); } }, { noteOrphan: async () => { checked = true; } })({ name: 'x' });
    expect(checked).toBe(true);
  });
  it('si falla la comprobación, el error sale', async () => {
    await expect(handler({ moderate: async () => 'ok' }, { noteOrphan: async () => { throw new Error('red'); } })({ name: 'x' })).rejects.toThrow('red');
  });
  it('si la foto ni se analizó ni se pudo apartar, se reintenta tras comprobar la cuenta', async () => {
    let checked = false;
    await expect(handler({ moderate: async () => { throw Object.assign(new Error('caído'), { unheld: true }); } }, { noteOrphan: async () => { checked = true; } })({ name: 'x' })).rejects.toThrow('caído');
    expect(checked).toBe(true);
  });
  it('los reintentos están activados', () => {
    expect(src).toMatch(/OPENAI_API_KEY'\], failurePolicy: true/);
  });
});
