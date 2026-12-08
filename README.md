# CacaoAndes: Caso de Estudio - Escenario 1 -G7

Seguridad Blockchain y Smart Contracts. Integrantes: Patricio Chavez, Ariel Cabezas, Alex Zambrano.

**Estado: entrega final implementada.** Las seis funciones de `src/actividad.mjs` están completas. Las instrucciones originales del docente, escritas para el estado inicial con funciones pendientes, se conservan al final de este archivo como referencia histórica.

## Resultados comprobados (Node.js v24.23.0, sesión `e0fa9c260d7ead2d`)

| Comprobación | Resultado | Evidencia |
|---|---|---|
| Diagnóstico y pruebas base | Correcto; 10/10 | `evidencias/consola/02_diagnostico.txt`, `03_pruebas_base.txt` |
| Grupos E, F, M, Q, C, R | 5/5, 4/4, 3/3, 7/7, 6/6, 4/4 | `evidencias/resultados-*.json` |
| Comprobaciones del caso | 29/29 | `evidencias/resultados.json` |
| Pruebas automáticas | 39/39 | `evidencias/consola/11_pruebas_39.txt` |
| Trazabilidad de CAC-201 y CAC-202 | 3 eventos por lote (150 y 90 sacos) | `evidencias/consola/12_*.txt`, `13_*.txt` |
| Evidencias complementarias | 51/51 | `evidencias/evidencias_adicionales.json` |
| Mutación | 11/12 eliminados; MU09 equivalente; 11/11 no equivalentes | `evidencias/mutacion.json` |
| Verificación de las evidencias entregadas | 72/72 en el repositorio con `.git`; 71/71 en la copia del ZIP, sin `.git` | `node scripts/verificar_evidencias.mjs` |

Ningún archivo entregado contiene claves privadas ni contraseñas.

## Requisitos

- Node.js 24 (exigido por el docente). No hay dependencias de npm: no ejecute `npm install`.
- Los comandos funcionan igual en PowerShell, CMD y Bash, desde la raíz del repositorio. En PowerShell, `test/*.test.mjs` lo expande el propio ejecutor de pruebas de Node.

## 1. Verificar las evidencias entregadas (no modifica nada)

```sh
node --version
node scripts/verificar_evidencias.mjs
```

Comprueba sin crear identidades ni escribir archivos: los SHA-256 de `evidencias/MANIFIESTO.json` (incluidos faltantes, duplicados y archivos no registrados), que los archivos originales del docente no cambiaron, las firmas, el quórum, las raíces de Merkle, los enlaces, el checkpoint, la prueba de inclusión, las cuatro copias, ambos lotes, la ausencia de secretos (también en el historial Git, si existe `.git`) y la coherencia de `docs/INFORME.md` con las evidencias. Termina con código 0 solo si todo es correcto. El manifiesto detecta cambios accidentales o parciales; no es una firma digital.

## 2. Repetir la práctica (escribe en `salidas/`, no toca `evidencias/`)

```sh
node scripts/diagnostico.mjs
node --test test/base.test.mjs
node scripts/ejecutar.mjs --grupo=E
node scripts/ejecutar.mjs --grupo=F
node scripts/ejecutar.mjs --grupo=M
node scripts/ejecutar.mjs --grupo=Q
node scripts/ejecutar.mjs --grupo=C
node scripts/ejecutar.mjs --grupo=R
node scripts/ejecutar.mjs
node --test test/*.test.mjs
node scripts/trazabilidad.mjs CAC-201
node scripts/trazabilidad.mjs CAC-202
node scripts/evidencias_adicionales.mjs salidas
node scripts/mutacion.mjs salidas
```

Cada ejecución crea identidades nuevas: las claves públicas, firmas, hashes, raíces y el checkpoint de `salidas/` serán distintos de los entregados, pero los resultados aceptado o rechazado deben coincidir. La recuperación de la clave (R01) se comprueba dentro de cada ejecución; el respaldo entregado no puede restaurarse porque su contraseña efímera solo existió en memoria.

## 3. Regenerar las evidencias entregadas

```sh
node scripts/generar_evidencias.mjs --confirmar
```

