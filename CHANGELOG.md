# Registro de cambios

Formato: fecha — cambio — archivos — motivo — verificación.

## 2026-12-08 (revisión previa a la entrega)

Sin cambios en el código, los datos, las pruebas ni las evidencias.

- **Archivos del docente restaurados:** `docs/RUBRICA.md` y `docs/Rubrica_institucional.png` se habían retirado por error junto con los materiales internos del grupo. **Motivo:** forman parte del material original y deben conservarse. **Verificación:** idénticos byte a byte al commit `68b9bb7` del repositorio del docente.
- **`docs/INFORME.md`:** la cabecera citaba un commit del repositorio local que no forma parte de la entrega; ahora identifica el material base (`68b9bb7`) y la sesión de evidencias. Se añadió el apartado 4.1, que relaciona las funciones con los saberes de la semana.
- **`README.md`:** la tabla de estructura incluye los archivos restaurados.
- **Verificación:** `node scripts/verificar_evidencias.mjs` 71/71, `node --test test/*.test.mjs` 39/39 y `node scripts/ejecutar.mjs` 29/29 con Node.js v24.23.0 sobre la copia descomprimida del ZIP corregido.

## 2026-12-05 (revisión final de la entrega)

Revisión de la entrega anterior sin modificar los datos, las funciones implementadas ni los archivos originales del docente (`verificar_evidencias.mjs` comprueba sus SHA-256 frente al commit `68b9bb7`).

### Integridad del manifiesto y finales de línea (`build(git)`)
- **Problema:** en la copia recibida 0/33 SHA-256 coincidían con `evidencias/MANIFIESTO.json`; tras normalizar CRLF a LF, o leyendo los blobs del commit, coincidían 33/33. Causa: `core.autocrlf=true` en Windows convirtió los finales de línea al extraer los archivos. Las diferencias se limitan a los finales de línea; no se encontró otra alteración del contenido.
- **Cambio:** `.gitattributes` (LF para el código y la documentación, `-text` para `evidencias/`, binarios marcados).
- **Verificación:** clon en Windows con `core.autocrlf=true` global y manifiesto 33/33; mismo resultado tras comprimir y descomprimir el ZIP final.

### Scripts complementarios (`fix(scripts)`)
- `generar_evidencias.mjs` y `mutacion.mjs`: `fileURLToPath` en lugar de `new URL(...).pathname`, que producía `C:\C:\...` en Windows y `%20` en carpetas con espacios. Verificado en Windows (carpeta con espacios y «ñ») y en Linux con Node 24.
- `generar_evidencias.mjs`: exige `--confirmar` antes de borrar `evidencias/`, registra el identificador de sesión y ejecuta el verificador al final.
- `mutacion.mjs`: reporter TAP explícito, normalización LF del código, cada sustitución debe aparecer exactamente una vez, línea base sin mutar obligatoria (39/39 y 0 errores adicionales), estados ELIMINADO, SOBREVIVE, EQUIVALENTE, NO_APLICADO y ERROR_EJECUCION, comprobación de códigos de salida y directorios temporales aislados que ya no escriben en `salidas/`. Verificado con el código en CRLF (12 mutantes aplicados) y con pruebas base rotas (se detiene con código 2).
- `evidencias_adicionales.mjs`: guarda el identificador de sesión y la procedencia de cada caso (`sesion` o `sintetica`) en lugar de la ruta absoluta del equipo de generación.
- `verificar_evidencias.mjs` (nuevo): verifica manifiesto, archivos originales, firmas, quórum, raíces, checkpoint, inclusión, cuatro copias, ambos lotes, secretos en todos los archivos y en el historial Git, y la coherencia del informe. Verificado también con casos negativos (byte alterado, archivo extra o faltante, CRLF, original modificado, `.env`, clave PEM simulada).

### Evidencias (`chore(evidencias)`)
- Sesión regenerada con Node.js v24.23.0 (imagen oficial `node:24-bookworm-slim`): `e0fa9c260d7ead2d`. Resultados: 29/29, 39/39, 51/51, mutación 11/12 (11/11 no equivalentes, MU09 equivalente).

