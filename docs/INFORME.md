# Informe técnico: trazabilidad, integridad, aprobaciones y custodia de registros en CacaoAndes

| Campo | Valor |
|---|---|
| Asignatura | Seguridad Blockchain y Smart Contracts. Semana 1: fundamentos blockchain, DLT y criptografía aplicada |
| Actividad | Taller Práctico 1. Caso CacaoAndes |
| Integrantes | Patricio Chavez, Ariel Cabezas, Alex Zambrano |
| Fecha | 5 de diciembre de 2026 |
| Versión de Node.js | v24.23.0 (versión mayor 24 exigida; el material del docente se verificó con 24.22.1) |
| Identificador de la entrega o commit | Material base del docente: commit `68b9bb7` de su repositorio; evidencias identificadas por la sesión indicada abajo; registro de cambios en `CHANGELOG.md` |
| Red del caso | `cacaoandes-aula-s1` |
| Sesión de evidencias | `e0fa9c260d7ead2d` (identificador derivado del registro público; ver `evidencias/MANIFIESTO.json`) |

## 1. Resumen ejecutivo

Implementamos las seis funciones de `src/actividad.mjs` conservando sus nombres, parámetros y tipos de retorno, sin modificar los datos, las herramientas ni las pruebas del docente. Con Node.js v24.23.0 obtuvimos **29/29 comprobaciones del caso** y **39/39 pruebas automáticas**. Como evidencia complementaria ejecutamos **51/51 casos adicionales** sobre los artefactos públicos de la misma sesión y un análisis de mutación con **11/12 mutantes detectados**: el restante (MU09) es equivalente, de modo que se detectaron **11/11 mutantes no equivalentes**.

Las evidencias demuestran, dentro del simulador, cuatro propiedades distintas: integridad del historial, inclusión de una transacción respecto de una raíz, autoría de cada evento frente a la clave autorizada del emisor y aprobación de cada bloque según la política 3/3/0. No demuestran la veracidad física de las entregas, la independencia real de las organizaciones, la confidencialidad ni un consenso distribuido entre equipos.

Recomendamos **continuar el piloto con ajustes**, sin pasar a un despliegue empresarial hasta cumplir las condiciones del apartado 12. Proponemos dos mejoras: reglas de conciliación por lote y checkpoints y registro de identidades firmados por quórum y anclados externamente.

## 2. Problema empresarial y modelo de registro

### 2.1 Descripción del problema

CacaoAndes coordina lotes de cacao entre productor, cooperativa, transportista y exportador. Hasta ahora cada participante conserva hojas de cálculo propias que intercambia por correo. La revisión de un envío encontró dos archivos con el mismo identificador de lote y cantidades diferentes, y no fue posible determinar si hubo una corrección autorizada, un error de transcripción o una modificación posterior. El consorcio necesita atribuir cada registro, detectar modificaciones y conservar capacidad de verificación entre organizaciones antes de elegir una plataforma. El piloto usa dos lotes (CAC-201 con 150 sacos y CAC-202 con 90 sacos), seis eventos y cuatro organizaciones; no incluye pagos ni datos personales.

### 2.2 Participantes y responsabilidades

**Tabla 1.** Participantes, responsabilidades y rol en el registro.

| Organización | Declara un hecho (firma eventos) | Verifica firmas | Aprueba bloques (vota) | Responsabilidad en el negocio |
|---|---|---|---|---|
| Productor | REGISTRO (CA-001, CA-004) | Sí, con el registro público | Sí (`v_productor`) | Declara la cantidad inicial del lote |
| Transportista | DESPACHO (CA-002, CA-005) | Sí | Sí (`v_transportista`) | Documenta el despacho |
| Exportador | RECEPCION (CA-003, CA-006) | Sí | Sí (`v_exportador`) | Confirma la recepción |
| Cooperativa | No emite eventos en el piloto | Sí | Sí (`v_cooperativa`) | Verifica y concilia discrepancias |
| Comité del consorcio | No | No | No | Administra altas, bajas y cambios del registro de identidades (fuera del software) |

Cada organización tiene dos identidades Ed25519 separadas: una de actor, que firma eventos en el dominio `EVENTO:<red>`, y una de validador, que firma votos en el dominio `VOTO:<red>`. Así, comprometer la clave de voto no permite fabricar eventos, y viceversa. El archivo `evidencias/referencias/registro_publico.json` contiene las cuatro claves públicas de actor con su huella y las cuatro de validador con su organización.

### 2.3 Arquitectura y fronteras de confianza

La Figura 1 separa tres zonas. Las organizaciones producen firmas; el simulador, que es un único proceso de Node.js, construye y valida el historial; y las entradas de confianza (registro público y checkpoint) llegan como parámetros que el adversario no debe controlar. Lo que queda fuera del software (inspección física, independencia de las organizaciones, custodia de referencias) no lo comprueba el programa.

![Figura 1. Arquitectura del simulador y fronteras de confianza](figuras/figura1_arquitectura.svg)

**Figura 1.** Arquitectura del simulador y fronteras de confianza.

### 2.4 Evento, transacción y bloque

**Tabla 2.** Diferencia entre evento comercial, transacción firmada y bloque.

| Nivel | Contenido | Qué aporta | Archivo |
|---|---|---|---|
| Evento comercial | `{id, lote, tipo, emisor, cantidad, fecha}` | Nada criptográfico: es la declaración de un hecho | `datos/caso.json` |
| Transacción firmada | `{evento, firma}`, firma Ed25519 sobre `EVENTO:<red>` y el evento canónico | Autoría: la clave autorizada del emisor firmó exactamente ese contenido para esa red | `evidencias/cadena.json` |
| Bloque | Cabecera `{version, red, indice, anterior, raizMerkle}`, `hash`, transacciones y votos | Orden y encadenamiento, inclusión mediante Merkle y aprobación mediante votos sobre el hash | `evidencias/cadena.json` |

La Figura 2 muestra los valores de la sesión `e0fa9c260d7ead2d`. Cada bloque guarda el hash del anterior y la raíz de Merkle de sus dos transacciones; el checkpoint conserva la longitud y el último hash.

![Figura 2. Bloques, encadenamiento y prueba de inclusión de la sesión](figuras/figura2_bloques.svg)

**Figura 2.** Bloques, encadenamiento y prueba de inclusión de la sesión.

**Tabla 3.** Cabeceras de la sesión (prefijos de 16 caracteres; valores completos en `evidencias/cadena.json`).

