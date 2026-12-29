// Moderación de fotos: qué se publica, qué espera a un admin y qué se aparta
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
const { classify } = createRequire(import.meta.url)('../functions-push/photos.js');

describe('SafeSearch', () => {
  it('escalar sin camiseta no se aparta', () => {
    expect(classify({ adult: 'UNLIKELY', racy: 'LIKELY', violence: 'VERY_UNLIKELY' })).toBe('ok');
  });
  it('lo dudoso espera a un admin', () => {
    expect(classify({ adult: 'POSSIBLE', racy: 'VERY_LIKELY' })).toBe('review');
    expect(classify({ adult: 'LIKELY' })).toBe('review');
    expect(classify({ violence: 'LIKELY' })).toBe('review');
  });
  it('lo explícito se aparta', () => {
    expect(classify({ adult: 'VERY_LIKELY', racy: 'VERY_LIKELY' })).toBe('blocked');
  });
});