### Documentación (`docs`)
- `docs/INFORME.md`: valores de la nueva sesión, procedencia de cada ejecución, interpretación del quórum (votos incompatibles y bifurcaciones), distinción de integridad, inclusión, autoría, aprobación, consenso, independencia, veracidad y confidencialidad, figuras en SVG e inconsistencias corregidas.
- `README.md`: la entrega final y sus comandos al inicio; instrucciones originales conservadas como anexo.
- `docs/MATRIZ_TRAZABILIDAD.md` actualizada.
- Se retiraron de la entrega los materiales de consulta interna del grupo `docs/MATRIZ_RUBRICA.md` y `docs/HISTORIAL_GIT.txt`; los cambios constan en este archivo.
- `docs/INFORME.docx` y `docs/INFORME.pdf` se añadieron y después se retiraron de la entrega: el docente solicita el informe en `docs/INFORME.md`, que queda como única versión del informe en el repositorio.

### Validación final del ZIP (`fix(mutacion)`)
- Al ejecutar el procedimiento completo sobre el ZIP descomprimido en una carpeta con espacios, montada en un contenedor `node:24-bookworm-slim`, `mutacion.mjs` se interrumpió una vez con `ENOENT` al copiar `salidas/` a un directorio temporal; en dos ejecuciones posteriores no se repitió. Es un fallo de E/S de la carpeta montada, no de las pruebas.
- Corrección: el repositorio y `salidas/` se copian una sola vez a una plantilla local y cada mutante parte de ella; cualquier excepción de infraestructura se registra como ERROR_EJECUCION y nunca como mutante eliminado. Verificado con tres ejecuciones consecutivas en la misma carpeta: 11/12 (MU09 equivalente), código 0 y sin directorios temporales residuales.
- Las evidencias de la sesión `e0fa9c260d7ead2d` no se regeneraron: su `mutacion.json` lo produjo la versión anterior del script, con el mismo resultado.

## 2026-12-05

### Línea base
- Estado inicial verificado sin modificaciones: `diagnostico.mjs` correcto (Node 24.22.3), 10/10 pruebas base, 0/29 comprobaciones (29 pendientes), coincidente con `docs/VERIFICACION.md`.

### Implementación (`feat(actividad)`)
- `src/actividad.mjs`: implementadas las seis funciones conservando nombres, parámetros y tipos de retorno.
  - Verificación por grupos: E 5/5, F 4/4, M 3/3, Q 7/7, C 6/6, R 4/4; total 29/29; `node --test test/*.test.mjs` 39/39.
- No se modificaron `src/core.mjs`, `src/entorno.mjs`, `src/casos_prueba.mjs`, `datos/caso.json` ni `test/`.

### Evidencias complementarias (`test(evidencias)`)
- `scripts/evidencias_adicionales.mjs` (nuevo): 51 casos sobre las evidencias de la misma sesión. **Motivo:** las pruebas oficiales no cubren cantidad 0, huellas inconsistentes, voto real de otro bloque, sustitución del checkpoint/registro ni la diferencia integridad-veracidad. Se ubicó en `scripts/` y no en `test/` para no alterar el criterio oficial de 39 pruebas.
- `scripts/mutacion.mjs` (nuevo): 12 mutantes; 11 eliminados, MU09 equivalente.
- `scripts/generar_evidencias.mjs` (nuevo): ejecución reproducible de una sesión completa, salidas de consola con el comando, manifiesto SHA-256 y control de secretos.
- **Corrección:** el filtro de copia de `mutacion.mjs` excluía por subcadena `/evidencias` y omitía `scripts/evidencias_adicionales.mjs`, por lo que ningún mutante registraba fallas adicionales. Se cambió a exclusión de carpetas de nivel superior. Verificado: MU01 y MU06 pasaron de "SOBREVIVE" a "ELIMINADO".

### Documentación y evidencias (`docs(informe)`)
- `docs/INFORME.md`: informe técnico completo.
- `docs/MATRIZ_TRAZABILIDAD.md` (nuevo): requisito → función → prueba → evidencia.
- `README.md`: sección "Entrega" con requisitos, comandos y estructura (se conserva el contenido original).
- `evidencias/` (nuevo): 33 archivos de una misma ejecución, incluido `MANIFIESTO.json`.
