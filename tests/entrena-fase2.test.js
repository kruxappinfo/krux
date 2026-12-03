// Entrena · fase 2 (pantalla principal y sesión guiada): estructura del marcado que usa app_3.js.
// Comprueba que el código compila, que cada elemento que la sesión busca por id existe una sola vez,
// y el orden de la pantalla principal (hoy primero; semana y accesos debajo).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');
const app = readFileSync(new URL('app_3.js', root), 'utf8');
const www = name => readFileSync(new URL('www/' + name, root), 'utf8');

const count = id => (html.match(new RegExp(`id="${id}"`, 'g')) || []).length;
const section = (from, to) => html.slice(html.indexOf(from), html.indexOf(to, html.indexOf(from)));

describe('Entrena fase 2: código y marcado', () => {
  it('app_3.js compila', () => {
    expect(() => new vm.Script(app, { filename: 'app_3.js' })).not.toThrow();
  });

  it('cada id que usa la sesión guiada existe una sola vez en index.html', () => {
    const start = app.indexOf('function tickElapsed()');
    const end = app.indexOf('window.openActiveSession = open;');
    expect(start).toBeGreaterThan(0);
    const code = app.slice(app.lastIndexOf('(function', start), end);
    const ids = new Set([...code.matchAll(/\$\('(session-[a-z0-9-]+)'\)/g)].map(m => m[1]));
    ['session-pause', 'session-resume-btn', 'session-media', 'session-stats', 'session-next-art', 'session-next-spec'].forEach(id => expect(ids.has(id), id).toBe(true));
    const missing = [...ids].filter(id => count(id) !== 1);
    expect(missing).toEqual([]);
  });

  it('los botones de la pausa están en el marcado y conectados en app_3.js', () => {
    ['session-pause-btn', 'session-resume-btn', 'session-pause-finish', 'session-pause-exit'].forEach(id => {
      expect(count(id), id).toBe(1);
      expect(app.includes(`case '${id}':`), id).toBe(true);
    });
  });

  it('la pantalla principal pone el entrenamiento del día primero y la semana y los accesos debajo', () => {
    const content = section('<div class="train-content">', '<!-- /train-content -->');
    const pos = s => content.indexOf(s);
    expect(pos('id="train-sync"')).toBeGreaterThan(-1);
    expect(pos('train-today')).toBeLessThan(pos('class="train-weekcard"'));
    expect(pos('class="train-weekcard"')).toBeLessThan(pos('id="train-lib-link"'));
    ['train-hero-title', 'train-hero-cta', 'train-days-row', 'train-upcoming-list'].forEach(id => expect(pos(`id="${id}"`), id).toBeGreaterThan(pos('class="train-weekcard"')));
  });

  it('la biblioteca sigue siendo hija directa del contenido (train-hub-ui inserta secciones delante)', () => {
    const content = section('<div class="train-content">', '<!-- /train-content -->');
    const before = content.slice(0, content.indexOf('id="train-lib-link"'));
    const opened = (before.match(/<(div|section)\b/g) || []).length;
    const closed = (before.match(/<\/(div|section)>/g) || []).length;
    expect(opened - closed).toBe(1);   // solo queda abierto el propio .train-content
  });

  it('a 320 px los controles de la sesión se compactan para que «Empezar ya» quepa entero', () => {
    const css = readFileSync(new URL('app_2.css', root), 'utf8');
    const m = css.match(/@media \(max-width: 359px\) \{\s*\.session-timer-controls \{[^}]*grid-template-columns: 48px minmax\(0, 1fr\) 48px[^}]*\}[\s\S]*?\.session-main-btn \{[^}]*padding: 0 10px/);
    expect(m).toBeTruthy();
    expect(css).toMatch(/\.session-set-chip \{[^}]*white-space: nowrap/);      // la fila del cronómetro no parte «Serie x / y» ni «Manos libres»
    expect(css).toMatch(/\.session-auto-btn \{[^}]*white-space: nowrap/);
  });

  it('www/ es copia exacta de la raíz para los archivos de esta fase', () => {
    ['index.html', 'app_2.css', 'app_3.js', 'train-library.js'].forEach(f => expect(www(f) === readFileSync(new URL(f, root), 'utf8'), f).toBe(true));
  });
});