| Bloque | Eventos | Hash | Anterior | Raíz de Merkle | Votos válidos |
|---|---|---|---|---|---|
| 0 | CA-001, CA-002 | `94681782a831f875` | `0000000000000000` | `cfba2d776e0c018b` | 4 de 4 |
| 1 | CA-003, CA-004 | `81770769ce9db455` | `94681782a831f875` | `fbb51311fb3d1900` | 4 de 4 |
| 2 | CA-005, CA-006 | `b2a1a70d6c27ffbe` | `81770769ce9db455` | `4e432860b63d4aa5` | 4 de 4 |

El checkpoint confiable es `{red: cacaoandes-aula-s1, bloques: 3, ultimoHash: b2a1a70d6c27ffbe…}`. El bloque 1 agrupa la recepción de CAC-201 con el registro de CAC-202: el bloque es una unidad de orden y aprobación, no de negocio, y la trazabilidad por lote se reconstruye filtrando eventos.

### 2.5 Trazabilidad de CAC-201 y CAC-202

Ejecutamos `node scripts/trazabilidad.mjs` sobre la cadena que superó `validarCadena` con el registro público y el checkpoint (`evidencias/consola/12_trazabilidad_CAC-201.txt` y `13_trazabilidad_CAC-202.txt`).

**Tabla 4.** Recorrido reconstruido de ambos lotes en el orden del historial.

| Lote | Evento | Fecha (UTC) | Tipo | Emisor | Sacos |
|---|---|---|---|---|---|
| CAC-201 | CA-001 | 2026-10-12 09:00 | REGISTRO | productor | 150 |
| CAC-201 | CA-002 | 2026-10-12 10:00 | DESPACHO | transportista | 150 |
| CAC-201 | CA-003 | 2026-10-12 11:00 | RECEPCION | exportador | 150 |
| CAC-202 | CA-004 | 2026-10-13 09:00 | REGISTRO | productor | 90 |
| CAC-202 | CA-005 | 2026-10-13 10:00 | DESPACHO | transportista | 90 |
| CAC-202 | CA-006 | 2026-10-13 11:00 | RECEPCION | exportador | 90 |

Con archivos empresariales separados, cada parte conserva su propia versión y una captura no prueba quién escribió un valor, cuándo ni si existió una versión posterior; por eso el incidente de las dos cantidades no pudo resolverse. En el historial compartido cada valor queda atribuido a una clave registrada (una cantidad alterada invalida la firma: F02, C02), el orden queda fijado por el encadenamiento (reordenar bloques se rechaza: X-C03) y existe una versión aprobada que cualquiera puede contrastar con el registro público y el checkpoint. Una corrección legítima ya no sobrescribe el dato: se registraría como un nuevo evento firmado que referencia al anterior (mejora 1).

## 3. Decisión sobre la arquitectura

### 3.1 Justificación de una red privada y permisionada

El problema de CacaoAndes no es la falta de una base de datos, sino la falta de una autoridad aceptada por todos para decidir qué versión del historial es la acordada. La cooperativa es una de las partes que concilia discrepancias; concentrar el registro en ella traslada la disputa en lugar de resolverla. Una red privada y permisionada reparte la capacidad de aprobar entre organizaciones identificadas (tres de cuatro), atribuye cada declaración a quien la hace y permite que cada participante conserve una copia verificable. Frente a una red pública evita comisiones por transacción, la exposición de volúmenes y socios comerciales y la gestión de criptoactivos, que resultan desproporcionadas para cuatro participantes conocidos.

Esta alternativa no elimina la confianza: la desplaza al registro de identidades y a la independencia de los validadores. Si una sola persona controla tres identidades, la garantía desaparece (X-V02, X-V03).

### 3.2 Comparación con una red pública y una base de datos central

**Tabla 5.** Comparación de las tres propuestas recibidas por el comité.

| Criterio | Base de datos central (cooperativa) | Red pública | Red privada y permisionada (hipótesis del piloto) |
|---|---|---|---|
| Quién escribe | El administrador y quien él autorice | Cualquiera que pague la comisión | Solo organizaciones inscritas en el registro |
| Atribución | Cuentas y registros de acceso del administrador | Por clave; identidad seudónima | Por clave vinculada a una organización conocida |
| Detección de cambios | Depende de confiar en el administrador o en una auditoría externa | Alta: reescribir exige superar el mecanismo de consenso de la red | Alta si las copias y los checkpoints están en manos de organizaciones independientes |
| Confidencialidad | Controlada por el administrador | Baja: datos y metadatos visibles | No automática: todos los miembros ven los datos; requiere control de acceso, canales o colecciones privadas y cifrado, y persiste el riesgo interno |
| Gobernanza | Unilateral | Existe, pero es abierta y externa al consorcio (comunidades de desarrollo, propuestas de mejora, operadores) | Compartida: requiere comité y reglas de alta, baja y revocación |
| Costo y operación | Bajo | Comisiones variables y gestión de claves y fondos | Medio: nodos por organización, gestión de identidades y gobierno |
| Supuesto de confianza | La cooperativa actúa correctamente | El protocolo y la mayoría que lo sostiene | No se coluden tres organizaciones ni se sustituye el registro de identidades |

**Condición bajo la cual una base central bastaría.** Si el consorcio acepta formalmente a una autoridad (la cooperativa o un tercero neutral), con auditoría externa periódica, registros de solo anexado con sellado de tiempo independiente y firmas de cada participante sobre sus propios registros, una base central resuelve el problema con menor costo. También bastaría si el objetivo fuera solo detectar alteraciones posteriores y no impedir que una parte imponga su versión.

### 3.3 Permisos: restricciones del contrato y propuesta futura

**Tabla 6.** Permisos por acción. La última columna distingue lo que aplica el código actual de lo que proponemos para una implementación futura.

| Acción | Quién (propuesta) | ¿Lo aplica el contrato actual? |
|---|---|---|
| Consultar el historial | Las cuatro organizaciones y auditores autorizados por el comité | No: el simulador no controla la lectura |
| Registrar eventos | Cada emisor según su rol (productor: REGISTRO; transportista: DESPACHO; exportador: RECEPCION) | Parcialmente: exige un emisor admitido y su firma, pero no vincula el tipo de evento con el emisor |
| Validar bloques | Un validador por organización | Sí: tres votos válidos de tres organizaciones y ningún voto incorrecto |
| Administrar identidades | Comité del consorcio, con acta y aprobación de al menos tres organizaciones | No: el registro llega como entrada de confianza; el programa no investiga su origen |

## 4. Aplicación técnica: las seis funciones

Todas las funciones siguen tres principios: fallo seguro (una entrada malformada o una excepción producen rechazo), referencias de confianza recibidas como parámetros y nunca tomadas del mensaje examinado, y ninguna salida con claves privadas o contraseñas.

