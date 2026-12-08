/** Análisis de mutación de src/actividad.mjs (evidencia de que cada control es necesario).
 *
 * Uso:  node scripts/mutacion.mjs [carpeta]   (por defecto: salidas; requiere scripts/ejecutar.mjs previo)
 *
 * Cada mutante introduce UN defecto en una copia temporal del repositorio y ejecuta:
 * (1) las 39 pruebas originales con el reporter TAP y (2) las evidencias adicionales sobre una
 * copia de las evidencias públicas de la sesión. Nada se escribe en la carpeta original salvo
 * mutacion.json al final. Estados: ELIMINADO, SOBREVIVE, EQUIVALENTE, NO_APLICADO y ERROR_EJECUCION.
 * Antes de los mutantes se ejecuta la copia sin cambios: si no da 39/39 y 0 errores adicionales,
 * el análisis se detiene (un fallo de infraestructura no puede contarse como mutante eliminado).
 */
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { sha256, canonico } from '../src/core.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const salidas = resolve(process.argv[2] ?? join(raiz, 'salidas'));
if (!existsSync(join(salidas, 'cadena.json'))) throw new Error(`No hay evidencias en ${salidas}. Ejecute antes scripts/ejecutar.mjs.`);
const sesion = sha256(canonico(JSON.parse(readFileSync(join(salidas, 'referencias/registro_publico.json'), 'utf8')))).slice(0, 16);
// Las sustituciones se definen con LF; se normaliza por si la copia de trabajo tiene CRLF.
const original = readFileSync(join(raiz, 'src/actividad.mjs'), 'utf8').replace(/\r\n/g, '\n');
const PRUEBAS = ['test/base.test.mjs', 'test/actividad.test.mjs'];
const TOTAL_PRUEBAS = 39;
const LIMITE_MS = 120_000;

const EQUIVALENCIA_MU09 = 'examinarVotos cuenta como máximo una organización por voto válido, por lo que organizaciones <= votosValidos.'
  + ' Con el mínimo de tres organizaciones vigente, tres organizaciones implican al menos tres votos válidos:'
  + ' reducir el mínimo de votos a dos no cambia ningún resultado posible bajo el contrato actual.';
const mutantes = [
  ['MU01', 'validarEvento acepta cantidad 0 (<= por <)', 'cantidad <= 0) return false', 'cantidad < 0) return false'],
  ['MU02', 'validarEvento omite el viaje de ida y vuelta de la fecha', 'instante.toISOString() !== fecha', 'false'],
  ['MU03', 'validarEvento admite campos adicionales', 'campos.length !== CAMPOS_EVENTO.length || ', 'false && '],
  ['MU04', 'validarEvento no comprueba el emisor', 'if (!organizaciones.includes(emisor)) return false;', ''],
  ['MU05', 'verificarAutoria ignora la red recibida', '`EVENTO:${red}`', '`EVENTO:cacaoandes-aula-s1`'],
  ['MU06', 'verificarAutoria no comprueba la huella publicada', 'if (actor.huella !== undefined && huella(actor.publica) !== actor.huella) return false;', ''],
  ['MU07', 'evaluarQuorum tolera votos incorrectos', 'const aceptado = errores.length === 0\n      &&', 'const aceptado = true\n      &&'],
  ['MU08', 'evaluarQuorum no exige 3 organizaciones', 'organizaciones >= MIN_ORGANIZACIONES', 'true'],
  ['MU09', 'evaluarQuorum exige solo 2 votos', 'const MIN_VOTOS_VALIDOS = 3;', 'const MIN_VOTOS_VALIDOS = 2;', EQUIVALENCIA_MU09],
  ['MU10', 'validarCadena descarta el checkpoint', 'reglas, checkpoint);', 'reglas, null);'],
  ['MU11', 'recuperarCapacidad no compara la huella', 'if (huella(privada) !== huellaEsperada) return false;', ''],
  ['MU12', 'verificarInclusion acepta sin comprobar', 'return verificarPrueba(tx, prueba, raiz) === true;', 'return true;'],
];

const ocurrencias = (texto, buscado) => texto.split(buscado).length - 1;
const excluidas = new Set(['.git', 'salidas', 'evidencias', 'node_modules']);
const primerNivel = ruta => relative(raiz, ruta).split(sep)[0];

// El repositorio y las evidencias públicas se copian una sola vez a una plantilla local: cada mutante
// parte de ella y no vuelve a leer la carpeta original (evita fallos de E/S en carpetas sincronizadas o montadas).
const plantilla = mkdtempSync(join(tmpdir(), 'cacaoandes-base-'));
cpSync(raiz, plantilla, { recursive: true, filter: s => !excluidas.has(primerNivel(s)) });
cpSync(salidas, join(plantilla, 'salidas'), { recursive: true });
process.on('exit', () => rmSync(plantilla, { recursive: true, force: true }));

