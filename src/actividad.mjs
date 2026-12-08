/** Complete únicamente estas seis funciones apoyándose en el laboratorio guiado.
 * Se conservan los parámetros y los tipos de retorno indicados en docs/CONTRATO.md.
 * Las herramientas criptográficas están implementadas en core.mjs.
 *
 * Decisiones generales de implementación (ver docs/INFORME.md, sección "Aplicación técnica"):
 *  - Fallo seguro: toda entrada malformada o excepción produce rechazo (false / ok:false),
 *    nunca una aceptación por defecto.
 *  - Ninguna función confía en claves, raíces o checkpoints aportados por el mensaje examinado:
 *    se usan exclusivamente los parámetros de confianza (actores, validadores, raiz, checkpoint).
 *  - No se agregan campos a los datos ni se imprimen claves privadas o contraseñas.
 */
import {
  verificarFirma, examinarVotos, verificarPrueba, inspeccionarCadena,
  restaurarClave, huella, firmar,
} from './core.mjs';
import { createPublicKey } from 'node:crypto';

// ---------------------------------------------------------------------------
// Constantes de política (contrato de datos y política del comité)
// ---------------------------------------------------------------------------
const CAMPOS_EVENTO = Object.freeze(['cantidad', 'emisor', 'fecha', 'id', 'lote', 'tipo']);
const TIPOS_EVENTO = Object.freeze(['REGISTRO', 'DESPACHO', 'RECEPCION']);
const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const MIN_VOTOS_VALIDOS = 3;        // política del comité: tres votos válidos...
const MIN_ORGANIZACIONES = 3;       // ...procedentes de tres organizaciones diferentes
const DOMINIO_RECUPERACION = 'RECUPERACION:AULA-S1';
const FORMATO_HUELLA = /^[a-f0-9]{64}$/;

const esObjetoPlano = v => v !== null && typeof v === 'object' && !Array.isArray(v)
  && Object.getPrototypeOf(v) === Object.prototype;
const esTextoNoVacio = v => typeof v === 'string' && v.trim().length > 0;

// Devuelva boolean. Compruebe campos, tipos, fecha, cantidad y emisor.
export function validarEvento(evento, organizaciones) {
  try {
    // 1. Estructura: objeto JSON plano con EXACTAMENTE los seis campos del contrato.
    if (!esObjetoPlano(evento) || !Array.isArray(organizaciones)) return false;
    const campos = Object.keys(evento).sort();
    if (campos.length !== CAMPOS_EVENTO.length || campos.some((c, i) => c !== CAMPOS_EVENTO[i])) return false;

    // 2. Identificadores: cadenas no vacías.
    const { id, lote, tipo, emisor, cantidad, fecha } = evento;
    if (!esTextoNoVacio(id) || !esTextoNoVacio(lote) || !esTextoNoVacio(emisor)) return false;

    // 3. Emisor admitido por el consorcio (lista cerrada recibida como entrada de confianza).
    if (!organizaciones.includes(emisor)) return false;

    // 4. Tipo perteneciente al catálogo.
    if (!TIPOS_EVENTO.includes(tipo)) return false;

    // 5. Cantidad: entero seguro y positivo (rechaza negativos, cero, decimales, NaN, cadenas).
    if (!Number.isSafeInteger(cantidad) || cantidad <= 0) return false;

    // 6. Fecha: formato UTC exacto y fecha calendario existente.
    //    Date.parse normaliza "2026-02-30" a "2026-03-02"; el viaje de ida y vuelta lo detecta.
    if (typeof fecha !== 'string' || !FORMATO_FECHA.test(fecha)) return false;
    const instante = new Date(fecha);
    if (Number.isNaN(instante.getTime()) || instante.toISOString() !== fecha) return false;

    return true;
  } catch {
    return false;
  }
}

