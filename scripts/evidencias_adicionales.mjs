/** Evidencias adicionales (no reemplaza ni modifica las pruebas originales).
 *
 * Uso:  node scripts/evidencias_adicionales.mjs [carpeta]   (por defecto: salidas)
 *
 * Parte A trabaja SOBRE LAS EVIDENCIAS DE LA MISMA EJECUCIÓN (cadena, registro público,
 * checkpoint, prueba de inclusión y cuatro copias) generadas por scripts/ejecutar.mjs.
 * Parte B usa una sesión sintética en memoria (identidades nuevas) para escenarios que
 * requieren firmar: emisor legítimo que declara un dato falso y adversario que sustituye
 * el registro público. Nunca se imprimen ni guardan claves privadas ni contraseñas.
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as a from '../src/actividad.mjs';
import { sha256, canonico, arbolMerkle, hashCabecera, crearPrueba, nuevaIdentidad, firmar,
  proponerBloque, emitirVoto, huella } from '../src/core.mjs';

const carpeta = resolve(process.argv[2] ?? fileURLToPath(new URL('../salidas', import.meta.url)));
// Casos que firman con identidades sintéticas creadas en memoria; el resto usa solo artefactos de la sesión.
const SINTETICOS = new Set(['X-F04', 'X-V01', 'X-V02', 'X-V03', 'X-V04']);
const leer = r => JSON.parse(readFileSync(join(carpeta, r), 'utf8'));
const copia = v => structuredClone(v);
const registros = [];
const anotar = (id, requisito, descripcion, esperado, obtenido, detalle = undefined) => {
  const estado = JSON.stringify(esperado) === JSON.stringify(obtenido) ? 'OK' : 'ERROR';
  registros.push({ id, requisito, descripcion, esperado, obtenido, estado,
    procedencia: SINTETICOS.has(id) ? 'sintetica' : 'sesion', ...(detalle ? { detalle } : {}) });
  console.log(`[${estado}] ${id} ${descripcion} -> ${JSON.stringify(obtenido)}`);
};
const recalcular = cadena => {
  for (const [i, b] of cadena.entries()) {
    b.cabecera.anterior = i ? cadena[i - 1].hash : '0'.repeat(64);
    b.cabecera.raizMerkle = arbolMerkle(b.transacciones).raiz;
    b.hash = hashCabecera(b.cabecera);
  }
  return cadena;
};

// ------------------------------- PARTE A -----------------------------------
const cadena = leer('cadena.json');
const ctx = leer('referencias/registro_publico.json');
const cp = leer('referencias/checkpoint.json');
const inc = leer('inclusion.json');
const txs = cadena.flatMap(b => b.transacciones);
const ev0 = txs[0].evento;
const orgs = ctx.organizaciones;

// A1. Validación del contrato de datos: casos límite adicionales a E01-E05.
const casosEvento = [
  ['X-E01', 'cantidad cero', { ...ev0, cantidad: 0 }],
  ['X-E02', 'cantidad decimal', { ...ev0, cantidad: 1.5 }],
  ['X-E03', 'cantidad como texto', { ...ev0, cantidad: '150' }],
  ['X-E04', 'cantidad fuera de entero seguro', { ...ev0, cantidad: 2 ** 53 }],
  ['X-E05', 'tipo fuera del catálogo', { ...ev0, tipo: 'VENTA' }],
  ['X-E06', 'tipo en minúsculas', { ...ev0, tipo: 'registro' }],
  ['X-E07', 'campo obligatorio ausente (fecha)', (({ fecha, ...r }) => r)(ev0)],
  ['X-E08', 'fecha sin milisegundos ni Z', { ...ev0, fecha: '2026-10-12T09:00:00' }],
  ['X-E09', 'fecha con desfase horario', { ...ev0, fecha: '2026-10-12T09:00:00.000+05:00' }],
  ['X-E10', 'fecha 2026-02-29 (año no bisiesto)', { ...ev0, fecha: '2026-02-29T10:00:00.000Z' }],
  ['X-E11', 'hora 24:00', { ...ev0, fecha: '2026-10-12T24:00:00.000Z' }],
  ['X-E12', 'emisor "__proto__" (clave heredada)', { ...ev0, emisor: '__proto__' }],
  ['X-E13', 'lote vacío', { ...ev0, lote: '   ' }],
];
for (const [id, d, ev] of casosEvento) anotar(id, 'R1 contrato de datos', d, false, a.validarEvento(ev, orgs));
anotar('X-E14', 'R1 contrato de datos', 'fecha bisiesta válida 2028-02-29', true,
  a.validarEvento({ ...ev0, fecha: '2028-02-29T10:00:00.000Z' }, orgs));
anotar('X-E15', 'R1 contrato de datos', 'los seis eventos de la cadena cumplen el contrato', true,
  txs.every(t => a.validarEvento(t.evento, orgs)));

// A2. Autoría.
anotar('X-F01', 'R2 autoría', 'las seis transacciones verifican contra la clave de su emisor', true,
  txs.every(t => a.verificarAutoria(t, ctx.actores, ctx.red)));
anotar('X-F02', 'R2 autoría', 'evento del productor reasignado al transportista (misma firma)', false,
  a.verificarAutoria({ ...txs[0], evento: { ...ev0, emisor: 'transportista' } }, ctx.actores, ctx.red));
anotar('X-F03', 'R2 autoría', 'firma del despacho (CA-002) pegada al registro (CA-001)', false,
  a.verificarAutoria({ evento: ev0, firma: txs[1].firma }, ctx.actores, ctx.red));
anotar('X-F04', 'R2 autoría', 'transacción que incluye su propia clave pública (se ignora y se rechaza)', false,
  (() => { const k = nuevaIdentidad(); const e = { ...ev0, cantidad: 999 };
    const t = { evento: e, firma: firmar(e, k.privada, `EVENTO:${ctx.red}`), publica: k.publica };
    return a.verificarAutoria(t, ctx.actores, ctx.red); })());
anotar('X-F05', 'R2 autoría', 'registro público con huella que no corresponde a la clave', false,
  (() => { const act = copia(ctx.actores); act.productor.huella = '0'.repeat(64);
    return a.verificarAutoria(txs[0], act, ctx.red); })());

// A3. Inclusión (Merkle) contra la raíz de referencia del bloque 0.
anotar('X-M01', 'R3 inclusión', 'prueba de inclusion.json contra la raíz guardada', true,
  a.verificarInclusion(inc.transaccion, inc.prueba, inc.raiz));
anotar('X-M02', 'R3 inclusión', 'firma alterada en la hoja', false,
  a.verificarInclusion({ ...inc.transaccion, firma: txs[1].firma }, inc.prueba, inc.raiz));
anotar('X-M03', 'R3 inclusión', 'posición declarada incorrecta (índice 1)', false,
  a.verificarInclusion(inc.transaccion, { ...copia(inc.prueba), indice: 1 }, inc.raiz));
anotar('X-M04', 'R3 inclusión', 'misma transacción contra la raíz del bloque 1', false,
  a.verificarInclusion(inc.transaccion, inc.prueba, cadena[1].cabecera.raizMerkle));
anotar('X-M05', 'R3 inclusión', 'CA-002 con su propia prueba (índice 1) en el bloque 0', true,
  a.verificarInclusion(txs[1], crearPrueba(cadena[0].transacciones, 1), cadena[0].cabecera.raizMerkle));
anotar('X-M06', 'R3 inclusión', 'raíz que el adversario recalcula para su transacción alterada (aceptada => la raíz debe ser confiable)', true,
  (() => { const t = copia(inc.transaccion); t.evento.cantidad = 1;
    const hojas = [t, cadena[0].transacciones[1]];
    return a.verificarInclusion(t, crearPrueba(hojas, 0), arbolMerkle(hojas).raiz); })());

// A4. Quórum con detalle (los objetos completos quedan como evidencia).
const b0 = cadena[0];
const q = (votos, reg = ctx.validadores, h = b0.hash) => a.evaluarQuorum(votos, reg, h, ctx.red);
const detalleQ = (id, d, esperado, r) => anotar(id, 'R4 quórum e independencia', d, esperado, r.aceptado,
  { votosValidos: r.votosValidos, organizaciones: r.organizaciones, errores: r.errores });
detalleQ('X-Q01', '4 validadores disponibles', true, q(b0.votos));
detalleQ('X-Q02', '3 disponibles (1 ausente)', true, q(b0.votos.slice(0, 3)));
detalleQ('X-Q03', '2 disponibles (2 ausentes): la propuesta se detiene', false, q(b0.votos.slice(0, 2)));
detalleQ('X-Q04', 'voto repetido + 3 votos válidos (política de cero votos incorrectos)', false,
  q([...b0.votos.slice(0, 3), b0.votos[0]]));
detalleQ('X-Q05', 'voto real del bloque 1 presentado para el bloque 0', false,
  q([...b0.votos.slice(0, 2), cadena[1].votos[2]]));
detalleQ('X-Q06', 'firma de voto alterada', false,
  q([...b0.votos.slice(0, 2), { ...b0.votos[2], firma: b0.votos[3].firma }]));
const regDos = copia(ctx.validadores); regDos.v_transportista.organizacion = 'cooperativa';
detalleQ('X-Q07', 'registro atribuye 2 claves a la misma organización (4 votos, 3 organizaciones)', true, q(b0.votos, regDos));
detalleQ('X-Q08', 'mismo registro, sin el voto del exportador (3 votos, 2 organizaciones)', false,
  q([b0.votos[0], b0.votos[1], b0.votos[2]], regDos));
detalleQ('X-Q09', 'votos no son un arreglo', false, q(null));

// A5. Cadena, truncamiento, checkpoint y copias.
anotar('X-C01', 'R5 integridad de la cadena', 'cadena.json con registro público y checkpoint', true,
  a.validarCadena(cadena, ctx, cp).ok);
const r2 = recalcular((() => { const c = copia(cadena); c[0].transacciones[0].evento.cantidad = 140; return c; })());
const rr2 = a.validarCadena(r2, ctx);
anotar('X-C02', 'R5 integridad de la cadena', 'CAC-201 150->140 sacos con hashes recalculados (firmas y votos antiguos)', false,
  rr2.ok, { errores: rr2.errores });
const c3 = copia(cadena); [c3[1], c3[2]] = [c3[2], c3[1]];
const rr3 = a.validarCadena(c3, ctx);
anotar('X-C03', 'R5 integridad de la cadena', 'reordenamiento de bloques 1 y 2', false, rr3.ok, { errores: rr3.errores });
const pref = cadena.slice(0, -1);
anotar('X-C04', 'R5 checkpoint', 'prefijo de 2 bloques sin referencia (internamente válido)', true, a.validarCadena(pref, ctx).ok);
const rr5 = a.validarCadena(pref, ctx, cp);
anotar('X-C05', 'R5 checkpoint', 'prefijo de 2 bloques frente al checkpoint confiable', false, rr5.ok, { errores: rr5.errores });
const cpFalso = { red: ctx.red, bloques: pref.length, ultimoHash: pref.at(-1).hash };
anotar('X-C06', 'R5 checkpoint', 'prefijo frente a un checkpoint REEMPLAZADO por el adversario (aceptado)', true,
  a.validarCadena(pref, ctx, cpFalso).ok);
anotar('X-C07', 'R5 checkpoint', 'checkpoint de otra red', false, a.validarCadena(cadena, ctx, { ...cp, red: 'otra-red' }).ok);
anotar('X-C08', 'R5 robustez', 'cadena vacía', false, a.validarCadena([], ctx, cp).ok);

// Replicación: cuatro copias idénticas, y detección de una copia divergente.
const nodos = existsSync(join(carpeta, 'nodos')) ? readdirSync(join(carpeta, 'nodos')).filter(f => f.endsWith('.json')).sort() : [];
const hashesNodos = Object.fromEntries(nodos.map(f => [f, sha256(readFileSync(join(carpeta, 'nodos', f)))]));
const hashCadena = sha256(readFileSync(join(carpeta, 'cadena.json')));
anotar('X-N01', 'R6 replicación', 'cuatro copias del ledger con SHA-256 idéntico a cadena.json', true,
  nodos.length === 4 && Object.values(hashesNodos).every(h => h === hashCadena), { hashCadena, hashesNodos });
anotar('X-N02', 'R6 replicación', 'cada copia supera validarCadena con el checkpoint', true,
  nodos.every(f => a.validarCadena(JSON.parse(readFileSync(join(carpeta, 'nodos', f), 'utf8')), ctx, cp).ok));
const divergente = copia(cadena); divergente[2].transacciones[1].evento.cantidad = 85;
anotar('X-N03', 'R6 replicación', 'copia del exportador con CA-006 90->85 sacos', false, a.validarCadena(divergente, ctx, cp).ok);

// Trazabilidad por lote y reglas de negocio NO cubiertas por el contrato (observación).
const traza = {};
for (const lote of [...new Set(txs.map(t => t.evento.lote))]) {
  const evs = txs.map(t => t.evento).filter(e => e.lote === lote);
  traza[lote] = { secuencia: evs.map(e => `${e.id}:${e.tipo}:${e.emisor}:${e.cantidad}`),
    ordenTipos: evs.map(e => e.tipo).join('>') === 'REGISTRO>DESPACHO>RECEPCION',
    cantidadesConsistentes: new Set(evs.map(e => e.cantidad)).size === 1,
    fechasCrecientes: evs.every((e, i) => i === 0 || e.fecha > evs[i - 1].fecha) };
}
anotar('X-T01', 'R7 trazabilidad', 'ambos lotes: orden REGISTRO>DESPACHO>RECEPCION, cantidades y fechas consistentes', true,
  Object.values(traza).every(t => t.ordenTipos && t.cantidadesConsistentes && t.fechasCrecientes), traza);

// ------------------------------- PARTE B -----------------------------------
// Sesión sintética en memoria: nuevas identidades, mismos datos de caso.json.
const caso = JSON.parse(readFileSync(new URL('../datos/caso.json', import.meta.url), 'utf8'));
const construir = (eventos, ids) => {
  const act = {}; const val = {};
  for (const o of caso.organizaciones) {
    act[o] = { publica: ids[o].actor.publica, huella: huella(ids[o].actor.publica) };
    val[`v_${o}`] = { organizacion: o, publica: ids[o].validador.publica };
  }
  const t = eventos.map(e => ({ evento: e, firma: firmar(e, ids[e.emisor].actor.privada, `EVENTO:${caso.red}`) }));
  const cad = [];
  for (let i = 0; i < t.length; i += 2) {
    const b = proponerBloque(t.slice(i, i + 2), cad.at(-1), caso.red);
    b.votos = caso.organizaciones.map(o => emitirVoto(`v_${o}`, ids[o].validador.privada, b.hash, caso.red));
    cad.push(b);
  }
  return { cad, ctx: { red: caso.red, organizaciones: caso.organizaciones, actores: act, validadores: val },
    cp: { red: caso.red, bloques: cad.length, ultimoHash: cad.at(-1).hash } };
};
const ids = Object.fromEntries(caso.organizaciones.map(o => [o, { actor: nuevaIdentidad(), validador: nuevaIdentidad() }]));

// B1. Emisor legítimo declara un dato falso: el transportista firma un despacho de 140 sacos.
const falsos = copia(caso.eventos); falsos[1].cantidad = 140;
const s1 = construir(falsos, ids);
anotar('X-V01', 'R8 veracidad vs. integridad', 'despacho de 140 sacos (registrados 150) firmado por el transportista legítimo: la cadena lo ACEPTA', true,
  a.validarCadena(s1.cad, s1.ctx, s1.cp).ok, { nota: 'Integridad y autoría no prueban veracidad física; se requiere regla de conciliación por lote.' });

// B2. Adversario que controla las claves de 3 organizaciones (operador único) aprueba un bloque.
const s2 = construir(caso.eventos, ids);
const regCaptura = copia(s2.ctx.validadores);
const atacante = nuevaIdentidad();
for (const o of ['productor', 'transportista', 'exportador']) regCaptura[`v_${o}`].publica = atacante.publica;
const votosCaptura = ['productor', 'transportista', 'exportador'].map(o => emitirVoto(`v_${o}`, atacante.privada, s2.cad[0].hash, caso.red));
anotar('X-V02', 'R4 independencia', 'una sola persona con las claves de 3 organizaciones: el programa ACEPTA el quórum', true,
  a.evaluarQuorum(votosCaptura, regCaptura, s2.cad[0].hash, caso.red).aceptado,
  { nota: 'El software cuenta claves atribuidas; la independencia real exige gobierno y verificación externa.' });

// B3. Adversario reemplaza TODO el registro público y el checkpoint (reescritura completa).
const idsAtacante = Object.fromEntries(caso.organizaciones.map(o => [o, { actor: nuevaIdentidad(), validador: nuevaIdentidad() }]));
const reescrita = construir(falsos, idsAtacante);
anotar('X-V03', 'R5 raíz de confianza', 'historial reescrito con registro y checkpoint del adversario: aceptado con SUS referencias', true,
  a.validarCadena(reescrita.cad, reescrita.ctx, reescrita.cp).ok);
anotar('X-V04', 'R5 raíz de confianza', 'el mismo historial reescrito frente al registro y checkpoint legítimos: rechazado', false,
  a.validarCadena(reescrita.cad, s2.ctx, s2.cp).ok);

// ------------------------------- SALIDA ------------------------------------
const resumen = { generado: new Date().toISOString(), sesion: sha256(canonico(ctx)).slice(0, 16),
  procedencia: { sesion: 'artefactos públicos de la sesión principal (cadena, registro, checkpoint, inclusión y copias)',
    sintetica: 'identidades nuevas creadas en memoria para escenarios que requieren firmar (X-F04, X-V01 a X-V04)' },
  total: registros.length, correctas: registros.filter(r => r.estado === 'OK').length,
  errores: registros.filter(r => r.estado === 'ERROR').length, registros };
writeFileSync(join(carpeta, 'evidencias_adicionales.json'), JSON.stringify(resumen, null, 2) + '\n');
console.log(`\nEvidencias adicionales correctas: ${resumen.correctas}/${resumen.total}`);
if (resumen.errores) process.exitCode = 1;