/** Ejecuta pruebas y evidencias adicionales en una copia aislada; devuelve conteos o un error. */
function evaluar(codigo) {
  const dir = mkdtempSync(join(tmpdir(), 'cacaoandes-mut-'));
  try {
    cpSync(plantilla, dir, { recursive: true });
    writeFileSync(join(dir, 'src/actividad.mjs'), codigo);
    const t = spawnSync(process.execPath, ['--test', '--test-reporter=tap', ...PRUEBAS],
      { cwd: dir, encoding: 'utf8', timeout: LIMITE_MS });
    if (t.error || t.status === null) return { error: `pruebas no terminaron: ${t.error?.message ?? t.signal}` };
    const contar = clave => Number(new RegExp(`^# ${clave} (\\d+)$`, 'm').exec(t.stdout)?.[1] ?? NaN);
    const [pruebas, aprobadas, fallidas] = ['tests', 'pass', 'fail'].map(contar);
    if (pruebas !== TOTAL_PRUEBAS || aprobadas + fallidas !== pruebas) {
      return { error: `el ejecutor no informó ${TOTAL_PRUEBAS} pruebas (tests=${pruebas}, pass=${aprobadas}, fail=${fallidas})` };
    }
    if ((fallidas > 0) !== (t.status !== 0)) return { error: `código de salida ${t.status} incoherente con fail=${fallidas}` };
    const detectadoPor = [...t.stdout.matchAll(/^not ok \d+ - ([A-Z]\d\d .+)$/gm)].map(m => m[1].trim());
    const archivoX = join(dir, 'salidas', 'evidencias_adicionales.json');
    rmSync(archivoX, { force: true }); // si el script falla no debe leerse el resultado de la sesión principal
    const x = spawnSync(process.execPath, ['scripts/evidencias_adicionales.mjs', 'salidas'],
      { cwd: dir, encoding: 'utf8', timeout: LIMITE_MS });
    if (x.error || ![0, 1].includes(x.status) || !existsSync(archivoX)) {
      return { error: `evidencias adicionales no terminaron (código ${x.status}): ${(x.stderr || '').split('\n')[0]}` };
    }
    const resumenX = JSON.parse(readFileSync(archivoX, 'utf8'));
    if (resumenX.sesion !== sesion || (resumenX.errores > 0) !== (x.status === 1)) {
      return { error: 'evidencias adicionales incoherentes con la sesión o con su código de salida' };
    }
    return { pruebasFallidas: fallidas, detectadoPor, adicionalesFallidas: resumenX.registros.filter(r => r.estado !== 'OK').map(r => r.id) };
  } catch (error) {
    return { error: `fallo de infraestructura: ${error.message}` }; // nunca se cuenta como mutante eliminado
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const base = evaluar(original);
if (base.error || base.pruebasFallidas !== 0 || base.adicionalesFallidas.length !== 0) {
  console.error(`Línea base sin mutar no válida: ${base.error ?? JSON.stringify(base)}`);
  process.exit(2);
}
console.log(`Línea base sin mutar: ${TOTAL_PRUEBAS}/${TOTAL_PRUEBAS} pruebas y 0 errores adicionales (sesión ${sesion}).`);

const resultados = [];
for (const [id, descripcion, buscar, reemplazo, equivalencia] of mutantes) {
  const veces = ocurrencias(original, buscar);
  if (veces !== 1) {
    resultados.push({ id, descripcion, estado: 'NO_APLICADO', detalle: `texto encontrado ${veces} veces (se exige exactamente 1)` });
    console.log(`[NO_APLICADO] ${id} ${descripcion}`);
    continue;
  }
  const mutado = original.replace(buscar, () => reemplazo);
  const r = evaluar(mutado);
  let estado;
  if (r.error) estado = 'ERROR_EJECUCION';
  else if (r.pruebasFallidas > 0 || r.adicionalesFallidas.length > 0) estado = 'ELIMINADO';
  else estado = equivalencia ? 'EQUIVALENTE' : 'SOBREVIVE';
  resultados.push({ id, descripcion, estado, ...r, ...(estado === 'EQUIVALENTE' ? { justificacion: equivalencia } : {}) });
  console.log(`[${estado}] ${id} ${descripcion}${r.error ? ` | ${r.error}`
    : ` | originales: ${r.pruebasFallidas} ${JSON.stringify(r.detectadoPor)} | adicionales: ${JSON.stringify(r.adicionalesFallidas)}`}`);
}

const contar = estado => resultados.filter(r => r.estado === estado).length;
const resumen = { sesion, total: resultados.length, eliminados: contar('ELIMINADO'), equivalentes: contar('EQUIVALENTE'),
  sobrevivientes: contar('SOBREVIVE'), noAplicados: contar('NO_APLICADO'), erroresEjecucion: contar('ERROR_EJECUCION') };
writeFileSync(join(salidas, 'mutacion.json'), JSON.stringify({ ...resumen, resultados }, null, 2) + '\n');
const noEquivalentes = resumen.total - resumen.equivalentes;
console.log(`\nMutantes eliminados: ${resumen.eliminados}/${resumen.total}; no equivalentes eliminados: ${resumen.eliminados}/${noEquivalentes}.`);
if (resumen.sobrevivientes || resumen.noAplicados || resumen.erroresEjecucion) process.exitCode = 1;
