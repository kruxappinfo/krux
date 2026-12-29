// Moderación de fotos: qué se publica, qué espera a un admin y qué se aparta
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
const { classify } = createRequire(import.meta.url)('../functions-push/photos.js');

describe('moderación de fotos', () => {
  it('lo normal se queda', () => {
    expect(classify({ flagged: false, category_scores: { sexual: 0.2 } })).toBe('ok');
  });
  it('lo dudoso espera a un admin', () => {
    expect(classify({ flagged: false, category_scores: { sexual: 0.5 } })).toBe('review');
    expect(classify({ flagged: true, category_scores: { violence: 0.9 } })).toBe('review');
  });
  it('lo explícito se aparta', () => {
    expect(classify({ flagged: true, category_scores: { sexual: 0.95 } })).toBe('blocked');
  });
});
