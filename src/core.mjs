/** Herramientas didácticas de la semana 1. Solo módulos incorporados en Node.js. */
import {
  createHash, generateKeyPairSync, createPublicKey, createPrivateKey,
  sign, verify, randomBytes, scryptSync, createCipheriv, createDecipheriv,
} from 'node:crypto';

// Este formato canónico pertenece al laboratorio; no sustituye un estándar de red.
export function canonico(valor) {
  if (valor === null) return 'null';
  if (typeof valor === 'string' || typeof valor === 'boolean') return JSON.stringify(valor);
  if (typeof valor === 'number' && Number.isFinite(valor)) return JSON.stringify(valor);
  if (Array.isArray(valor)) return `[${valor.map(canonico).join(',')}]`;
  if (typeof valor === 'object' && Object.getPrototypeOf(valor) === Object.prototype) {
    return `{${Object.keys(valor).sort().map(k => `${JSON.stringify(k)}:${canonico(valor[k])}`).join(',')}}`;
  }
  throw new Error('El formato canónico admite únicamente valores JSON finitos.');
}

export const sha256 = texto => createHash('sha256').update(texto).digest('hex');
export const hashHoja = objeto => sha256(`HOJA|${canonico(objeto)}`);
const hashPar = (izquierda, derecha) => sha256(`NODO|${izquierda}|${derecha}`);
const esHash = valor => typeof valor === 'string' && /^[a-f0-9]{64}$/.test(valor);

/** Se duplica la última hoja cuando un nivel tiene cantidad impar de elementos. */
export function arbolMerkle(elementos) {
  if (!Array.isArray(elementos) || elementos.length === 0) throw new Error('Se requiere al menos una hoja.');
  const niveles = [elementos.map(hashHoja)];
  while (niveles.at(-1).length > 1) {
    const anterior = niveles.at(-1);
    const siguiente = [];
    for (let i = 0; i < anterior.length; i += 2) siguiente.push(hashPar(anterior[i], anterior[i + 1] ?? anterior[i]));
    niveles.push(siguiente);
  }
  return { raiz: niveles.at(-1)[0], niveles };
}

export function crearPrueba(elementos, indice) {
  if (!Number.isInteger(indice) || indice < 0 || indice >= elementos.length) throw new Error('Índice de hoja inválido.');
  const { niveles } = arbolMerkle(elementos);
  const hermanos = [];
  let posicion = indice;
  for (const nivel of niveles.slice(0, -1)) {
    const pareja = posicion % 2 === 0 ? posicion + 1 : posicion - 1;
    hermanos.push({ lado: posicion % 2 === 0 ? 'derecha' : 'izquierda', hash: nivel[pareja] ?? nivel[posicion] });
    posicion = Math.floor(posicion / 2);
  }
  return { indice, total: elementos.length, hermanos };
}

export function verificarPrueba(elemento, prueba, raiz) {
  try {
    if (!esHash(raiz) || !Number.isInteger(prueba.indice) || !Number.isInteger(prueba.total)
      || prueba.total < 1 || prueba.indice < 0 || prueba.indice >= prueba.total || !Array.isArray(prueba.hermanos)) return false;
    let actual = hashHoja(elemento);
    let indice = prueba.indice;
    let total = prueba.total;
    let paso = 0;
    while (total > 1) {
      const hermano = prueba.hermanos[paso++];
      const lado = indice % 2 === 0 ? 'derecha' : 'izquierda';
      if (!hermano || hermano.lado !== lado || !esHash(hermano.hash)) return false;
      // Una hoja sin pareja debe duplicarse, no combinarse con un valor arbitrario.
      if (indice === total - 1 && total % 2 === 1 && hermano.hash !== actual) return false;
      actual = lado === 'derecha' ? hashPar(actual, hermano.hash) : hashPar(hermano.hash, actual);
      indice = Math.floor(indice / 2);
      total = Math.ceil(total / 2);
    }
    return paso === prueba.hermanos.length && actual === raiz;
  } catch { return false; }
}