**Tabla 7.** Implementación de las seis funciones del contrato.

| Función | Implementación | Decisión técnica | Pruebas |
|---|---|---|---|
| `validarEvento` | Objeto plano con exactamente seis campos; `id`, `lote` y `emisor` como cadenas no vacías; emisor admitido; tipo del catálogo; `Number.isSafeInteger(cantidad)` y `cantidad > 0`; fecha con formato `AAAA-MM-DDTHH:mm:ss.sssZ` que coincide con `new Date(fecha).toISOString()` | `Date` normaliza `2026-02-30` a `2026-03-02`; la comparación de ida y vuelta detecta fechas inexistentes sin bibliotecas. Rechazar campos extra impide introducir datos personales o secretos | E01–E05, X-E01–X-E15 |
| `verificarAutoria` | Clave obtenida con `Object.hasOwn(actores, emisor)`; si el registro publica la huella, debe coincidir con la clave; `verificarFirma(evento, firma, publica, 'EVENTO:' + red)` | Nunca se acepta una clave incluida en la transacción (X-F04). `hasOwn` evita resolver `__proto__`. El dominio separa redes y tipos de mensaje | F01–F04, X-F01–X-F05 |
| `evaluarQuorum` | `examinarVotos` y `aceptado = errores.length === 0 && votosValidos >= 3 && organizaciones >= 3` | Aplicamos literalmente la política: un voto incorrecto invalida la propuesta aunque existan tres correctos | Q01–Q07, X-Q01–X-Q09 |
| `verificarInclusion` | Hoja = transacción completa `{evento, firma}`; `verificarPrueba(tx, prueba, raiz)` | No se recalcula ninguna raíz alternativa: la raíz es la entrada de confianza | M01–M03, X-M01–X-M06 |
| `validarCadena` | `inspeccionarCadena` con las reglas `validarEvento`, `verificarAutoria` y `evaluarQuorum` y el checkpoint recibido | El checkpoint se transmite sin sustituirlo; sin él, un prefijo válido se acepta (C05, comportamiento esperado) | C01–C06, X-C01–X-C08 |
| `recuperarCapacidad` | `restaurarClave` (scrypt y AES-256-GCM), comparación de `huella(privada)` con la huella esperada, firma del desafío en `RECUPERACION:AULA-S1` y verificación con la clave pública derivada | Descifrar no basta: la clave debe ser la autorizada y debe poder firmar | R01–R04 |

Relación con los archivos: los eventos están en `datos/caso.json`; las transacciones, raíces, hashes y votos en `evidencias/cadena.json`; las claves públicas y huellas autorizadas en `evidencias/referencias/registro_publico.json`; la longitud y el último hash de referencia en `evidencias/referencias/checkpoint.json`; la prueba de inclusión de CA-001 (índice 0 de 2, un hermano a la derecha, `f38d0d5f17d0b4d7…`, frente a la raíz `cfba2d776e0c018b…` del bloque 0) en `evidencias/inclusion.json`; y el keystore cifrado en `evidencias/respaldo_cifrado.json`.

### 4.1 Relación con los saberes de la semana

Las seis funciones aplican de forma integrada los cuatro saberes trabajados en la semana:

- **Fundamentos blockchain (evento, transacción, bloque y encadenamiento):** `validarEvento` y `validarCadena`; apartados 2.4 y 6.5; comprobaciones E01–E05 y C01–C06.
- **Criptografía aplicada (firmas Ed25519 con separación de dominios y árboles de Merkle):** `verificarAutoria` y `verificarInclusion`; apartados 4 y 7; comprobaciones F01–F04 y M01–M03.
- **Redes DLT y consenso (red privada y permisionada, política de aprobación y sus límites frente a Raft o PBFT):** `evaluarQuorum`; apartados 3 y 6.4; comprobaciones Q01–Q07.
- **Wallets y custodia de claves (keystore cifrado, huella autorizada, firma de desafío y respuesta ante compromiso):** `recuperarCapacidad`; apartado 9; comprobaciones R01–R04.

## 5. Registro de decisiones

**Tabla 8.** Decisiones, alternativas, justificación y riesgos.

| Decisión | Alternativa considerada | Justificación | Riesgo o limitación |
|---|---|---|---|
| Umbral de aprobación: al menos 3 votos válidos de 3 organizaciones y ningún voto incorrecto | Mayoría 3 de 4 que ignore votos inválidos; unanimidad | Tolera un validador ausente (Q02) y hace visibles los votos manipulados en lugar de ignorarlos. La unanimidad detendría la operación ante una sola ausencia | Con dos ausentes la propuesta se detiene (Q03): se prioriza la seguridad sobre la disponibilidad. Un participante puede bloquear una propuesta con un voto inválido |
| Independencia de organizaciones | Contar claves en lugar de organizaciones | Contar organizaciones evita que varias claves de una misma entidad simulen aprobación (Q05, X-Q08) | El programa confía en el campo `organizacion` del registro: tres claves controladas por una persona y atribuidas a tres organizaciones se aceptan (X-V02) |
| Origen del registro público de claves | Aceptar la clave que trae la transacción | Tomar la clave de `actores[emisor]` vincula la firma con la organización autorizada (F03, X-F04) | Si el adversario sustituye el registro, firma lo que quiera (X-V03). El registro debe versionarse, aprobarse por quórum y distribuirse por un canal independiente |
| Conservación del checkpoint | Validar solo la coherencia interna | La coherencia interna no detecta truncamientos (C05, X-C04); el checkpoint sí (C04, X-C05) | Un checkpoint que el adversario puede reemplazar no aporta (X-C06) |
| Custodia y recuperación de claves | Copia en texto plano o contraseña junto al respaldo | Keystore con derivación scrypt y cifrado autenticado AES-256-GCM; la recuperación exige huella autorizada y firma de desafío | La contraseña del ejercicio es efímera: el respaldo entregado no puede restaurarse en otra sesión. Cambiar la contraseña no revoca una clave expuesta |
| Validación de fechas | Solo `Date.parse` | `Date.parse` acepta y normaliza fechas inexistentes | Comprueba que la fecha exista, no que sea plausible (por ejemplo, futura) |
| Huella en `verificarAutoria` | Usar solo la clave pública | Defensa ante un registro inconsistente (X-F05, mutante MU06) | Si el adversario cambia clave y huella a la vez, no aporta: la protección real es la integridad del registro |
| Scripts complementarios fuera de `test/` | Añadir archivos `*.test.mjs` | Mantiene intacto el criterio oficial `node --test test/*.test.mjs` (39 pruebas) | Las 51 evidencias adicionales son complementarias, no parte del criterio oficial |

