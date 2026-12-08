import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { canonico, sha256, arbolMerkle, crearPrueba, verificarPrueba, nuevaIdentidad,
  firmar, verificarFirma, cifrarClave, restaurarClave, huella } from '../src/core.mjs';

test('B01 vector conocido SHA-256', () => assert.equal(sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'));
test('B02 el orden de campos no altera la representación canónica', () => assert.equal(canonico({ b: 2, a: 1 }), '{"a":1,"b":2}'));
test('B03 se rechazan valores no admitidos', () => assert.throws(() => canonico({ x: undefined })));
test('B04 Merkle admite una sola hoja', () => {
  const datos = [{ id: 'a' }]; assert.equal(verificarPrueba(datos[0], crearPrueba(datos, 0), arbolMerkle(datos).raiz), true);
});
test('B05 Merkle comprueba cada hoja de un árbol impar', () => {
  const datos = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  for (let i = 0; i < datos.length; i++) assert.equal(verificarPrueba(datos[i], crearPrueba(datos, i), arbolMerkle(datos).raiz), true);
});
test('B06 una prueba no acepta una posición fuera del árbol', () => {
  const datos = [{ id: 'a' }, { id: 'b' }]; const p = crearPrueba(datos, 0); p.indice = 2;
  assert.equal(verificarPrueba(datos[0], p, arbolMerkle(datos).raiz), false);
});
test('B07 firmas separadas por dominio', () => {
  const k = nuevaIdentidad(); const m = { a: 1 }; const f = firmar(m, k.privada, 'A');
  assert.equal(verificarFirma(m, f, k.publica, 'A'), true); assert.equal(verificarFirma(m, f, k.publica, 'B'), false);
});
test('B08 respaldo recupera la misma huella pública', () => {
  const k = nuevaIdentidad(); const pass = randomBytes(32).toString('base64url');
  assert.equal(huella(restaurarClave(cifrarClave(k.privada, pass), pass)), huella(k.publica));
});
test('B09 una contraseña incorrecta no recupera la clave', () => {
  const k = nuevaIdentidad(); const pass = randomBytes(32).toString('base64url'); const b = cifrarClave(k.privada, pass);
  assert.throws(() => restaurarClave(b, pass + '-incorrecta'));
});
test('B10 el formato del respaldo limita los parámetros de derivación', () => {
  const k = nuevaIdentidad(); const pass = randomBytes(32).toString('base64url'); const b = cifrarClave(k.privada, pass); b.N = 2 ** 30;
  assert.throws(() => restaurarClave(b, pass));
});
