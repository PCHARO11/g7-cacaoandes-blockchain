import test from 'node:test';
import assert from 'node:assert/strict';
import * as actividad from '../src/actividad.mjs';
import { crearEntorno } from '../src/entorno.mjs';
import { casosDeActividad } from '../src/casos_prueba.mjs';
const entorno = crearEntorno();
for (const caso of casosDeActividad(actividad, entorno)) {
  test(caso.nombre, () => assert.equal(caso.ejecutar(), caso.esperado));
}