## 6. Resultados y evidencias

### 6.1 Procedencia de las ejecuciones

Cada invocación de `crearEntorno()` genera identidades nuevas, por lo que distinguimos qué ejecución produce cada evidencia. Todas pertenecen a una única ejecución de `node scripts/generar_evidencias.mjs --confirmar` del 5 de diciembre de 2026 con Node.js v24.23.0.

**Tabla 9.** Ejecuciones, identidades y artefactos producidos.

| Ejecución | Pasos (`evidencias/consola/`) | Identidades | Artefactos |
|---|---|---|---|
| Sesión general de validación | 01–15 | Contiene las demás | `MANIFIESTO.json` (pasos, códigos de salida y SHA-256) |
| Ejecución completa (sesión principal) | 10 | Un único `crearEntorno()`: sesión `e0fa9c260d7ead2d` | `resultados.json`, `cadena.json`, `inclusion.json`, `referencias/`, `nodos/` (4 copias) y `respaldo_cifrado.json` |
| Consultas de trazabilidad | 12–13 | Ninguna: leen la sesión principal | Salida de consola |
| Comprobaciones por grupos | 04–09 | Un entorno propio por grupo | `resultados-E.json` a `resultados-R.json`, solo resultados booleanos |
| Pruebas automáticas | 03 y 11 | Entorno propio de `node --test` | Salida de consola |
| Evidencias complementarias | 14 | Parte A: artefactos públicos de la sesión principal. Parte B y X-F04: identidades sintéticas en memoria | `evidencias_adicionales.json` (cada caso indica su procedencia) |
| Mutación | 15 | Copias temporales; las pruebas crean sus entornos y los casos adicionales leen una copia de la sesión principal | `mutacion.json` |

No mezclamos claves, firmas, raíces ni checkpoints de ejecuciones diferentes: `scripts/verificar_evidencias.mjs` comprueba que las firmas de `cadena.json` verifican con las claves de `registro_publico.json`, que el checkpoint y la prueba de inclusión corresponden a esa cadena, que las cuatro copias son idénticas y que `evidencias_adicionales.json` y `mutacion.json` declaran la misma sesión.

### 6.2 Criterio de aceptación oficial

**Tabla 10.** Comandos oficiales y resultados obtenidos.

| Comando | Resultado | Evidencia |
|---|---|---|
| `node --version` | v24.23.0 | `consola/01_version.txt` |
| `node scripts/diagnostico.mjs` | Entorno correcto; 6 eventos; 4 organizaciones; SHA-256 disponible | `consola/02_diagnostico.txt` |
| `node --test test/base.test.mjs` | 10/10 | `consola/03_pruebas_base.txt` |
| `node scripts/ejecutar.mjs --grupo=E`, `F`, `M`, `Q`, `C`, `R` | E 5/5, F 4/4, M 3/3, Q 7/7, C 6/6, R 4/4 | `consola/04` a `09`, `resultados-*.json` |
| `node scripts/ejecutar.mjs` | 29/29, 0 pendientes, 0 errores | `consola/10_ejecucion_completa.txt`, `resultados.json` |
| `node --test test/*.test.mjs` | 39/39 | `consola/11_pruebas_39.txt` |
| `node scripts/trazabilidad.mjs CAC-201` y `CAC-202` | 3 eventos por lote | `consola/12` y `13` |

El estado inicial, antes de implementar las funciones, fue el descrito en `docs/VERIFICACION.md`: diagnóstico correcto, 10/10 pruebas base y 29 comprobaciones pendientes.

### 6.3 Casos positivos y negativos requeridos

**Tabla 11.** Casos exigidos por la plantilla del informe.

| Caso | Esperado | Obtenido | Evidencia | Interpretación |
|---|---|---|---|---|
| Evento y firma válidos | Aceptar | Aceptado (E01, F01; X-F01 para las 6 transacciones) | `resultados.json` | El evento cumple el contrato y la clave autorizada de su emisor lo firmó para esta red |
| Dato modificado | Rechazar | Rechazado (F02, C02, X-C02, X-N03) | `resultados.json`, `evidencias_adicionales.json` | Cambiar la cantidad cambia el mensaje canónico y la firma antigua deja de verificar |
| Firma de otra identidad | Rechazar | Rechazado (F03, X-F02, X-F04) | Ídem | Una firma criptográficamente válida no basta: debe provenir de la clave esperada para ese emisor |
| Inclusión válida y prueba alterada | Aceptar y rechazar | M01 aceptado; M02, M03, X-M02 a X-M04 rechazados | `inclusion.json`, `resultados.json` | Con un hermano y la raíz se comprueba la inclusión sin usar el resto del bloque |
| Tres votos independientes | Aceptar | Aceptado: 3 votos, 3 organizaciones, 0 errores (Q02, X-Q02) | `evidencias_adicionales.json` | Cumple los tres requisitos de la política |
| Solo dos votos | Rechazar | Rechazado: 2 votos, 2 organizaciones (Q03, X-Q03) | Ídem | Con dos validadores ausentes la propuesta se detiene |
| Voto repetido | Rechazar | Rechazado: 3 válidos y error «Validador duplicado» (Q04, X-Q04) | Ídem | Repetir un voto no suma poder y, por la política, invalida la propuesta |
| Tres claves de una organización | Rechazar | Rechazado (Q05: una organización; X-Q08: 3 votos de 2 organizaciones) | Ídem | El umbral cuenta organizaciones, no claves |
| Cadena truncada con checkpoint | Rechazar | Rechazado: «La cadena difiere de la referencia confiable» (C04, X-C05) | Ídem | El checkpoint aporta la longitud y el último hash esperados |
| Prefijo válido sin checkpoint | Aceptar internamente y explicar | Aceptado (C05, X-C04) | Ídem | Un prefijo es coherente consigo mismo; sin referencia externa no se distingue del historial completo |
| Restauración de la identidad autorizada | Aceptar | Aceptado (R01) | `resultados.json` | Se descifró el respaldo, la huella coincidió con la autorizada y la firma del desafío verificó |
| Contraseña incorrecta o huella diferente | Rechazar | Rechazado (R02, R03, R04) | `resultados.json` | GCM detecta contraseña incorrecta o respaldo alterado; la huella detecta una clave no autorizada |

### 6.4 Interpretación del quórum

**Tabla 12.** Política 3/3/0 ante ausencias, duplicaciones y votos incorrectos (detalle en `evidencias_adicionales.json`).

