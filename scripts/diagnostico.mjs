/** Confirma el entorno sin ejecutar las funciones que el estudiante debe completar. */
import { readFileSync } from 'node:fs';
import { sha256, nuevaIdentidad, firmar, verificarFirma } from '../src/core.mjs';
const version = Number(process.versions.node.split('.')[0]);
if (version < 24) throw new Error('Este material se verifica con Node.js 24. Instale esa versión o una posterior compatible.');
const caso = JSON.parse(readFileSync(new URL('../datos/caso.json', import.meta.url), 'utf8'));
const identidad = nuevaIdentidad();
const mensaje = { diagnostico: 'semana1' };
const firma = firmar(mensaje, identidad.privada, 'DIAGNOSTICO');
if (!verificarFirma(mensaje, firma, identidad.publica, 'DIAGNOSTICO')) throw new Error('No se pudo verificar la firma de prueba.');
console.log(`Entorno correcto: Node.js ${process.versions.node}`);
console.log(`Caso: ${caso.nombre}; ${caso.eventos.length} eventos; ${caso.organizaciones.length} organizaciones.`);
console.log(`SHA-256 disponible: ${sha256('abc') === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'}`);
console.log('Las seis funciones de src/actividad.mjs constituyen el trabajo práctico.');