export function nuevaIdentidad() {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  return { privada: privateKey, publica: publicKey.export({ format: 'pem', type: 'spki' }).toString() };
}

// Huella completa SHA-256 de la clave pública. No es una dirección de Ethereum.
export function huella(publicaOPrivada) {
  const publica = createPublicKey(publicaOPrivada);
  return sha256(publica.export({ format: 'der', type: 'spki' }));
}

// El dominio separa eventos, votos y recuperación, e incluye la red del ejercicio.
export function firmar(objeto, privada, dominio) {
  return sign(null, Buffer.from(`${dominio}|${canonico(objeto)}`), privada).toString('base64');
}

export function verificarFirma(objeto, firma, publica, dominio) {
  try {
    if (typeof firma !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(firma)) return false;
    const bytes = Buffer.from(firma, 'base64');
    if (bytes.length !== 64) return false;
    return verify(null, Buffer.from(`${dominio}|${canonico(objeto)}`), publica, bytes);
  } catch { return false; }
}

const AAD = Buffer.from('AULA-S1-KEYSTORE-V1');
const PARAMETROS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

/** Cifrado autenticado del PKCS8. Contraseña y clave privada nunca se imprimen. */
export function cifrarClave(privada, contrasena) {
  if (typeof contrasena !== 'string' || contrasena.length < 16) throw new Error('Use al menos 16 caracteres para esta demostración.');
  const sal = randomBytes(16);
  const iv = randomBytes(12);
  const clave = scryptSync(contrasena, sal, 32, PARAMETROS);
  const material = privada.export({ type: 'pkcs8', format: 'der' });
  try {
    const cifrador = createCipheriv('aes-256-gcm', clave, iv);
    cifrador.setAAD(AAD);
    const contenido = Buffer.concat([cifrador.update(material), cifrador.final()]);
    return { version: 1, algoritmo: 'aes-256-gcm', kdf: 'scrypt', N: 16384, r: 8, p: 1,
      sal: sal.toString('hex'), iv: iv.toString('hex'), etiqueta: cifrador.getAuthTag().toString('hex'),
      contenido: contenido.toString('hex') };
  } finally { clave.fill(0); material.fill(0); }
}

export function restaurarClave(respaldo, contrasena) {
  if (respaldo.version !== 1 || respaldo.algoritmo !== 'aes-256-gcm' || respaldo.kdf !== 'scrypt'
    || respaldo.N !== 16384 || respaldo.r !== 8 || respaldo.p !== 1) throw new Error('Formato de respaldo no admitido.');
  for (const [campo, longitud] of [['sal', 32], ['iv', 24], ['etiqueta', 32]]) {
    if (typeof respaldo[campo] !== 'string' || !new RegExp(`^[a-f0-9]{${longitud}}$`).test(respaldo[campo])) throw new Error('Parámetros de respaldo inválidos.');
  }
  if (typeof respaldo.contenido !== 'string' || !/^(?:[a-f0-9]{2})+$/.test(respaldo.contenido) || respaldo.contenido.length > 4096) throw new Error('Contenido de respaldo inválido.');
  const clave = scryptSync(contrasena, Buffer.from(respaldo.sal, 'hex'), 32, PARAMETROS);
  let material;
  try {
    const descifrador = createDecipheriv('aes-256-gcm', clave, Buffer.from(respaldo.iv, 'hex'));
    descifrador.setAAD(AAD);
    descifrador.setAuthTag(Buffer.from(respaldo.etiqueta, 'hex'));
    material = Buffer.concat([descifrador.update(Buffer.from(respaldo.contenido, 'hex')), descifrador.final()]);
    const privada = createPrivateKey({ key: material, format: 'der', type: 'pkcs8' });
    if (privada.asymmetricKeyType !== 'ed25519') throw new Error('Tipo de clave inesperado.');
    return privada;
  } finally { clave.fill(0); material?.fill(0); }
}

export const hashCabecera = cabecera => sha256(`BLOQUE|${canonico(cabecera)}`);