Ejecuta los 15 pasos anteriores en una sola sesión, guarda la salida de cada comando en `evidencias/consola/` y recalcula el manifiesto. Sin `--confirmar` no hace nada. Después de regenerar hay que actualizar los valores citados en `docs/INFORME.md`; hasta entonces `verificar_evidencias.mjs` informará la diferencia.

## Verificación opcional con Docker

Si el equipo no tiene Node.js 24, la imagen oficial permite la misma verificación (PowerShell):

```powershell
docker run --rm -v "${PWD}:/app" -w /app node:24-bookworm-slim node scripts/verificar_evidencias.mjs
```

## Estructura de la entrega

| Ruta | Contenido |
|---|---|
| `src/actividad.mjs` | Las seis funciones implementadas (único archivo original del docente modificado) |
| `src/core.mjs`, `src/entorno.mjs`, `src/casos_prueba.mjs`, `datos/caso.json`, `test/` | Material original del docente, sin cambios |
| `scripts/diagnostico.mjs`, `ejecutar.mjs`, `trazabilidad.mjs` | Scripts originales del docente, sin cambios |
| `scripts/verificar_evidencias.mjs` | Verificación de las evidencias entregadas sin regenerarlas |
| `scripts/generar_evidencias.mjs` | Orquestador de una sesión completa y del manifiesto SHA-256 |
| `scripts/evidencias_adicionales.mjs` | 51 casos complementarios (parte A: sesión principal; parte B: identidades sintéticas) |
| `scripts/mutacion.mjs` | Análisis de mutación de las seis funciones |
| `docs/INFORME.md` | Informe técnico (entregable solicitado por el docente) |
| `docs/MATRIZ_TRAZABILIDAD.md` | Requisito, función, prueba, resultado y evidencia |
| `docs/CONTRATO.md`, `docs/VERIFICACION.md`, `docs/RUBRICA.md`, `docs/Rubrica_institucional.png` | Documentos originales del docente, sin cambios |
| `CHANGELOG.md` | Registro de cambios |
| `evidencias/` | `resultados.json`, `cadena.json`, `inclusion.json`, `referencias/registro_publico.json`, `referencias/checkpoint.json`, `nodos/` (cuatro copias), `respaldo_cifrado.json`, resultados por grupo, evidencias adicionales, mutación, salidas de consola y `MANIFIESTO.json` |
| `.gitattributes` | Evita que Git convierta los finales de línea del código y los bytes de las evidencias |

`respaldo_cifrado.json` se incluye como evidencia del formato del keystore (scrypt y AES-256-GCM). No es recuperable: la contraseña temporal existió solo en memoria durante la ejecución en la que R01 a R04 comprobaron la restauración.

---

## Anexo. Instrucciones originales del repositorio (estado inicial)

**Autor:** Iván Reyes. **Evaluación:** rúbrica institucional.

### Situación y objetivo

CacaoAndes necesita evaluar un registro verificable de lotes entre productor, cooperativa, transportista y exportador. El caso completo está en `su plataforma CANVAS`. Su trabajo consiste en completar seis funciones de `src/actividad.mjs`, generar evidencias y justificar las decisiones. Se puede utilizar como referencia el laboratorio trabajado en clase con el docente.

El archivo `datos/caso.json` incluye seis eventos, dos lotes y cuatro organizaciones. CAC-201 tiene 150 sacos y CAC-202 tiene 90. Cada lote tiene registro, despacho y recepción. Se conservan el contrato de datos y las herramientas del guiado. El tiempo orientativo de trabajo autónomo es de tres a cuatro horas.

### Preparación

Descomprima el repositorio, abra una terminal en su raíz y ejecute:

```sh
node --version
node scripts/diagnostico.mjs
node --test test/base.test.mjs
```

Use Node.js 24; el material fue verificado con 24.22.1. El diagnóstico debe ser correcto y las diez pruebas base deben aprobarse desde el inicio. No necesita instalar dependencias de npm.

### Estado inicial esperado

```sh
node scripts/ejecutar.mjs
```

Inicialmente se informan **29 comprobaciones pendientes**, porque las seis funciones contienen `throw new Error('PENDIENTE: ...')`. El comando termina con código 1 y genera `salidas/resultados.json`. Este resultado identifica el trabajo por completar; no significa que falten dependencias. `node --test test/*.test.mjs` también fallará en los casos de la actividad hasta completar las funciones.