| Escenario | Votos válidos | Organizaciones | Errores | Aceptado | Regla que lo produce |
|---|---|---|---|---|---|
| 4 validadores disponibles (X-Q01) | 4 | 4 | Ninguno | Sí | Supera ambos umbrales |
| 3 disponibles (X-Q02) | 3 | 3 | Ninguno | Sí | Umbral exacto |
| 2 disponibles (X-Q03) | 2 | 2 | Ninguno | No | Bajo los umbrales de votos y organizaciones |
| 3 válidos y 1 repetido (X-Q04) | 3 | 3 | Validador duplicado | No | Ningún voto incorrecto |
| Voto real del bloque 1 presentado en el bloque 0 (X-Q05) | 2 | 2 | Contenido o firma inválidos | No | El voto firma un `hashBloque` concreto y no es transferible |
| Firma de voto intercambiada (X-Q06) | 2 | 2 | Contenido o firma inválidos | No | La firma no corresponde al validador |
| Registro con dos claves en una organización, 4 votos (X-Q07) | 4 | 3 | Ninguno | Sí | Aún hay tres organizaciones distintas |
| Mismo registro, 3 votos (X-Q08) | 3 | 2 | Ninguno | No | Solo dos organizaciones |
| Identidad desconocida (Q06) | 3 | 3 | Validador desconocido | No | Ningún voto incorrecto |

La política decide si un bloque concreto reúne aprobaciones suficientes; no es un protocolo de consenso. Con cuatro validadores y umbral de tres, dos bloques distintos para la misma posición necesitarían seis votos, de modo que al menos dos validadores tendrían que votar ambos. El simulador no registra los votos entre propuestas, no impide que un validador firme dos bloques incompatibles y no tiene una regla para elegir entre dos cadenas que tengan quórum; tampoco hay finalidad ni recuperación ante bifurcaciones. El umbral coincide numéricamente con el quórum 2f+1 de PBFT para cuatro nodos (f = 1), pero eso no convierte la política en PBFT: faltan las fases del protocolo, el cambio de vista y la garantía de que un validador honesto no vote dos propuestas para la misma posición (Castro y Liskov, 1999).

### 6.5 Efecto de modificar datos, concentrar validadores o sustituir referencias

**Tabla 13.** Escenarios adversarios y lección obtenida.

| Escenario | Resultado | Lección |
|---|---|---|
| Cambiar CAC-201 de 150 a 140 sacos y recalcular hashes (X-C02) | Rechazado: autoría inválida en el bloque 0 y quórum inválido en los bloques 0, 1 y 2 | Recalcular hashes repara Merkle y enlaces, pero no regenera firmas de eventos ni votos sin las claves privadas |
| Reordenar los bloques 1 y 2 (X-C03) | Rechazado: enlace o cabecera inválidos en los bloques 1 y 2 | El índice y el hash anterior fijan el orden |
| Prefijo con un checkpoint reemplazado por el adversario (X-C06) | Aceptado | El checkpoint solo sirve si el adversario no lo controla |
| Transacción alterada con una raíz recalculada por el adversario (X-M06) | Aceptado | Merkle prueba inclusión respecto de una raíz; la procedencia de la raíz debe ser confiable |
| El transportista legítimo firma un despacho de 140 sacos frente a 150 registrados (X-V01) | Aceptado | Integridad y autoría no equivalen a veracidad; falta conciliación por lote |
| Una persona controla las claves de voto de tres organizaciones (X-V02) | Aceptado | El programa no puede comprobar la independencia |
| Historial reescrito con registro y checkpoint del adversario (X-V03 y X-V04) | Aceptado con sus referencias; rechazado con las legítimas | La seguridad descansa en quién custodia las referencias |
| Copia del exportador con CA-006 cambiado de 90 a 85 sacos (X-N03) | Rechazado | Una copia divergente se detecta contra el registro y el checkpoint |

### 6.6 Análisis de mutación

`scripts/mutacion.mjs` introduce un defecto por vez en una copia temporal, ejecuta las 39 pruebas con el reporter TAP y los 51 casos adicionales, y clasifica cada mutante como eliminado, superviviente, equivalente, no aplicado o error de ejecución. Antes de los mutantes ejecuta la copia sin cambios y se detiene si no obtiene 39/39 y 0 errores adicionales.

**Tabla 14.** Mutantes y pruebas que los detectan (`evidencias/mutacion.json`).

| Mutante | Defecto introducido | Estado | Detectado por |
|---|---|---|---|
| MU01 | Aceptar cantidad 0 | Eliminado | Solo X-E01 (las pruebas oficiales no lo detectan) |
| MU02 | Omitir la comparación de ida y vuelta de la fecha | Eliminado | E04, X-E10, X-E11 |
| MU03 | Admitir campos adicionales | Eliminado | E05 |
| MU04 | No comprobar el emisor | Eliminado | E03, X-E12 |
| MU05 | Ignorar la red recibida | Eliminado | F04 |
| MU06 | No comprobar la huella publicada | Eliminado | Solo X-F05 |
| MU07 | Tolerar votos incorrectos | Eliminado | Q06, X-Q04 |
| MU08 | No exigir tres organizaciones | Eliminado | Q05, X-Q08 |
| MU09 | Exigir solo dos votos válidos | Equivalente | Ninguna prueba puede detectarlo (ver justificación) |
| MU10 | Descartar el checkpoint | Eliminado | C04, X-C05, X-C07 |
| MU11 | No comparar la huella al recuperar | Eliminado | R03 |
| MU12 | Aceptar la inclusión sin comprobar | Eliminado | M02, M03, X-M02 a X-M04 |

Resultado: 11/12 mutantes eliminados y 11/11 mutantes no equivalentes eliminados. **Justificación de MU09:** `examinarVotos` suma como máximo una organización por voto válido, por lo que siempre `organizaciones ≤ votosValidos`. Mientras se exijan tres organizaciones, cualquier conjunto aceptado tiene al menos tres votos válidos, y bajar el mínimo de votos a dos no cambia ningún resultado posible con el contrato vigente. Conservamos la constante porque documenta la política y protegería el umbral si en el futuro una organización tuviera varios validadores. Dos controles (MU01 y MU06) solo son detectados por las evidencias adicionales, lo que justifica haberlas incorporado.

### 6.7 Verificación de las evidencias entregadas

`node scripts/verificar_evidencias.mjs` revisa la entrega sin regenerarla ni crear identidades: los 33 SHA-256 del manifiesto, archivos faltantes, duplicados y no registrados; los diez archivos originales del docente frente al commit inicial; firmas, quórum, raíces, enlaces, checkpoint, inclusión, cuatro copias y ambos lotes; la ausencia de secretos en todos los archivos y en el historial Git; y la coherencia de este informe con las evidencias. En el repositorio con su historial Git obtuvo 72/72 comprobaciones. En la copia descomprimida del ZIP, que no incluye `.git`, la revisión de secretos en el historial no puede ejecutarse y el resultado es 71/71; esa comprobación la hicimos después de comprimir y descomprimir el ZIP en una carpeta con espacios. El SHA-256 de `cadena.json` y de cada copia es `4bf6bad495a62e03…`.