// Devuelva boolean. Verifique contra la clave autorizada y el dominio EVENTO:red.
export function verificarAutoria(tx, actores, red) {
  try {
    if (!esObjetoPlano(tx) || !esObjetoPlano(tx.evento) || typeof tx.firma !== 'string') return false;
    if (!esObjetoPlano(actores) || !esTextoNoVacio(red)) return false;

    // La clave se obtiene del REGISTRO AUTORIZADO según el emisor declarado,
    // nunca de un campo del propio mensaje. Object.hasOwn evita resolver claves heredadas
    // (p. ej. emisor = "__proto__" o "constructor").
    const emisor = tx.evento.emisor;
    if (typeof emisor !== 'string' || !Object.hasOwn(actores, emisor)) return false;
    const actor = actores[emisor];
    if (!esObjetoPlano(actor) || typeof actor.publica !== 'string') return false;

    // Defensa en profundidad: si el registro publica una huella, debe corresponder a la clave.
    if (actor.huella !== undefined && huella(actor.publica) !== actor.huella) return false;

    // La firma cubre el evento canónico completo y el dominio EVENTO:<red> (evita reutilización
    // de la firma en otra red o en otro tipo de mensaje, p. ej. un voto).
    return verificarFirma(tx.evento, tx.firma, actor.publica, `EVENTO:${red}`);
  } catch {
    return false;
  }
}

// Devuelva objeto con aceptado, votosValidos, organizaciones y errores. Aplique la política 3 votos y 3 organizaciones.
export function evaluarQuorum(votos, validadores, hashBloque, red) {
  try {
    if (!esObjetoPlano(validadores)) {
      return { aceptado: false, votosValidos: 0, organizaciones: 0, errores: ['Registro de validadores inválido.'] };
    }
    // examinarVotos comprueba identidad registrada, duplicación, bloque, red y firma.
    const { votosValidos, organizaciones, errores } = examinarVotos(votos, validadores, hashBloque, red);
    // Política explícita del comité: umbral de votos Y de organizaciones Y ningún voto incorrecto.
    const aceptado = errores.length === 0
      && votosValidos >= MIN_VOTOS_VALIDOS
      && organizaciones >= MIN_ORGANIZACIONES;
    return { aceptado, votosValidos, organizaciones, errores: [...errores] };
  } catch {
    return { aceptado: false, votosValidos: 0, organizaciones: 0, errores: ['Votos no verificables.'] };
  }
}

// Devuelva boolean. Compruebe la transacción contra la raíz recibida.
export function verificarInclusion(tx, prueba, raiz) {
  try {
    // La hoja es la transacción completa { evento, firma }: alterar el evento o la firma
    // cambia el hash de hoja. La raíz NO se recalcula: llega como referencia de confianza.
    if (!esObjetoPlano(tx) || !esObjetoPlano(tx.evento) || typeof tx.firma !== 'string') return false;
    if (!esObjetoPlano(prueba)) return false;
    return verificarPrueba(tx, prueba, raiz) === true;
  } catch {
    return false;
  }
}

// Devuelva objeto con ok y errores. Reutilice inspeccionarCadena con sus tres reglas.
export function validarCadena(cadena, contexto, checkpoint = null) {
  try {
    if (!esObjetoPlano(contexto)) return { ok: false, errores: ['Contexto de confianza inválido.'] };
    const reglas = { validarEvento, verificarAutoria, evaluarQuorum };
    // El checkpoint recibido se transmite sin sustituirlo por valores derivados de la cadena examinada.
    return inspeccionarCadena(cadena, contexto, reglas, checkpoint);
  } catch {
    return { ok: false, errores: ['Cadena no verificable.'] };
  }
}

// Devuelva boolean. Restaure, compare identidad y pruebe una firma de desafío. Los errores deben devolver false.
export function recuperarCapacidad(respaldo, contrasena, huellaEsperada, desafio) {
  try {
    if (!esObjetoPlano(respaldo) || typeof contrasena !== 'string' || contrasena.length === 0) return false;
    if (typeof huellaEsperada !== 'string' || !FORMATO_HUELLA.test(huellaEsperada)) return false;
    if (desafio === undefined) return false;

    // 1. Descifrado autenticado (scrypt + AES-256-GCM). Contraseña incorrecta o respaldo
    //    manipulado provocan excepción por la etiqueta GCM -> false.
    const privada = restaurarClave(respaldo, contrasena);

    // 2. La clave restaurada debe ser la AUTORIZADA: se compara su huella pública con la referencia.
    if (huella(privada) !== huellaEsperada) return false;

    // 3. Capacidad de firma: se firma el desafío y se verifica con la clave pública derivada.
    const publica = createPublicKey(privada).export({ format: 'pem', type: 'spki' }).toString();
    const firma = firmar(desafio, privada, DOMINIO_RECUPERACION);
    return verificarFirma(desafio, firma, publica, DOMINIO_RECUPERACION) === true;
  } catch {
    return false;
  }
}
