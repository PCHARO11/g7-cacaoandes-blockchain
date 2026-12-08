/** Consulta de un lote contra el historial que pasó la validación. */
import { readFileSync } from 'node:fs';
import { validarCadena } from '../src/actividad.mjs';
const leer = ruta => JSON.parse(readFileSync(new URL(`../salidas/${ruta}`, import.meta.url), 'utf8'));
try {
  const cadena = leer('cadena.json');
  const contexto = leer('referencias/registro_publico.json');
  const checkpoint = leer('referencias/checkpoint.json');
  const validacion = validarCadena(cadena, contexto, checkpoint);
  if (!validacion.ok) throw new Error('El historial no supera la validación.');
  const eventos = cadena.flatMap(b => b.transacciones.map(tx => tx.evento));
  const lote = process.argv[2] ?? eventos[0].lote;
  const seleccion = eventos.filter(e => e.lote === lote);
  if (!seleccion.length) throw new Error('No existe ese lote.');
  console.log(`Historial de ${lote} en orden de registro`);
  for (const e of seleccion) console.log(`${e.id} | ${e.fecha} | ${e.tipo} | ${e.emisor} | cantidad ${e.cantidad}`);
  console.log('La firma atribuye el registro; la veracidad de la entrega física requiere controles externos.');
} catch (error) {
  console.error(`Consulta no realizada: ${error.message}. Ejecute primero scripts/ejecutar.mjs y compruebe salidas/.`);
  process.exitCode = 1;
}