export function proponerBloque(transacciones, previo, red) {
  if (!transacciones.length) throw new Error('No se admiten bloques vacíos.');
  const cabecera = { version: 1, red, indice: previo ? previo.cabecera.indice + 1 : 0,
    anterior: previo?.hash ?? '0'.repeat(64), raizMerkle: arbolMerkle(transacciones).raiz };
  return { cabecera, hash: hashCabecera(cabecera), transacciones: structuredClone(transacciones), votos: [] };
}

export function emitirVoto(id, privada, hashBloque, red) {
  return { validador: id, hashBloque, firma: firmar({ hashBloque }, privada, `VOTO:${red}`) };
}

/** Verifica identidades, firmas y duplicaciones antes de contar organizaciones. */
export function examinarVotos(votos, registro, hashBloque, red) {
  const vistos = new Set();
  const organizaciones = new Set();
  const errores = [];
  let validos = 0;
  if (!Array.isArray(votos)) return { votosValidos: 0, organizaciones: 0, errores: ['Votos inválidos.'] };
  for (const voto of votos) {
    const identidad = voto && Object.hasOwn(registro, voto.validador) ? registro[voto.validador] : null;
    if (!identidad) { errores.push('Validador desconocido.'); continue; }
    if (vistos.has(voto.validador)) { errores.push('Validador duplicado.'); continue; }
    vistos.add(voto.validador);
    if (voto.hashBloque !== hashBloque || !verificarFirma({ hashBloque }, voto.firma, identidad.publica, `VOTO:${red}`)) {
      errores.push('Voto con contenido o firma inválidos.'); continue;
    }
    if (typeof identidad.organizacion !== 'string' || !identidad.organizacion) { errores.push('Organización no definida.'); continue; }
    validos++;
    organizaciones.add(identidad.organizacion);
  }
  return { votosValidos: validos, organizaciones: organizaciones.size, errores };
}

/** Inspección del ledger. La política y las claves confiables se reciben por separado. */
export function inspeccionarCadena(cadena, contexto, reglas, checkpoint = null) {
  const errores = [];
  if (!Array.isArray(cadena) || cadena.length === 0) return { ok: false, errores: ['Cadena vacía o inválida.'] };
  let anterior = '0'.repeat(64);
  const ids = new Set();
  for (const [indice, bloque] of cadena.entries()) {
    try {
      const c = bloque.cabecera;
      if (c.version !== 1 || c.red !== contexto.red || c.indice !== indice || c.anterior !== anterior) errores.push(`Enlace o cabecera inválidos en bloque ${indice}.`);
      if (!Array.isArray(bloque.transacciones) || !bloque.transacciones.length) throw new Error('Bloque sin transacciones.');
      if (c.raizMerkle !== arbolMerkle(bloque.transacciones).raiz || bloque.hash !== hashCabecera(c)) errores.push(`Hash o raíz inválidos en bloque ${indice}.`);
      for (const tx of bloque.transacciones) {
        if (!reglas.validarEvento(tx.evento, contexto.organizaciones)) errores.push(`Evento inválido en bloque ${indice}.`);
        if (!reglas.verificarAutoria(tx, contexto.actores, contexto.red)) errores.push(`Autoría inválida en bloque ${indice}.`);
        if (ids.has(tx.evento.id)) errores.push(`Evento repetido ${tx.evento.id}.`);
        ids.add(tx.evento.id);
      }
      if (!reglas.evaluarQuorum(bloque.votos, contexto.validadores, bloque.hash, contexto.red).aceptado) errores.push(`Quórum inválido en bloque ${indice}.`);
      anterior = bloque.hash;
    } catch { errores.push(`Estructura no verificable en bloque ${indice}.`); }
  }
  if (checkpoint && (checkpoint.red !== contexto.red || checkpoint.bloques !== cadena.length || checkpoint.ultimoHash !== cadena.at(-1).hash)) errores.push('La cadena difiere de la referencia confiable.');
  return { ok: errores.length === 0, errores };
}