El manifiesto permite detectar cambios accidentales o parciales, como la conversión de finales de línea que encontramos (apartado 10). No es una firma digital ni una referencia externa: quien pueda reemplazar a la vez un archivo y el manifiesto puede hacer que coincidan, y lo comprobamos modificando ambos en una copia de prueba.

## 7. Integridad, inclusión, autoría y veracidad física

**Tabla 15.** Propiedades demostradas y no demostradas por el simulador.

| Propiedad | Pregunta que responde | Mecanismo en la práctica | Evidencia o límite |
|---|---|---|---|
| Integridad | ¿Cambió el historial aprobado? | Hash de cabecera, encadenamiento, raíz de Merkle y checkpoint | C01–C04, X-C02, X-C03. No prueba que el contenido original fuera correcto |
| Inclusión | ¿Está esta transacción en el bloque cuya raíz conozco? | Prueba de Merkle: hoja, hermanos y raíz | M01–M03. No prueba que la raíz sea legítima (X-M06) |
| Autoría criptográfica | ¿Qué clave autorizada declaró esto? | Firma Ed25519, registro autorizado y dominio de red | F01–F04. No identifica a la persona civil ni prueba que lo declarado sea cierto |
| Aprobación mediante quórum | ¿Aprobaron el bloque tres organizaciones registradas? | Votos firmados sobre el hash y política 3/3/0 | Q01–Q07. Evalúa un bloque aislado |
| Consenso distribuido | ¿Acuerdan equipos independientes un único historial? | No implementado | Las copias se escriben en secuencia en un proceso; no hay red, fases, finalidad ni resolución de bifurcaciones (apartado 6.4) |
| Independencia organizacional | ¿Son realmente distintas las organizaciones? | Ninguno: el programa confía en el registro | X-V02. Requiere gobierno y auditoría externa |
| Veracidad física | ¿Existen los sacos y se entregaron? | Ninguno en el software | X-V01. Requiere inspección, pesaje, guías y actas |
| Confidencialidad | ¿Quién puede leer los datos? | Ninguno: todo es legible | Una red privada no la garantiza por sí sola |

Un registro en la cadena es una declaración atribuida y difícil de alterar sin detección, no un hecho comprobado. Su valor es que, si resulta falsa, se sabe qué clave la firmó y qué organizaciones aprobaron el bloque.

## 8. Reflexión crítica

**1. ¿Qué demuestra que cuatro archivos coincidan y qué aspectos de distribución no se han comprobado?** Demuestra replicación de datos: las cuatro copias son idénticas byte a byte a `cadena.json` (X-N01) y cada una supera la validación con el checkpoint (X-N02). No demuestra comunicación entre máquinas, administración independiente de cada copia, sincronización tras una caída, tolerancia a particiones, finalidad ni consenso. Las copias son archivos JSON escritos en secuencia por un solo proceso; su igualdad es consecuencia de copiar el mismo objeto.

**2. ¿Por qué una cadena cuyos hashes se recalcularon sigue siendo rechazada?** Porque los hashes son públicos y cualquiera puede recalcularlos, pero las firmas no. En X-C02 la estructura vuelve a ser coherente, pero la firma del productor cubre la cantidad original (autoría inválida en el bloque 0) y los votos firmaron los hashes anteriores, que cambian en los tres bloques (quórum inválido en 0, 1 y 2). La cadena solo se aceptaría si el atacante controla las claves o sustituye el registro (X-V03).

**3. ¿Qué diferencia existe entre integridad, autoría, inclusión y veracidad física?** La Tabla 15 las separa. Las tres primeras se comprueban criptográficamente respecto de referencias confiables; la veracidad física depende de controles operacionales (X-V01).

**4. ¿Qué ocurriría si una persona controla las claves de tres organizaciones?** Podría aprobar cualquier bloque por sí sola (X-V02) y, si también controla claves de actor, fabricar eventos atribuidos a esas organizaciones. El programa no lo detecta porque confía en el campo `organizacion`. La independencia debería sustentarse con evidencias externas: actas firmadas por el representante legal de cada organización, generación de claves en dispositivos propios, prohibición contractual de custodia cruzada, auditoría de quién opera cada nodo (contratos, infraestructura y personal) y monitoreo de coincidencias en los votos.

**5. ¿Qué cambia si un adversario reemplaza también el registro público o el checkpoint?** La verificación es tan fuerte como sus referencias. Con un checkpoint sustituido se acepta un truncamiento (X-C06); con el registro sustituido se acepta un historial reescrito (X-V03), que solo se rechaza frente a las referencias legítimas (X-V04). El checkpoint detecta truncamientos únicamente frente a una referencia confiable, y un manifiesto local no equivale a un anclaje externo.

**6. ¿Por qué cambiar la contraseña de un keystore no revoca una clave privada ya expuesta?** La contraseña protege el archivo cifrado, no la clave. Si la clave privada ya fue copiada, el atacante la usa sin el keystore; volver a cifrarla produce un archivo nuevo con la misma clave, la misma huella y la misma capacidad de firma. Solo la revocación de la clave pública en el registro autorizado, desde un punto acordado del historial, y la emisión de una identidad nueva neutralizan la exposición.

## 9. Procedimiento de custodia de identidades

La práctica demuestra la restauración de una identidad de actor (productor) con una contraseña efímera de 32 bytes aleatorios que solo existe en memoria durante la ejecución completa; R01 a R04 comprueban la restauración dentro de esa ejecución. `evidencias/respaldo_cifrado.json` se conserva como evidencia del formato (scrypt N=16384, r=8, p=1 y AES-256-GCM con sal, IV y etiqueta), pero no puede restaurarse en otra sesión porque su contraseña no se guardó. La Figura 3 resume el procedimiento que proponemos extender a la operación real.

![Figura 3. Recuperación de una identidad con custodias separadas](figuras/figura3_recuperacion.svg)

**Figura 3.** Recuperación de una identidad con custodias separadas.

**Tabla 16.** Roles y separación de funciones.

