// Moderación de fotos: qué se publica, qué espera a un admin y qué se aparta
import { describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
const { classify, classifyFeed } = createRequire(import.meta.url)('../functions-push/photos.js');

describe('OpenAI (feed)', () => {
  it('separa normal, dudosa y explícita', () => {
    expect(classifyFeed({ flagged: false, category_scores: { sexual: 0.1 } })).toBe('ok');
    expect(classifyFeed({ flagged: false, category_scores: { sexual: 0.5 } })).toBe('review');
    expect(classifyFeed({ flagged: true, category_scores: { violence: 0.9 } })).toBe('review');
    expect(classifyFeed({ flagged: true, category_scores: { sexual: 0.95 } })).toBe('blocked');
  });
});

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