### Trabajo requerido

1. Lea el caso de estudio y `docs/CONTRATO.md`.
2. Revise cómo MediRuta resuelve `validarEvento`. Adapte la validación al contrato, sin agregar campos a los datos ni aceptar emisores externos.
3. Implemente `verificarAutoria` utilizando la clave del registro autorizado y el dominio de la red. Compruebe firma original, mensaje modificado y firma de otra identidad.
4. Implemente `verificarInclusion` utilizando las herramientas de Merkle. La raíz y la prueba llegan como entradas; no recalcule una raíz alternativa para forzar aceptación.
5. Implemente `evaluarQuorum`: mínimo tres votos válidos, mínimo tres organizaciones y ningún voto incorrecto. Utilice `examinarVotos` para revisar firmas y duplicaciones.
6. Integre `validarCadena` mediante `inspeccionarCadena` y sus reglas. Mantenga el uso del checkpoint recibido.
7. Implemente `recuperarCapacidad`: restaure, compare huella, firme el desafío y verifique la firma. Devuelva `false` ante errores.
8. Ejecute la validación completa, reconstruya ambos lotes y complete `docs/INFORME.md`.

Trabaje únicamente en `src/actividad.mjs` y su informe. Si encuentra necesario modificar otra parte, documente el motivo y mantenga las pruebas originales. Los valores esperados constituyen los criterios de aceptación del caso.

### Comprobación por etapas

```sh
node scripts/ejecutar.mjs --grupo=E
node scripts/ejecutar.mjs --grupo=F
node scripts/ejecutar.mjs --grupo=M
node scripts/ejecutar.mjs --grupo=Q
node scripts/ejecutar.mjs --grupo=C
node scripts/ejecutar.mjs --grupo=R
```

Los grupos corresponden a eventos, firmas, Merkle, quórum, cadena y recuperación. Las comprobaciones del grupo C requieren completar también las reglas E, F y Q. Revise `salidas/resultados-LETRA.json` para conocer el resultado esperado y el obtenido.

### Validación final

```sh
node scripts/ejecutar.mjs
node --test test/*.test.mjs
node scripts/trazabilidad.mjs CAC-201
node scripts/trazabilidad.mjs CAC-202
```

La meta es obtener **29/29 comprobaciones del caso** y **39/39 pruebas automáticas**, además de reconstruir tres eventos por cada lote. Las cifras son criterios de aceptación técnica y deben acompañarse de interpretación en el informe. 

Una ejecución completa genera la cadena, cuatro copias, una prueba de inclusión, las referencias públicas y el respaldo cifrado. Copie las evidencias necesarias a `evidencias/` para incluirlas en la entrega; `salidas/` se excluye del control de versiones. Cada ejecución crea identidades nuevas: conserve juntas las evidencias de una misma sesión.

### Productos de la entrega

- Repositorio con las seis funciones implementadas, README actualizado y pruebas originales.
- Carpeta `evidencias/` con `resultados.json`, cadena, prueba de inclusión, registro público, checkpoint y cuatro copias del ledger. Incluya el respaldo cifrado si documenta su propósito y su limitación.
- Informe basado en `docs/INFORME.md`, que explique arquitectura, decisiones, resultados, limitaciones y procedimiento de custodia.
- Registro de cambios o commits que permita seguir las modificaciones.

No incluya claves privadas ni contraseñas. Las claves privadas solo se mantienen en memoria durante el ejercicio. El respaldo cifrado no contiene la contraseña y la recuperación se comprueba dentro de la ejecución.



### Aspectos que deberá explicar

El simulador no comprueba entregas físicas ni implementa comunicación entre nodos. La identidad autorizada depende del registro público confiable. La política de tres organizaciones requiere comprobar independencia en la realidad. C05 acepta un prefijo internamente válido y C04 detecta el truncamiento gracias al checkpoint. El keystore utiliza Ed25519, scrypt y AES-GCM; no es una wallet Ethereum. Estas distinciones forman parte de la reflexión técnica.

### Consulta de ayuda

Si una prueba falla, identifique su prefijo, revise el contrato de la función y contraste con el guiado. Para errores de instalación, utilice el diagnóstico. 
