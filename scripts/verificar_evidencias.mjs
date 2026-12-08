/** Verifica las evidencias entregadas SIN regenerarlas: no crea identidades ni escribe archivos.
 *
 * Uso:  node scripts/verificar_evidencias.mjs [carpeta] [--sin-informe]   (por defecto: evidencias)
 *
 * 1. Manifiesto SHA-256: hashes, faltantes, duplicados, rutas inesperadas y archivos no registrados.
 * 2. Archivos originales del docente: SHA-256 igual al del commit inicial (68b9bb7).
 * 3. Evidencias públicas de la sesión principal: cadena, checkpoint, firmas, quórum, Merkle,
 *    inclusión, cuatro copias, ambos lotes y coherencia de resultados, adicionales y mutación.
 * 4. Control de secretos en todos los archivos de la entrega y, si existe .git, en el historial.
 * 5. Coherencia de docs/INFORME.md: cita los valores de esta sesión y ningún hash de otra
 *    (se omite con --sin-informe, que usa generar_evidencias.mjs antes de actualizar el informe).
 *
 * Termina con código 0 solo si todas las comprobaciones son correctas. El manifiesto detecta
 * cambios accidentales o parciales; no es una firma digital: quien pueda reemplazar a la vez
 * los archivos y el manifiesto puede hacer que coincidan.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative, resolve, sep, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { spawnSync } from 'node:child_process';
import * as a from '../src/actividad.mjs';
import { sha256, canonico, arbolMerkle, hashCabecera } from '../src/core.mjs';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const argumentos = process.argv.slice(2);
const ev = resolve(argumentos.find(x => !x.startsWith('--')) ?? join(raiz, 'evidencias'));
let fallas = 0;
let total = 0;
const comprobar = (descripcion, ok, detalle = '') => {
  total++;
  if (!ok) fallas++;
  console.log(`[${ok ? 'OK' : 'FALLA'}] ${descripcion}${!ok && detalle ? ` -> ${detalle}` : ''}`);
  return ok;
};
// Un archivo ilegible o con formato inesperado cuenta como falla, no detiene las demás secciones.
const seccion = (titulo, fn) => {
  console.log(`\n== ${titulo}`);
  try { fn(); } catch (error) { comprobar(`${titulo}: sección verificable`, false, error.message); }
};
const listar = dir => readdirSync(dir, { withFileTypes: true })
  .flatMap(d => (d.isDirectory() ? listar(join(dir, d.name)) : [join(dir, d.name)]));
const rel = (base, p) => relative(base, p).split(sep).join('/');
const leer = r => JSON.parse(readFileSync(join(ev, r), 'utf8'));
const sinCR = bytes => bytes.toString('utf8').replace(/\r\n/g, '\n');

console.log(`Carpeta verificada: ${rel(process.cwd(), ev) || '.'}`);

// --------------------------------------------------------------------------- 1
seccion('1. Manifiesto SHA-256 (evidencias/MANIFIESTO.json)', () => {
  const manifiesto = leer('MANIFIESTO.json');
  const entradas = Array.isArray(manifiesto.archivos) ? manifiesto.archivos : [];
  const rutas = entradas.map(e => e.archivo);
  const segura = r => typeof r === 'string' && r !== '' && !isAbsolute(r) && !r.includes('\\')
    && !r.split('/').some(s => s === '' || s === '.' || s === '..') && r !== 'MANIFIESTO.json';
  comprobar(`el manifiesto registra ${entradas.length} archivos`, entradas.length > 0);
  comprobar('sin rutas duplicadas', new Set(rutas).size === rutas.length);
  const inseguras = rutas.filter(r => !segura(r));
  comprobar('rutas relativas dentro de la carpeta de evidencias', inseguras.length === 0, inseguras.join(', '));
  const faltan = [];
  const distintos = [];
  const soloFinLinea = [];
  for (const { archivo, sha256: esperado } of entradas.filter(e => segura(e.archivo))) {
    const ruta = join(ev, archivo);
    if (!existsSync(ruta)) { faltan.push(archivo); continue; }
    const bytes = readFileSync(ruta);
    if (sha256(bytes) === esperado) continue;
    distintos.push(archivo);
    if (sha256(sinCR(bytes)) === esperado) soloFinLinea.push(archivo);
  }
  comprobar('sin archivos faltantes', faltan.length === 0, faltan.join(', '));
  comprobar(`SHA-256 coincidentes: ${entradas.length - faltan.length - distintos.length}/${entradas.length}`,
    distintos.length === 0 && faltan.length === 0, distintos.join(', '));
  if (soloFinLinea.length) {
    console.log(`  ${soloFinLinea.length} archivo(s) difieren solo en finales de línea (CRLF): una herramienta`
      + ' convirtió los bytes. Revise core.autocrlf y .gitattributes; no indica por sí solo una alteración maliciosa.');
  }
  const registrados = new Set(rutas);
  const extra = listar(ev).map(p => rel(ev, p)).filter(r => r !== 'MANIFIESTO.json' && !registrados.has(r));
  comprobar('sin archivos adicionales no registrados', extra.length === 0, extra.join(', '));
  const exigidos = ['resultados.json', 'cadena.json', 'inclusion.json', 'referencias/registro_publico.json',
    'referencias/checkpoint.json', 'respaldo_cifrado.json',
    ...['productor', 'cooperativa', 'transportista', 'exportador'].map(o => `nodos/${o}.json`)];
  const ausentes = exigidos.filter(r => !registrados.has(r));
  comprobar('contiene los productos exigidos (resultados, cadena, inclusión, registro, checkpoint, 4 copias)',
    ausentes.length === 0, ausentes.join(', '));
  comprobar(`evidencias generadas con Node.js 24 (${manifiesto.node})`, /^v24\./.test(manifiesto.node ?? ''));
  const pasosFallidos = (manifiesto.pasos ?? []).filter(p => p.codigoSalida !== 0).map(p => p.paso);
  comprobar(`los ${manifiesto.pasos?.length ?? 0} pasos registrados terminaron con código 0`,
    manifiesto.pasos?.length > 0 && pasosFallidos.length === 0, pasosFallidos.join(', '));
});

// --------------------------------------------------------------------------- 2
// SHA-256 de los blobs del commit inicial del docente (68b9bb7), con finales de línea LF.
const ORIGINALES = {
  'datos/caso.json': '1acd734c7a2817d19e0a6d9095369a2c22d2d4f05b3259ee52223fbdcae31346',
  'src/core.mjs': '70a058585b0a46d752aa1aae2dab1653e56aa27d44882d46d83301b1d9c44f5a',
  'src/entorno.mjs': 'b514348f7c4681bf949f68e8424e158a859810d8310ce653e7f9621026f83f45',
  'src/casos_prueba.mjs': '0a5d45614bb5059ad12b5baf8568635dcbdadaf9ff58e37f1fabf45f981a01d3',
  'test/base.test.mjs': '183a609b7d45669ffb4925eb8b2554fc1878cde800966267246573ae03906cfc',
  'test/actividad.test.mjs': 'd0103a01f22e99a370a9e5c7a1e24ea7ecdf2c14ff96253b5708ac15413f6745',
  'scripts/diagnostico.mjs': '5c47b4f1ee20274ac71f4a37d195bb572475c672a847aea84a9dbca381096091',
  'scripts/ejecutar.mjs': '236d8feedb93ce25447ce6344758155106ff024cd9884765876d075960685ba8',
  'scripts/trazabilidad.mjs': '997389f6b672d1c84e698131a8d041ed9453fab9cf842657ad51b92d22ad2554',
  'docs/CONTRATO.md': 'fdcf62a449351104b118a8c1659cc5da1f8f8da048392fbff357c7cc33a51381',
};
seccion('2. Archivos originales del docente sin modificar', () => {
  for (const [archivo, esperado] of Object.entries(ORIGINALES)) {
    const ruta = join(raiz, archivo);
    if (!existsSync(ruta)) { comprobar(archivo, false, 'no existe'); continue; }
    const bytes = readFileSync(ruta);
    const ok = sha256(bytes) === esperado;
    comprobar(archivo, ok, sha256(sinCR(bytes)) === esperado ? 'difiere solo en finales de línea (CRLF)' : 'contenido distinto');
  }
});

// --------------------------------------------------------------------------- 3
seccion('3. Evidencias públicas de la sesión principal', () => {
  const cadena = leer('cadena.json');
  const ctx = leer('referencias/registro_publico.json');
  const cp = leer('referencias/checkpoint.json');
  const inc = leer('inclusion.json');
  const res = leer('resultados.json');
  const manifiesto = leer('MANIFIESTO.json');
  // La sesión se identifica por el registro público: cada crearEntorno() genera claves distintas.
  const sesion = sha256(canonico(ctx)).slice(0, 16);
  comprobar(`identificador de sesión ${sesion} = MANIFIESTO.json`, manifiesto.sesion === sesion, manifiesto.sesion);
  const txs = cadena.flatMap(b => b.transacciones);
  comprobar(`${txs.length} eventos, ${cadena.length} bloques, ${ctx.organizaciones.length} organizaciones`,
    txs.length === 6 && cadena.length === 3 && ctx.organizaciones.length === 4
    && res.registros === 6 && res.bloques === 3 && res.organizaciones === 4);
  comprobar(`resultados.json: ${res.correctas}/${res.comprobaciones} comprobaciones oficiales`,
    res.comprobaciones === 29 && res.correctas === 29 && res.errores === 0 && res.pendientes === 0);
  for (const [grupo, n] of Object.entries({ E: 5, F: 4, M: 3, Q: 7, C: 6, R: 4 })) {
    const g = leer(`resultados-${grupo}.json`);
    comprobar(`resultados-${grupo}.json: ${g.correctas}/${g.comprobaciones} (ejecución por grupo, entorno propio)`,
      g.comprobaciones === n && g.correctas === n);
  }
  for (const [i, b] of cadena.entries()) {
    const anterior = i ? cadena[i - 1].hash : '0'.repeat(64);
    comprobar(`bloque ${i}: red, índice y hash anterior ${anterior.slice(0, 12)}…`,
      b.cabecera.version === 1 && b.cabecera.red === ctx.red && b.cabecera.indice === i && b.cabecera.anterior === anterior);
    comprobar(`bloque ${i}: raíz de Merkle ${b.cabecera.raizMerkle.slice(0, 12)}… recalculada`,
      b.cabecera.raizMerkle === arbolMerkle(b.transacciones).raiz);
    comprobar(`bloque ${i}: hash de cabecera ${b.hash.slice(0, 12)}… recalculado`, b.hash === hashCabecera(b.cabecera));
    comprobar(`bloque ${i}: ${b.transacciones.length} eventos válidos firmados por la clave autorizada de su emisor`,
      b.transacciones.every(t => a.validarEvento(t.evento, ctx.organizaciones) && a.verificarAutoria(t, ctx.actores, ctx.red)));
    const q = a.evaluarQuorum(b.votos, ctx.validadores, b.hash, ctx.red);
    comprobar(`bloque ${i}: quórum ${q.votosValidos} votos válidos, ${q.organizaciones} organizaciones, ${q.errores.length} errores`, q.aceptado);
  }
  comprobar(`checkpoint: ${cp.bloques} bloques, último hash ${String(cp.ultimoHash).slice(0, 12)}…`,
    cp.red === ctx.red && cp.bloques === cadena.length && cp.ultimoHash === cadena.at(-1).hash);
  const v = a.validarCadena(cadena, ctx, cp);
  comprobar('validarCadena(cadena, registro público, checkpoint)', v.ok, v.errores.join(' '));
  comprobar('inclusion.json: transacción = primera del bloque 0 y raíz = raíz del bloque 0',
    isDeepStrictEqual(inc.transaccion, cadena[0].transacciones[0]) && inc.raiz === cadena[0].cabecera.raizMerkle);
  comprobar(`prueba de inclusión de ${inc.transaccion.evento.id} (${inc.prueba.hermanos.length} hermano) frente a la raíz recibida`,
    a.verificarInclusion(inc.transaccion, inc.prueba, inc.raiz));
  const bytesCadena = readFileSync(join(ev, 'cadena.json'));
  const copias = ctx.organizaciones.map(o => join(ev, 'nodos', `${o}.json`));
  comprobar(`cuatro copias idénticas byte a byte a cadena.json (SHA-256 ${sha256(bytesCadena).slice(0, 12)}…)`,
    copias.every(p => existsSync(p) && readFileSync(p).equals(bytesCadena)));
  for (const [lote, cantidad, ids] of [['CAC-201', 150, 'CA-001,CA-002,CA-003'], ['CAC-202', 90, 'CA-004,CA-005,CA-006']]) {
    const evs = txs.map(t => t.evento).filter(e => e.lote === lote);
    comprobar(`${lote}: ${evs.map(e => `${e.id} ${e.tipo} ${e.emisor} ${e.cantidad}`).join(' > ')}`,
      evs.map(e => e.id).join(',') === ids && evs.map(e => e.tipo).join('>') === 'REGISTRO>DESPACHO>RECEPCION'
      && evs.map(e => e.emisor).join('>') === 'productor>transportista>exportador' && evs.every(e => e.cantidad === cantidad));
  }
  const respaldo = leer('respaldo_cifrado.json');
  comprobar('respaldo_cifrado.json: solo parámetros públicos y texto cifrado (sin contraseña)',
    isDeepStrictEqual(Object.keys(respaldo).sort(), ['N', 'algoritmo', 'contenido', 'etiqueta', 'iv', 'kdf', 'p', 'r', 'sal', 'version']));
  const x = leer('evidencias_adicionales.json');
  comprobar(`evidencias_adicionales.json: ${x.correctas}/${x.total}, leídas de la sesión ${x.sesion}`,
    x.total > 0 && x.correctas === x.total && x.errores === 0 && x.sesion === sesion);
  const m = leer('mutacion.json');
  comprobar(`mutacion.json: ${m.eliminados} eliminados, ${m.equivalentes} equivalente(s), ${m.sobrevivientes} sobrevivientes,`
    + ` ${m.noAplicados} no aplicados, ${m.erroresEjecucion} errores de ejecución`,
    m.total === m.resultados?.length && m.eliminados + m.equivalentes === m.total
    && m.sobrevivientes === 0 && m.noAplicados === 0 && m.erroresEjecucion === 0 && m.sesion === sesion);
});

// --------------------------------------------------------------------------- 4
// Los patrones se arman por partes para que este archivo no coincida consigo mismo.
const SECRETOS = [
  new RegExp('-----BEGIN [A-Z ]*' + 'PRIVATE KEY-----'),
  new RegExp('MC4CAQAwBQYDK2Vw' + 'BCIEI'),                 // PKCS8 Ed25519 en base64 (clave privada sin cabecera)
  new RegExp('302e020100300506032b65' + '7004220420'),      // PKCS8 Ed25519 en hexadecimal
  /"(privada|privateKey|contrasena|password|secret|token|apiKey)"\s*:\s*"/i, // campo JSON con valor
];
const NOMBRES_PROHIBIDOS = /(^|\/)(\.env(\..+)?|id_(rsa|ecdsa|ed25519)|[^/]+\.(pem|key|p12|pfx))$/i;
seccion('4. Control de secretos', () => {
  const excluir = new Set(['.git', 'node_modules', 'salidas']);
  const archivos = readdirSync(raiz, { withFileTypes: true }).filter(d => !excluir.has(d.name))
    .flatMap(d => (d.isDirectory() ? listar(join(raiz, d.name)) : [join(raiz, d.name)]));
  const prohibidos = archivos.map(p => rel(raiz, p)).filter(r => NOMBRES_PROHIBIDOS.test(r));
  comprobar(`sin archivos .env, .pem, .key, .p12 ni claves SSH (${archivos.length} archivos revisados)`,
    prohibidos.length === 0, prohibidos.join(', '));
  const binario = /\.(png|jpe?g|pdf|docx|zip)$/i;
  const hallazgos = archivos.filter(p => !binario.test(p))
    .filter(p => SECRETOS.some(rx => rx.test(readFileSync(p, 'utf8')))).map(p => rel(raiz, p));
  comprobar('sin claves privadas, contraseñas ni tokens en archivos de texto', hallazgos.length === 0, hallazgos.join(', '));
  const git = spawnSync('git', ['log', '-p', '--all', '--no-color'], { cwd: raiz, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (git.status === 0 && existsSync(join(raiz, '.git'))) {
    comprobar('historial Git (git log -p --all) sin claves privadas ni contraseñas', !SECRETOS.some(rx => rx.test(git.stdout)));
  } else {
    console.log('[--] historial Git no disponible en esta copia (ZIP sin .git): los cambios constan en CHANGELOG.md');
  }
});

// --------------------------------------------------------------------------- 5
if (!argumentos.includes('--sin-informe')) seccion('5. Coherencia de docs/INFORME.md con las evidencias', () => {
  const informe = readFileSync(join(raiz, 'docs/INFORME.md'), 'utf8');
  const manifiesto = leer('MANIFIESTO.json');
  const cadena = leer('cadena.json');
  const cp = leer('referencias/checkpoint.json');
  const inc = leer('inclusion.json');
  const ctx = leer('referencias/registro_publico.json');
  const x = leer('evidencias_adicionales.json');
  const m = leer('mutacion.json');
  const corto = h => h.slice(0, 16);
  const shaCadena = sha256(readFileSync(join(ev, 'cadena.json')));
  const exigidos = [
    ['la versión de Node.js', manifiesto.node], ['el identificador de sesión', manifiesto.sesion],
    ...cadena.flatMap((b, i) => [[`el hash del bloque ${i}`, corto(b.hash)], [`la raíz de Merkle del bloque ${i}`, corto(b.cabecera.raizMerkle)]]),
    ['el último hash del checkpoint', corto(cp.ultimoHash)], ['el hermano de la prueba de inclusión', corto(inc.prueba.hermanos[0].hash)],
    ['el SHA-256 de cadena.json', corto(shaCadena)], ['las comprobaciones oficiales', '29/29'], ['las pruebas automáticas', '39/39'],
    ['las evidencias adicionales', `${x.correctas}/${x.total}`], ['la mutación', `${m.eliminados}/${m.total}`],
  ];
  for (const [nombre, valor] of exigidos) comprobar(`el informe cita ${nombre} (${valor})`, informe.includes(valor));
  // Todo valor hexadecimal largo del informe debe pertenecer a esta sesión (detecta cifras de ejecuciones anteriores).
  const propios = [manifiesto.sesion, shaCadena, cp.ultimoHash, inc.raiz, ...inc.prueba.hermanos.map(h => h.hash),
    ...cadena.flatMap(b => [b.hash, b.cabecera.anterior, b.cabecera.raizMerkle]), ...Object.values(ctx.actores).map(v => v.huella)];
  const citados = [...new Set(informe.match(/\b[a-f0-9]{16,64}\b/g) ?? [])];
  const ajenos = citados.filter(h => !propios.some(v => v.startsWith(h)));
  comprobar(`los ${citados.length} valores hexadecimales citados pertenecen a la sesión`, ajenos.length === 0, ajenos.join(', '));
});

console.log(`\nComprobaciones correctas: ${total - fallas}/${total}`);
console.log(fallas ? 'RESULTADO: las evidencias NO superan la verificación.' : 'RESULTADO: evidencias verificadas sin regenerarlas.');
process.exitCode = fallas ? 1 : 0;
