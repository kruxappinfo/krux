// Genera las salidas de los recomendadores de Entrena para una rejilla fija de perfiles.
// Se usa para fijar la línea base (antes de cambiar el catálogo) y para comprobar que no cambia.
//   node tests/fixtures/recommender-baseline-gen.cjs > tests/fixtures/recommender-baseline.json
const path = require('path');
const root = path.join(__dirname, '..', '..');
const X = require(path.join(root, 'train-exercises.js'));
const R = require(path.join(root, 'train-recommender.js'));
const P = require(path.join(root, 'train-profile.js'));

function run() {
  const catalog = X.createCatalog(require(path.join(root, 'train-catalog-data.js')));
  const out = {};
  const GOALS = ['grado', 'fuerza', 'resistencia', 'tecnica', 'competicion', 'forma'];
  const EXP = ['lt1', '1-2', '2-4', 'gt4'];
  const EQUIP = [[], ['multipresa'], ['multipresa', 'gimnasio', 'bandas'], ['gimnasio'], ['bandas', 'pesas']];
  const LIMITS = [null, { none: true }, { items: ['dedos'] }, { items: ['hombros', 'codos'] }, { items: ['rodillas'] }, { items: ['otra'], other: 'x' }];
  const HIST = {
    none: [],
    heavy: [{ dateKey: '2026-11-01', sessionName: 'S', rpe: 9, exercises: [{ exerciseId: 'max-hang' }, { exerciseId: 'campus-board' }] }],
    mixed: [{ dateKey: '2026-10-28', sessionName: 'S', rpe: 6, exercises: [{ exerciseId: 'dominada-estricta' }, { exerciseId: 'sentadilla' }, { exerciseId: 'flexiones' }] },
            { dateKey: '2026-10-25', sessionName: 'S', rpe: 5, exercises: [{ exerciseId: 'face-pull' }, { exerciseId: 'plancha' }] }]
  };
  const PRACT = [[], [{ key: 'sport-rock', label: 'Deportiva en roca', env: 'roca', scale: 'sport', usual: '6b' }],
    [{ key: 'b-gym', label: 'Bloque en rocódromo', env: 'rocodromo', scale: 'boulder', usual: '5+' }, { key: 's-gym', label: 'Deportiva', env: 'rocodromo', scale: 'sport', usual: '7a' }]];
  const strip = v => JSON.parse(JSON.stringify(v));
  for (const goal of GOALS) for (const experience of EXP) for (const [ei, equipment] of EQUIP.entries()) for (const [li, limits] of LIMITS.entries())
    for (const minutes of [30, 60, 120]) for (const days of [1, 3, 6]) {
      const profile = P.normalizeProfile({ status: 'completed', goalPrimary: goal, goalsSecondary: goal === 'forma' ? ['fuerza'] : [], experience, daysPerWeek: days,
        minutesPerSession: minutes, modality: 'ambas', environment: 'ambos', rockFrequency: 1, equipment,
        grades: { sport: { usualFrom: '6a', max: '6b', target: '6c' }, boulder: { usualFrom: '6A', max: '6B', target: '7A' } } });
      const eq = P.catalogEquipment(profile);
      for (const [pi, practices] of PRACT.entries()) {
        for (const h of Object.keys(HIST)) {
          out[`rec|${goal}|${experience}|e${ei}|l${li}|${minutes}|${days}|p${pi}|${h}`] = strip(R.recommend({ catalog, X, profile, limits, history: HIST[h], today: '2026-11-02', equipment: eq, practices, mental: null, mentalItems: [] }));
        }
        for (const fk of ['nofingers', 'none', 'method']) {
          const fingers = fk === 'nofingers' ? undefined : fk === 'none' ? { mode: 'none' } :
            { mode: 'method', methodId: 'max', variant: 'lastre', exerciseId: 'max-hang', loadKg: 5, weeks: 8, notes: [], items: [{ exerciseId: 'max-hang', name: 'Max hang', sets: 5, workSec: 10, restSec: 180, weight: 5 }] };
          out[`plan|${goal}|${experience}|e${ei}|l${li}|${minutes}|${days}|p${pi}|${fk}`] = strip(R.recommendPlan({ catalog, X, profile, limits, practices, equipment: eq, fingers }));
        }
      }
    }
  for (const goal of ['fuerza', 'resistencia', 'potencia', 'tecnica', 'general']) for (const level of [1, 2, 3]) for (let days = 1; days <= 7; days++)
    for (const minutes of [20, 45, 90, 150]) for (const [ei, equipment] of [['peso-corporal'], ['multipresa', 'barra'], ['barra', 'gomas', 'pesas', 'maquinas', 'rocodromo', 'campus', 'multipresa']].entries())
      out[`xplan|${goal}|${level}|${days}|${minutes}|e${ei}`] = strip(X.recommendPlan(catalog, { goal, level, days, minutes, equipment }));
  return out;
}
module.exports = run;
if (require.main === module && process.argv[2] !== "--digest") process.stdout.write(JSON.stringify(run()));

// Resumen compacto: un hash por grupo (tipo|objetivo|experiencia|material) para guardar en el repo.
function digest(out) {
  const crypto = require('crypto');
  const groups = {};
  Object.keys(out).sort().forEach(k => {
    const g = k.split('|').slice(0, 4).join('|');
    (groups[g] = groups[g] || crypto.createHash('sha256')).update(k + '=' + JSON.stringify(out[k]) + '\n');
  });
  const res = {};
  Object.keys(groups).sort().forEach(g => { res[g] = groups[g].digest('hex').slice(0, 16); });
  return { cases: Object.keys(out).length, groups: res };
}
module.exports.digest = digest;
if (require.main === module && process.argv[2] === '--digest') { /* handled below */ }
if (require.main === module && process.argv[2] === "--digest") process.stdout.write(JSON.stringify(digest(run()), null, 1));
