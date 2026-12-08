/** Ejecuta el caso, contrasta resultados y conserva únicamente evidencias públicas. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as actividad from '../src/actividad.mjs';
import { crearEntorno } from '../src/entorno.mjs';
import { casosDeActividad } from '../src/casos_prueba.mjs';

const e = crearEntorno();
const opcion = process.argv.slice(2).find(a => a.startsWith('--grupo='));
const grupo = opcion?.split('=')[1];
if (grupo && !['E', 'F', 'Q', 'M', 'C', 'R'].includes(grupo)) throw new Error('Grupo permitido: E, F, Q, M, C o R.');
const salida = fileURLToPath(new URL('../salidas/', import.meta.url));
mkdirSync(salida, { recursive: true });
const guardar = (ruta, valor) => {
  const destino = resolve(salida, ruta);
  mkdirSync(resolve(destino, '..'), { recursive: true });
  writeFileSync(destino, JSON.stringify(valor, null, 2) + '\n');
};
const resultados = casosDeActividad(actividad, e).filter(caso => !grupo || caso.nombre.startsWith(grupo)).map(caso => {
  try {
    const obtenido = caso.ejecutar();
    return { caso: caso.nombre, esperado: caso.esperado, obtenido, estado: obtenido === caso.esperado ? 'OK' : 'ERROR' };
  } catch (error) {
    return { caso: caso.nombre, esperado: caso.esperado, estado: error.message.startsWith('PENDIENTE:') ? 'PENDIENTE' : 'ERROR', detalle: error.message };
  }
});
for (const r of resultados) console.log(`[${r.estado}] ${r.caso}`);
const resumen = { caso: e.definicion.nombre, red: e.contexto.red, registros: e.transacciones.length,
  bloques: e.cadena.length, organizaciones: e.contexto.organizaciones.length,
  comprobaciones: resultados.length, correctas: resultados.filter(r => r.estado === 'OK').length,
  pendientes: resultados.filter(r => r.estado === 'PENDIENTE').length,
  errores: resultados.filter(r => r.estado === 'ERROR').length, resultados };
guardar(grupo ? `resultados-${grupo}.json` : 'resultados.json', resumen);
console.log(`\nComprobaciones correctas: ${resumen.correctas}/${resumen.comprobaciones}`);
if (!grupo && resumen.correctas === resumen.comprobaciones) {
  guardar('cadena.json', e.cadena);
  guardar('referencias/registro_publico.json', e.contexto);
  guardar('referencias/checkpoint.json', e.checkpoint);
  guardar('inclusion.json', { transaccion: e.transacciones[0], prueba: e.prueba, raiz: e.cadena[0].cabecera.raizMerkle });
  guardar('respaldo_cifrado.json', e.respaldo);
  for (const org of e.contexto.organizaciones) guardar(`nodos/${org}.json`, e.cadena);
  console.log('Se generaron la cadena, cuatro copias, prueba de inclusión y respaldo cifrado en salidas/.');
  console.log('La contraseña temporal solo existió en memoria; la recuperación se comprobó durante esta ejecución.');
} else if (resumen.correctas !== resumen.comprobaciones) {
  console.log('Revise salidas/resultados.json. En el repositorio inicial se esperan tareas pendientes.');
  process.exitCode = 1;
} else {
  console.log('Grupo comprobado. Ejecute sin --grupo para generar todas las evidencias.');
}