| Rol | Titular | Suplente | Responsabilidad | Incompatibilidad |
|---|---|---|---|---|
| Responsable de la identidad | Jefe de operaciones de cada organización | Persona designada por escrito en la misma organización | Usar la clave para firmar eventos o votos | No custodia el respaldo ni el secreto completo |
| Custodio del respaldo | Área de TI o seguridad | Segundo custodio de TI | Conservar el keystore cifrado en dos ubicaciones (medio fuera de línea y almacenamiento institucional) | No conoce el secreto |
| Custodios del secreto | Dos personas distintas (por ejemplo, gerencia y cumplimiento) con el secreto dividido 2 de 3 | Tercera parte en sobre sellado o notaría | Reconstruir el secreto solo en una ceremonia | No acceden al respaldo sin su custodio |
| Administrador del registro | Comité del consorcio | Secretaría técnica del comité | Altas, bajas, rotaciones y revocaciones con aprobación de tres organizaciones y acta | No opera claves de ninguna organización |
| Auditor | Auditor externo con acceso de solo lectura | No aplica | Verificar ceremonias, inventario y pruebas de recuperación | Sin acceso a secretos |

**Ciclo de vida.** (1) Alta: la organización genera la clave en un dispositivo propio, preferiblemente un HSM o token; solo publica la clave pública y su huella, y el comité la incorpora al inventario público de identidades con acta. (2) Respaldo: keystore en dos ubicaciones bajo el custodio del respaldo y secreto dividido entre otros custodios. (3) Prueba de recuperación trimestral y tras cada cambio de personal: reconstruir el secreto, restaurar, comparar la huella con el registro, firmar un desafío con un nonce emitido por el auditor y verificar; se conserva solo el resultado público, como hace `recuperarCapacidad`. (4) Rotación anual o al cambiar el responsable, dando de alta la nueva identidad antes de revocar la anterior. (5) Baja con revocación y fecha efectiva.

**Tabla 17.** Actuación ante sospecha de compromiso de una clave.

| Plazo | Acción |
|---|---|
| Inmediato | El responsable notifica al comité y a las demás organizaciones; se suspende el uso de la clave |
| Hasta 4 horas | El comité aprueba la revocación de la huella y fija desde qué bloque o fecha se rechazan sus firmas |
| Hasta 24 horas | Ceremonia de una identidad nueva; revisión de los eventos firmados desde el último momento de confianza y corrección mediante eventos compensatorios firmados, sin borrar historial |
| Hasta 5 días | Informe posterior: causa, alcance, lotes afectados y mejoras. Cambiar la contraseña del keystore no se considera mitigación |

## 10. Inconsistencias detectadas y correcciones

**Tabla 18.** Inconsistencias, corrección aplicada y forma de comprobarla.

| # | Inconsistencia | Detección | Corrección | Comprobación |
|---|---|---|---|---|
| 1 | Las pruebas oficiales no detectan aceptar cantidad 0 ni la omisión del control de huella | MU01 y MU06 sobrevivían a las 39 pruebas | Casos X-E01 y X-F05 en `scripts/evidencias_adicionales.mjs`, sin tocar `test/` | Ambos mutantes pasan a eliminados |
| 2 | La mutación no registraba fallas de las evidencias adicionales | Columna de adicionales vacía en todos los mutantes | El filtro de copia excluía por subcadena `scripts/evidencias_adicionales.mjs`; se excluyen solo carpetas de primer nivel | Re-ejecución con 11/12 |
| 3 | Hashes del manifiesto no coincidían en la copia recibida (0/33) | Verificación de `MANIFIESTO.json` | Git convertía LF a CRLF (`core.autocrlf=true`). Añadimos `.gitattributes` (LF para el código, sin conversión en `evidencias/`), regeneramos el manifiesto y creamos `scripts/verificar_evidencias.mjs` | 33/33 tras clonar en Windows y tras descomprimir el ZIP |
| 4 | Los scripts complementarios fallaban en Windows y en carpetas con espacios | `new URL('..', import.meta.url).pathname` produce `C:\C:\…` o `%20` | `fileURLToPath` en todos los scripts complementarios | Ejecución en Windows (carpeta con espacios y «ñ») y en Linux con Node 24 (carpeta con espacios) |
| 5 | La mutación dependía del formato de salida y de los finales de línea, y un fallo de infraestructura podía contarse como mutante eliminado | Revisión del código | Reporter TAP, normalización LF, aplicación exacta de cada mutante, línea base obligatoria, cinco estados y directorios temporales aislados | Código con CRLF: 12 mutantes aplicados; pruebas base rotas: el análisis se detiene con código 2 |
| 6 | El informe citaba hashes de una ejecución anterior y `evidencias_adicionales.json` guardaba una ruta absoluta del equipo de generación | Comparación con las evidencias | Regeneramos la sesión con Node 24, actualizamos los valores y añadimos la comprobación automática del informe | Sección 5 de `verificar_evidencias.mjs` |
| 7 | El control de secretos solo revisaba las evidencias | Revisión del orquestador | El verificador revisa todos los archivos de la entrega y el historial Git | Sin hallazgos; las pruebas con un archivo `.env` y una clave PEM simulada sí se detectan |
| 8 | Afirmaciones imprecisas sobre confidencialidad, gobernanza de redes públicas y alcance del quórum | Revisión del informe | Tablas 5, 6, 15 y apartado 6.4 | Revisión de los integrantes |

## 11. Limitaciones del simulador

**Tabla 19.** Lo demostrado en la práctica frente a lo que exigiría una plataforma real.

| Demostrado en la práctica | Exigiría una plataforma real |
|---|---|
| Firmas Ed25519 con separación de dominios y red | Gestión de identidades con certificados, revocación y HSM |
| Encadenamiento, Merkle y detección de alteraciones | Persistencia duradera, estado consultable e índices |
| Política 3/3/0 sobre votos firmados de un bloque | Protocolo de consenso (por ejemplo, Raft para tolerar caídas o un protocolo BFT), red entre organizaciones, finalidad y resolución de bifurcaciones |
| Cuatro copias idénticas escritas por un proceso | Nodos administrados por organizaciones distintas, sincronización y recuperación tras caídas |
| Checkpoint frente a truncamiento | Checkpoints firmados, distribuidos y anclados externamente |
| Restauración del keystore con huella y desafío | Respaldo recuperable entre sesiones con custodia separada y duradera del secreto |

Además, el contrato no vincula el tipo de evento con el emisor ni comprueba la secuencia o las cantidades por lote (X-V01); un voto inválido de un participante puede bloquear una propuesta; cada ejecución crea identidades nuevas, por lo que las evidencias deben conservarse juntas; y el formato canónico y el keystore son didácticos, no estándares de interoperabilidad ni una wallet de Ethereum.

## 12. Recomendación técnica

