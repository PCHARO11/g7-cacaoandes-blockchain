/** Orquesta UNA sesión completa y REEMPLAZA evidencias/ con sus resultados (multiplataforma).
 *
 * Uso:  node scripts/generar_evidencias.mjs --confirmar
 *
 * Regenerar crea identidades nuevas: cambian claves públicas, firmas, hashes, raíces, checkpoint
 * y respaldo. Para revisar la entrega sin modificarla use scripts/verificar_evidencias.mjs.
 *
 * Secuencia: diagnóstico -> pruebas base -> grupos E,F,M,Q,C,R -> ejecución completa ->
 * 39 pruebas -> trazabilidad CAC-201 y CAC-202 -> evidencias adicionales -> mutación.
 * Procedencia: la ejecución completa (paso 10) produce la sesión principal (resultados.json,
 * cadena, inclusión, registro, checkpoint, copias y respaldo); trazabilidad, adicionales (parte A)
 * y mutación leen esos mismos artefactos públicos. Los grupos y node --test crean entornos propios.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, cpSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256, canonico } from '../src/core.mjs';

if (!process.argv.includes('--confirmar')) {
  console.error('Este comando borra y reemplaza evidencias/ con una sesión nueva (claves, firmas y hashes distintos).\n'
    + 'Para verificar la entrega sin modificarla:  node scripts/verificar_evidencias.mjs\n'
    + 'Para regenerar de todos modos:              node scripts/generar_evidencias.mjs --confirmar');
  process.exit(1);
}
if (!process.versions.node.startsWith('24.')) console.warn(`Aviso: el docente exige Node.js 24 y se está usando ${process.version}.`);

const raiz = fileURLToPath(new URL('..', import.meta.url));
const ev = join(raiz, 'evidencias');
const consola = join(ev, 'consola');
rmSync(join(raiz, 'salidas'), { recursive: true, force: true });
rmSync(ev, { recursive: true, force: true });
mkdirSync(consola, { recursive: true });

const pasos = [
  ['01_version', ['--version']],
  ['02_diagnostico', ['scripts/diagnostico.mjs']],
  ['03_pruebas_base', ['--test', 'test/base.test.mjs']],
  ...['E', 'F', 'M', 'Q', 'C', 'R'].map((g, i) => [`${String(4 + i).padStart(2, '0')}_grupo_${g}`, ['scripts/ejecutar.mjs', `--grupo=${g}`]]),
  ['10_ejecucion_completa', ['scripts/ejecutar.mjs']],
  ['11_pruebas_39', ['--test', 'test/base.test.mjs', 'test/actividad.test.mjs']],
  ['12_trazabilidad_CAC-201', ['scripts/trazabilidad.mjs', 'CAC-201']],
  ['13_trazabilidad_CAC-202', ['scripts/trazabilidad.mjs', 'CAC-202']],
  ['14_evidencias_adicionales', ['scripts/evidencias_adicionales.mjs', 'salidas']],
  ['15_mutacion', ['scripts/mutacion.mjs', 'salidas']],
];
const resumen = [];
for (const [nombre, args] of pasos) {
  const r = spawnSync(process.execPath, args, { cwd: raiz, encoding: 'utf8' });
  const comando = `node ${args.join(' ')}`;
  writeFileSync(join(consola, `${nombre}.txt`),
    `$ ${comando}\n# fecha: ${new Date().toISOString()}\n\n${r.stdout}${r.stderr ? `\n[stderr]\n${r.stderr}` : ''}\n# código de salida: ${r.status}\n`);
  resumen.push({ paso: nombre, comando, codigoSalida: r.status });
  console.log(`${r.status === 0 ? 'OK ' : 'ERR'} ${comando}`);
}
cpSync(join(raiz, 'salidas'), ev, { recursive: true });

// Manifiesto calculado sobre los bytes reales copiados a evidencias/.
const listar = d => readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? listar(join(d, e.name)) : [join(d, e.name)]));
const archivos = listar(ev).map(p => ({ archivo: relative(ev, p).split(sep).join('/'), sha256: sha256(readFileSync(p)) }))
  .sort((x, y) => (x.archivo < y.archivo ? -1 : 1));
const registro = JSON.parse(readFileSync(join(ev, 'referencias/registro_publico.json'), 'utf8'));
writeFileSync(join(ev, 'MANIFIESTO.json'), JSON.stringify({
  generado: new Date().toISOString(),
  node: process.version,
  sesion: sha256(canonico(registro)).slice(0, 16),
  nota: 'SHA-256 de cada evidencia para detectar cambios accidentales o parciales. No es una firma digital ni una referencia externa.',
  pasos: resumen,
  archivos,
}, null, 2) + '\n');
console.log(`\nArchivos de evidencia registrados: ${archivos.length}.`);

const verificacion = spawnSync(process.execPath, ['scripts/verificar_evidencias.mjs', '--sin-informe'], { cwd: raiz, encoding: 'utf8' });
console.log(verificacion.stdout.split('\n').filter(l => /^(\[FALLA\]|Comprobaciones|RESULTADO)/.test(l)).join('\n'));
console.log('Las claves, hashes y firmas cambiaron: actualice los valores citados en docs/INFORME.md y ejecute scripts/verificar_evidencias.mjs.');
if (resumen.some(p => p.codigoSalida !== 0) || verificacion.status !== 0) process.exitCode = 1;
