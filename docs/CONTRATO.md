# Contrato del laboratorio de la semana 1

Autor: Iván Reyes. Lenguaje: JavaScript con módulos `.mjs`. Entorno verificado: Node.js 24.22.1.

## Datos y organizaciones

Cada evento tiene exactamente seis campos: `id`, `lote`, `tipo`, `emisor`, `cantidad` y `fecha`.
`id`, `lote` y `emisor` son cadenas no vacías. `emisor` pertenece a las organizaciones de `datos/caso.json`.
`tipo` pertenece a `REGISTRO`, `DESPACHO`, `RECEPCION`. `cantidad` es un entero seguro positivo.
`fecha` tiene formato UTC `AAAA-MM-DDTHH:mm:ss.sssZ` y representa una fecha existente.
Una transacción es `{ evento, firma }`. No agregue claves, contraseñas ni datos personales.

## Funciones que debe completar el estudiante

| Función | Retorno y criterio |
|---|---|
| `validarEvento(evento, organizaciones)` | Booleano. Revisa exactamente los campos descritos, sus tipos y sus restricciones. |
| `verificarAutoria(tx, actores, red)` | Booleano. Obtiene la clave esperada de `actores[tx.evento.emisor]` y verifica `tx.evento` con dominio `EVENTO:${red}`. Un emisor desconocido se rechaza. |
| `evaluarQuorum(votos, validadores, hashBloque, red)` | Objeto `{ aceptado, votosValidos, organizaciones, errores }`. Apoya la comprobación en `examinarVotos`. Acepta al menos tres votos válidos de tres organizaciones diferentes, sin errores. |
| `verificarInclusion(tx, prueba, raiz)` | Booleano. Comprueba la hoja completa de la transacción, su posición y los hermanos frente a la raíz recibida. |
| `validarCadena(cadena, contexto, checkpoint = null)` | Objeto `{ ok, errores }`. Invoca `inspeccionarCadena` con las reglas `validarEvento`, `verificarAutoria`, `evaluarQuorum` y con el checkpoint recibido. |
| `recuperarCapacidad(respaldo, contrasena, huellaEsperada, desafio)` | Booleano. Descifra el respaldo, compara la huella pública con la autorizada y firma/verifica el desafío en dominio `RECUPERACION:AULA-S1`. Cualquier error produce `false`. |

## Herramientas disponibles en core.mjs

- `canonico(objeto)`: serialización determinista de valores JSON admitidos.
- `sha256(textoOBufer)`: resumen hexadecimal de 64 caracteres.
- `arbolMerkle(elementos)`: devuelve `{ raiz, niveles }`; duplica la última hoja de niveles impares.
- `crearPrueba(elementos, indice)` y `verificarPrueba(elemento, prueba, raiz)`: construcción y comprobación de inclusión.
- `nuevaIdentidad()`: devuelve `{ privada, publica }`, utilizando Ed25519.
- `firmar(objeto, privada, dominio)` y `verificarFirma(objeto, firma, publica, dominio)`.
- `huella(publicaOPrivada)`: SHA-256 de la clave pública codificada como SPKI DER.
- `cifrarClave(privada, contrasena)` y `restaurarClave(respaldo, contrasena)`: keystore didáctico con scrypt y AES-256-GCM.
- `examinarVotos(votos, registro, hashBloque, red)`: devuelve `{ votosValidos, organizaciones, errores }`. Comprueba firma, bloque, red, identidad y duplicación.
- `inspeccionarCadena(cadena, contexto, reglas, checkpoint)`: comprueba estructura, enlaces, raíces, hashes, autorías, duplicación de eventos, quórum y referencia final.

`contexto` contiene `red`, `organizaciones`, `actores` y `validadores`. El registro autorizado y el checkpoint son entradas de confianza del ejercicio; no deben sustituirse por valores recibidos de un supuesto atacante.

## Reglas de interpretación

Se rechaza una propuesta si incluye cualquier voto inválido, aunque también tenga tres votos correctos. Es una política explícita de esta práctica, no una regla universal de consenso. Se distingue entre número de claves y número de organizaciones; la independencia real de estas se determina mediante gobierno y verificación externa.

Una cadena prefijo puede ser internamente válida. La prueba C05 lo acepta deliberadamente: para identificar el truncamiento se necesita la referencia confiable que usa C04. Un checkpoint que el adversario también pueda reemplazar pierde esa utilidad.

La firma identifica la clave utilizada y la vincula con un mensaje. No prueba por sí sola una entrega física ni la identidad civil. El árbol de Merkle prueba inclusión respecto de una raíz, cuya procedencia debe establecerse.

## Alcance del simulador

Los cuatro nodos son archivos que representan copias del ledger; se ejecutan secuencialmente en un solo proceso. No hay comunicación entre máquinas, elección de líder, protocolo Raft/PBFT ni garantías de consenso distribuido. La regla de aprobación permite estudiar quórum e independencia, sin atribuir tolerancia bizantina o finalidad de una red de producción.

Ed25519 y las huellas públicas se utilizan para enseñar firma, identidad y custodia. Este keystore no es una wallet Ethereum ni sigue su formato. No utiliza ethers.js ni produce direcciones de esa red. La práctica conserva los conceptos de la semana sin necesitar una blockchain desplegada.

La contraseña del respaldo se genera aleatoriamente y permanece en memoria durante una ejecución. La restauración se comprueba dentro de esa ejecución. El archivo cifrado guardado no se ofrece como respaldo recuperable entre sesiones; una operación real requiere custodia separada y duradera del secreto.

## Referencias técnicas

- Node.js contributors. (2026). Crypto. https://nodejs.org/docs/latest-v24.x/api/crypto.html
- Node.js contributors. (2026). Test runner. https://nodejs.org/docs/latest-v24.x/api/test.html