**Decisión: continuar el piloto con ajustes.** Las evidencias muestran que el modelo responde al problema que originó el piloto: cualquier alteración posterior, reordenamiento o firma ajena se detecta (29/29, 39/39, 51/51 y 11/11 mutantes no equivalentes), y la reconstrucción por lote es inmediata. Al mismo tiempo, X-V01 a X-V04 y X-C06 muestran que las garantías dependen de condiciones que el software no comprueba. Antes de un despliegue empresarial deberían cumplirse cuatro condiciones:

1. Reglamento de gobierno del registro de identidades (altas, bajas, rotación y revocación) aprobado por el comité.
2. Evidencia externa de la independencia de las cuatro organizaciones, auditada al menos una vez al año.
3. Prueba de concepto en una plataforma permisionada real con nodos operados por cada organización, que demuestre tolerancia a la caída de un nodo, recuperación y tratamiento de votos incompatibles.
4. Procedimiento de custodia del apartado 9 implementado, con una prueba de recuperación exitosa por organización.

**Mejora 1. Conciliación de eventos por lote y reglas de negocio.** Reduce el riesgo de aceptar declaraciones inconsistentes (X-V01) y eventos emitidos por organizaciones no responsables. Un evento sería válido solo si el tipo corresponde al rol del emisor, respeta la secuencia del lote (no hay despacho sin registro ni recepción sin despacho) y su cantidad no supera la del evento anterior; toda diferencia se registraría como un evento de discrepancia firmado por ambas partes con el hash del documento de respaldo, y las correcciones serían eventos compensatorios. No prueba la veracidad física, pero convierte las inconsistencias en alertas atribuidas. Se verificaría con X-V01 pasando de aceptado a rechazado.

**Mejora 2. Checkpoints y registro de identidades firmados por quórum y anclados externamente.** Reduce el riesgo de sustitución de referencias (X-C06, X-V03) y de truncamientos no detectados (C05). Periódicamente, los validadores firmarían un checkpoint que incluya la red, el número de bloques, el último hash y el hash de la versión vigente del registro; cada organización lo conservaría y su hash se anclaría en un servicio que ningún miembro controle, como un sello de tiempo RFC 3161 o una transacción en una red pública. Sustituir el registro o el checkpoint exigiría entonces comprometer tres organizaciones y el anclaje externo. Se verificaría con X-C06 y X-V03 pasando a rechazados.

Ambas mejoras son una evolución futura: no las implementamos porque modificarían el contrato del docente y los resultados esperados.

## 13. Procedimiento de reproducción

Los comandos funcionan igual en PowerShell, CMD y Bash, desde la raíz del repositorio y con Node.js 24. El README detalla la diferencia entre verificar y regenerar.

```sh
node --version
node scripts/verificar_evidencias.mjs
node scripts/diagnostico.mjs
node --test test/base.test.mjs
node scripts/ejecutar.mjs --grupo=E
node scripts/ejecutar.mjs
node --test test/*.test.mjs
node scripts/trazabilidad.mjs CAC-201
node scripts/trazabilidad.mjs CAC-202
node scripts/evidencias_adicionales.mjs salidas
node scripts/mutacion.mjs salidas
```

`verificar_evidencias.mjs` revisa las evidencias entregadas sin modificarlas. Los demás comandos escriben en `salidas/` y crean identidades nuevas, por lo que sus hashes, firmas y huellas serán distintos, aunque los resultados aceptado o rechazado deben coincidir. Para reemplazar las evidencias entregadas se usa `node scripts/generar_evidencias.mjs --confirmar`, tras lo cual hay que actualizar los valores citados en este informe. La matriz requisito, función, prueba y evidencia está en `docs/MATRIZ_TRAZABILIDAD.md` y los cambios en `CHANGELOG.md`.

## 14. Referencias

Adams, C., Cain, P., Pinkas, D., y Zuccherato, R. (2001). *Internet X.509 public key infrastructure time-stamp protocol (TSP)* (RFC 3161). IETF. https://www.rfc-editor.org/rfc/rfc3161

Androulaki, E., Barger, A., Bortnikov, V., Cachin, C., Christidis, K., De Caro, A., Enyeart, D., Ferris, C., Laventman, G., Manevich, Y., Muralidharan, S., Murthy, C., Nguyen, B., Sethi, M., Singh, G., Smith, K., Sorniotti, A., Stathakopoulou, C., Vukolić, M., … Yellick, J. (2018). Hyperledger Fabric: A distributed operating system for permissioned blockchains. En *Proceedings of the Thirteenth EuroSys Conference* (Artículo 30). ACM. https://doi.org/10.1145/3190508.3190538

Barker, E. (2020). *Recommendation for key management: Part 1 – General* (NIST SP 800-57 Part 1 Rev. 5). National Institute of Standards and Technology. https://doi.org/10.6028/NIST.SP.800-57pt1r5

Castro, M., y Liskov, B. (1999). Practical Byzantine fault tolerance. En *Proceedings of the Third Symposium on Operating Systems Design and Implementation* (pp. 173–186). USENIX Association.

Dworkin, M. (2007). *Recommendation for block cipher modes of operation: Galois/Counter Mode (GCM) and GMAC* (NIST SP 800-38D). National Institute of Standards and Technology. https://doi.org/10.6028/NIST.SP.800-38D

Josefsson, S., y Liusvaara, I. (2017). *Edwards-curve digital signature algorithm (EdDSA)* (RFC 8032). IETF. https://www.rfc-editor.org/rfc/rfc8032

Merkle, R. C. (1988). A digital signature based on a conventional encryption function. En C. Pomerance (Ed.), *Advances in Cryptology – CRYPTO '87* (pp. 369–378). Springer. https://doi.org/10.1007/3-540-48184-2_32

Nakamoto, S. (2008). *Bitcoin: A peer-to-peer electronic cash system*. https://bitcoin.org/bitcoin.pdf

Node.js contributors. (2026). *Crypto* y *Test runner* (documentación de Node.js v24). https://nodejs.org/docs/latest-v24.x/api/

Ongaro, D., y Ousterhout, J. (2014). In search of an understandable consensus algorithm. En *2014 USENIX Annual Technical Conference* (pp. 305–319). USENIX Association.

Percival, C., y Josefsson, S. (2016). *The scrypt password-based key derivation function* (RFC 7914). IETF. https://www.rfc-editor.org/rfc/rfc7914

Reyes, I. (2026). *Trazabilidad y autorización de lotes en CacaoAndes* [Escenario de estudio, semana 1]. EIG Campus.

Yaga, D., Mell, P., Roby, N., y Scarfone, K. (2018). *Blockchain technology overview* (NISTIR 8202). National Institute of Standards and Technology. https://doi.org/10.6028/NIST.IR.8202
