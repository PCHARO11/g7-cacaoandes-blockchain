/** Fabrica identidades temporales y datos de prueba; no usa claves predeterminadas. */
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { nuevaIdentidad, firmar, proponerBloque, emitirVoto, cifrarClave, huella, crearPrueba } from './core.mjs';

export function crearEntorno() {
  const definicion = JSON.parse(readFileSync(new URL('../datos/caso.json', import.meta.url), 'utf8'));
  const identidades = {};
  const actores = {};
  const validadores = {};
  // Cada organización usa claves distintas para registrar eventos y votar bloques.
  for (const organizacion of definicion.organizaciones) {
    const actor = nuevaIdentidad();
    const validador = nuevaIdentidad();
    identidades[organizacion] = { actor, validador };
    actores[organizacion] = { publica: actor.publica, huella: huella(actor.publica) };
    validadores[`v_${organizacion}`] = { organizacion, publica: validador.publica };
  }
  const contexto = { red: definicion.red, organizaciones: definicion.organizaciones, actores, validadores };
  const transacciones = definicion.eventos.map(evento => ({ evento,
    firma: firmar(evento, identidades[evento.emisor].actor.privada, `EVENTO:${definicion.red}`) }));
  const cadena = [];
  for (let i = 0; i < transacciones.length; i += 2) {
    const bloque = proponerBloque(transacciones.slice(i, i + 2), cadena.at(-1), definicion.red);
    bloque.votos = definicion.organizaciones.map(org => emitirVoto(`v_${org}`, identidades[org].validador.privada, bloque.hash, definicion.red));
    cadena.push(bloque);
  }
  const checkpoint = { red: definicion.red, bloques: cadena.length, ultimoHash: cadena.at(-1).hash };
  const org = definicion.organizaciones[0];
  const contrasena = randomBytes(32).toString('base64url');
  const respaldo = cifrarClave(identidades[org].actor.privada, contrasena);
  const desafio = { finalidad: 'verificar restauracion', red: definicion.red, nonce: randomBytes(16).toString('hex') };
  const prueba = crearPrueba(cadena[0].transacciones, 0);
  return { definicion, identidades, contexto, transacciones, cadena, checkpoint, contrasena, respaldo, desafio,
    huellaEsperada: actores[org].huella, prueba };
}
