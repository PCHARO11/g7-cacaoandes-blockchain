/** Casos de aceptación derivados de requisitos. Cada resultado esperado es explícito. */
import { emitirVoto, firmar, hashCabecera, arbolMerkle } from './core.mjs';

export function casosDeActividad(a, e) {
  const { contexto: c, cadena, transacciones: txs, checkpoint, prueba } = e;
  const bloque = cadena[0];
  const copia = valor => structuredClone(valor);
  const emitir = (hash, org) => emitirVoto(`v_${org}`, e.identidades[org].validador.privada, hash, c.red);
  const organizaciones = c.organizaciones;
  const lista = [];
  const caso = (nombre, esperado, ejecutar) => lista.push({ nombre, esperado, ejecutar });
  caso('E01 evento completo y permitido', true, () => a.validarEvento(txs[0].evento, organizaciones));
  caso('E02 cantidad negativa', false, () => a.validarEvento({ ...txs[0].evento, cantidad: -1 }, organizaciones));
  caso('E03 emisor no admitido', false, () => a.validarEvento({ ...txs[0].evento, emisor: 'externo' }, organizaciones));
  caso('E04 fecha imposible', false, () => a.validarEvento({ ...txs[0].evento, fecha: '2026-02-30T10:00:00.000Z' }, organizaciones));
  caso('E05 campo inesperado', false, () => a.validarEvento({ ...txs[0].evento, secreto: 'no-admitido' }, organizaciones));
  caso('F01 firma del emisor autorizado', true, () => a.verificarAutoria(txs[0], c.actores, c.red));
  caso('F02 contenido modificado conserva firma antigua', false, () => {
    const tx = copia(txs[0]); tx.evento.cantidad += 1; return a.verificarAutoria(tx, c.actores, c.red);
  });
  caso('F03 firma válida de una identidad diferente', false, () => {
    const tx = copia(txs[0]);
    tx.firma = firmar(tx.evento, e.identidades[organizaciones[1]].actor.privada, `EVENTO:${c.red}`);
    return a.verificarAutoria(tx, c.actores, c.red);
  });
  caso('F04 firma reutilizada en otra red', false, () => a.verificarAutoria(txs[0], c.actores, 'otra-red'));
  caso('Q01 cuatro validadores independientes', true, () => a.evaluarQuorum(bloque.votos, c.validadores, bloque.hash, c.red).aceptado);
  caso('Q02 un validador ausente quedan tres', true, () => a.evaluarQuorum(bloque.votos.slice(0, 3), c.validadores, bloque.hash, c.red).aceptado);
  caso('Q03 dos validadores ausentes', false, () => a.evaluarQuorum(bloque.votos.slice(0, 2), c.validadores, bloque.hash, c.red).aceptado);
  caso('Q04 un voto repetido no aumenta el poder', false, () => a.evaluarQuorum([bloque.votos[0], bloque.votos[0], bloque.votos[1]], c.validadores, bloque.hash, c.red).aceptado);
  caso('Q05 tres firmas bajo una sola organización', false, () => {
    const registro = copia(c.validadores);
    for (const v of Object.values(registro)) v.organizacion = 'operador_unico';
    return a.evaluarQuorum(bloque.votos.slice(0, 3), registro, bloque.hash, c.red).aceptado;
  });
  caso('Q06 voto de identidad desconocida', false, () => a.evaluarQuorum([
    ...bloque.votos.slice(0, 3), { ...bloque.votos[3], validador: 'desconocido' },
  ], c.validadores, bloque.hash, c.red).aceptado);
  caso('Q07 firmas válidas para otro bloque', false, () => a.evaluarQuorum(
    organizaciones.slice(0, 3).map(org => emitir('a'.repeat(64), org)), c.validadores, bloque.hash, c.red).aceptado);
  caso('M01 inclusión contra raíz de referencia', true, () => a.verificarInclusion(txs[0], prueba, bloque.cabecera.raizMerkle));
  caso('M02 transacción modificada', false, () => {
    const tx = copia(txs[0]); tx.evento.lote += '-CAMBIO'; return a.verificarInclusion(tx, prueba, bloque.cabecera.raizMerkle);
  });
  caso('M03 hermano alterado en la prueba', false, () => {
    const p = copia(prueba); p.hermanos[0].hash = 'f'.repeat(64); return a.verificarInclusion(txs[0], p, bloque.cabecera.raizMerkle);
  });
  caso('C01 historial íntegro y certificado', true, () => a.validarCadena(cadena, c, checkpoint).ok);
  caso('C02 alteración de un registro', false, () => {
    const alterada = copia(cadena); alterada[0].transacciones[0].evento.cantidad += 10; return a.validarCadena(alterada, c, checkpoint).ok;
  });
  caso('C03 recálculo de hashes no renueva firmas', false, () => {
    const alterada = copia(cadena);
    alterada[0].transacciones[0].evento.cantidad += 10;
    for (const [i, b] of alterada.entries()) {
      b.cabecera.anterior = i ? alterada[i - 1].hash : '0'.repeat(64);
      b.cabecera.raizMerkle = arbolMerkle(b.transacciones).raiz;
      b.hash = hashCabecera(b.cabecera);
    }
    return a.validarCadena(alterada, c).ok;
  });
  caso('C04 truncamiento frente a checkpoint confiable', false, () => a.validarCadena(cadena.slice(0, -1), c, checkpoint).ok);
  caso('C05 un prefijo válido requiere referencia para detectar truncamiento', true, () => a.validarCadena(cadena.slice(0, -1), c).ok);
  caso('C06 evento repetido aunque se vuelva a firmar el bloque', false, () => {
    const repetida = copia(cadena);
    repetida[1].transacciones[0] = copia(repetida[0].transacciones[0]);
    for (const [i, b] of repetida.entries()) {
      b.cabecera.anterior = i ? repetida[i - 1].hash : '0'.repeat(64);
      b.cabecera.raizMerkle = arbolMerkle(b.transacciones).raiz;
      b.hash = hashCabecera(b.cabecera);
      b.votos = organizaciones.map(org => emitir(b.hash, org));
    }
    return a.validarCadena(repetida, c).ok;
  });
  caso('R01 respaldo y contraseña correctos', true, () => a.recuperarCapacidad(e.respaldo, e.contrasena, e.huellaEsperada, e.desafio));
  caso('R02 contraseña incorrecta', false, () => a.recuperarCapacidad(e.respaldo, e.contrasena + '-incorrecta', e.huellaEsperada, e.desafio));
  caso('R03 identidad recuperada diferente a la autorizada', false, () => a.recuperarCapacidad(e.respaldo, e.contrasena, '0'.repeat(64), e.desafio));
  caso('R04 respaldo cifrado manipulado', false, () => {
    const roto = copia(e.respaldo); roto.etiqueta = '0'.repeat(32); return a.recuperarCapacidad(roto, e.contrasena, e.huellaEsperada, e.desafio);
  });
  return lista;
}
