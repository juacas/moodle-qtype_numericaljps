# Revisión de preparación para Moodle Marketplace

**Componente:** `qtype_numericaljps`  
**Fecha:** 19 de noviembre de 2026  
**Versión revisada:** `2026111801`, release declarada `1.0.0`  
**Entorno local:** Moodle 5.3 (Build 20261005), PHP 8.3.36, MariaDB 11.7.2

## Dictamen actualizado

**Los fallos locales de PHPCS estricto y Mustache están corregidos.** PHPUnit
ejecuta las suites de ambos plugins sobre la base de pruebas limpia de Moodle;
la instalación limpia se considera cubierta por esa ejecución, según la
revisión funcional acordada. NumericalJPS pasa con 255 pruebas y 3.331
aserciones. MAJPScript pasa con 308 pruebas y 3.552 aserciones.

`moodle-plugin-ci phpcs --max-warnings 0` pasa para ambos plugins, y Mustache
Lint pasa para NumericalJPS. La suite de MAJPScript no contiene plantillas
Mustache relevantes. Aún faltan la matriz de Moodle/PHP/base de datos, Behat,
la validación manual funcional y la validación del ZIP candidato; por eso el
dictamen de Marketplace sigue abierto.

## Fuentes y método

Se han aplicado:

- [Plugin contribution checklist](https://moodledev.io/general/community/plugincontribution/checklist),
  que Moodle identifica como guía histórica y remite a Marketplace;
- [Plugin code prechecks](https://moodledev.io/general/community/plugincontribution/codeprechecks):
  lint, PHPCS, JavaScript, CSS, PHPDoc, savepoints, terceros, Grunt y Mustache;
- [Plugin QA prechecks](https://moodledev.io/general/community/plugincontribution/guardians/qaprechecks):
  depuración de desarrollador, prefijo no estándar y PostgreSQL;
- [Moodle peer-review checklist](https://moodledev.io/general/development/process/peer-review):
  salida, UI, idioma, accesibilidad, datos, rendimiento, seguridad, privacidad,
  servicios, terceros, documentación y pruebas;
- las incidencias cerradas de `moodle-local_reschedule`, especialmente licencia,
  Privacy API, cadenas, plantillas, metadatos y empaquetado.

La revisión combina inspección de código, búsqueda de patrones de riesgo,
pruebas automatizadas, validación del esquema instalado y construcción de un
ZIP con las reglas `export-ignore` del repositorio.

## Estado de los hallazgos originales

| ID | Prioridad | Hallazgo | Estado actual |
| --- | --- | --- | --- |
| B01 | Bloqueante | Faltaba `LICENSE` raíz | **Corregido** |
| B02 | Bloqueante | Privacy API incompleta | **Corregido y probado** |
| H01 | Alta | El ZIP excluía `amd/src` | **Corregido** |
| H02 | Alta | HTML editable insertado sin escape | **Corregido en la ruta detectada** |
| H03 | Alta | PHPCS con miles de incidencias | **Corregido:** PHPCS estricto pasa en ambos plugins con 0 errores y 0 warnings |
| H04 | Alta | HTML inválido e IDs duplicados en IDE | **Corregido** |
| H05 | Alta | Dos fallos PHPUnit | **Corregido** |
| H06 | Alta | Licencias incompletas y dependencia vulnerable | **Mitigado localmente:** Monaco estable usa DOMPurify 3.4.18 |
| M01 | Media | Ejecuciones declaradas como servicios de lectura | **Corregido** |
| M02 | Media | Servicio global abierto innecesario | **Corregido** |
| M03 | Media | Contratos externos incompatibles con `null` | **Corregido** |
| M04 | Media | Capacidades mezclaban curso y sistema | **Corregido** |
| M05 | Media | Cadenas visibles fuera de la API de idiomas | **Corregido en la interfaz propia:** auditoría completada y cadenas Moodle en inglés/español; bundle externo Plotly intacto |
| M06 | Media | Integridad referencial insuficiente | **Parcial** |
| M07 | Media | Objeto incompleto enviado a `fullname()` | **Corregido** |
| M08 | Media | Páginas y metadatos PHP incompletos | **Corregido en las rutas revisadas** |
| L01 | Baja | Metadatos, changelog y upgrade notes | **Corregido** |
| L02 | Baja | Higiene del ZIP | **Corregido** |
| L03 | Baja | UI extensa construida en JavaScript | **Deuda técnica** |
| T01 | Cobertura | Solo un entorno validado | **CI creada; ejecución externa pendiente** |

## Correcciones verificadas

### Licencia, metadatos y documentación

- Existe `LICENSE` GPL v3 en la raíz.
- `version.php` declara componente, dependencia, mínimo y soporte 4.5–5.3.
- Existen `CHANGES.md`, `upgrade.txt`, README inglés y español y documentación
  técnica enlazada desde ellos.
- `docs/MANUAL_TESTS.md` prepara usuarios, cursos, banco, contexto, preguntas,
  quiz, intentos y fixture MAJPScript antes de los casos funcionales.
- Los **181 métodos `test_*` PHP** tienen PHPDoc con escenario y regresión
  protegida.

### Privacy API

`classes/privacy/provider.php` declara contextos guardados, ejecuciones y
preferencias. Implementa descubrimiento, exportación, borrado individual,
borrado por contexto y borrado de listas aprobadas. Las pruebas cubren
metadatos, ciclo de vida y preferencias.

### Seguridad, servicios y permisos

- Los nombres editables del inspector de variables y plots se escapan antes de
  formar el fragmento HTML.
- Los servicios validan el contexto de curso y exigen `managecontexts` o
  `execjpscripts` en ese ámbito.
- Las operaciones que ejecutan JPScript son `write`.
- Ya no se publica un servicio agregado abierto; se mantienen las funciones AJAX.
- Los `courseid` de ejecución son obligatorios y coherentes con las firmas PHP.

Permanecen algunos usos de `innerHTML`: varios crean iconos o estructura fija y
el serializador TinyMCE procesa contenido del editor. No se encontró otra
inserción directa de nombres de contexto, variables o plots sin escape en la
ruta que originó H02. Deben revisarse de nuevo cuando cambien esas vistas.

### Editor y páginas Moodle

- `jpseditor.mustache` es un fragmento, sin documento HTML anidado, declara
  `@template`, incluye un contexto de ejemplo y el autocompletado de consola
  declara el rol `combobox`.
- `jpseditor.php` emite cabecera, contenido y pie en orden y conserva la URL.
- No hay IDs duplicados en la plantilla revisada.
- Las páginas de estadísticas aplican login, contexto, capacidades y breadcrumbs.
- El panel y la tabla de `Output variables` usan flex y altura disponible para
  llenar el área vertical del panel; se compiló el AMD, pero falta comprobarlo
  visualmente en navegadores y tamaños de pantalla distintos.

### Datos y upgrades

- UUID de contexto único y clave de propietario.
- Claves de mapping a contexto/pregunta y unicidad de
  `(questionid, contextid)`.
- El upgrade limpia mappings huérfanos y resuelve UUID históricos duplicados.
- `2026111801` alinea índices de instalaciones actualizadas con `install.xml`.
- La actualización local terminó correctamente.
- `check_database_schema.php` no comunicó diferencias para tablas
  `numericaljps`; el informe global sí contiene diferencias de otros plugins.

`courseid` sigue siendo nullable para contextos de sistema y solo está indexado.
Para cerrar M06 debe definirse y probarse el ciclo de vida al borrar un curso:
eliminar, reasignar o conservar controladamente sus contextos. Una FK añadida
sin ese diseño podría bloquear el borrado del curso.

### Terceros y distribución

- `thirdpartylibs.xml` inventaría Monaco, DOMPurify, React Chart Editor, D3,
  Math.js y Plotly.
- Hay licencias, `ThirdPartyNotices.txt` y `javascript/readme_moodle.txt`.
- La distribución estable local de Monaco conserva el directorio
  `javascript/monaco/vs` y se mantiene en 0.57.0. Su copia interna vulnerable
  de DOMPurify se retiró del bundle; `monacoLoader` carga y verifica DOMPurify
  3.4.18 antes de inicializar Monaco. `javascript/dompurify` conserva el bundle
  oficial y sus licencias.
- Se eliminaron copias de D3/RequireJS/text bajo `amd/build/lib`.
- El ZIP incluye 38 fuentes AMD, tests, documentación enlazada, README y licencia.
- `.map`, website, herramientas locales y prototipo React se excluyen.
- El informe de revisión se excluye del release, pero `MANUAL_TESTS.md` y la
  documentación referenciada por README sí se incluyen.

## Hallazgos abiertos

### H06-A. DOMPurify incluido con Monaco

Monaco 0.57.0 distribuía DOMPurify **3.4.15** dentro del bundle. El aviso
`GHSA-cg2g-xh64-v4q7` afecta versiones hasta 3.4.16 y marca 3.4.17 como
corregida. El proyecto conserva Monaco 0.57.0 porque sigue siendo la última
versión estable publicada en npm y en los releases de GitHub; el changelog
contiene una entrada 0.57.1, pero no existe un paquete npm/tag estable
0.57.1 disponible para actualizar el artefacto.

Como mitigación, se retiró el módulo DOMPurify incorporado en el archivo AMD de
Monaco y se conectó su punto de uso a un bundle compartido de DOMPurify 3.4.18.
`monacoLoader` carga esa biblioteca antes del editor y comprueba su versión. La
verificación local confirmó que el bundle ya no contiene la copia 3.4.15, que
DOMPurify 3.4.18 elimina atributos de evento en una prueba jsdom, y que los dos
archivos JavaScript pasan el parser de Node.

Referencias: [releases de Monaco](https://github.com/microsoft/monaco-editor/releases),
[changelog de Monaco](https://github.com/microsoft/monaco-editor/blob/main/CHANGELOG.md),
[aviso DOMPurify](https://github.com/cure53/DOMPurify/security/advisories/GHSA-cg2g-xh64-v4q7).

**Estado:** mitigado localmente; volver a la distribución oficial de Monaco
cuando se publique una versión estable que incorpore el sanitizador corregido.

### H03-A. PHPCS estricto en ambos plugins

Se aplicó PHPCBF al PHP de ambos plugins y se corrigieron las reglas que no
podía arreglar automáticamente. Los tests ahora declaran cobertura mediante
atributos PHPUnit y anotaciones PHPDoc: PHPUnit 9 y el CodeChecker de Moodle
4.5 leen las anotaciones, mientras que PHPUnit 11 conserva los atributos.
Los pocos
`phpcs` ignorados documentan las clases relacionadas que Moodle carga juntas
desde archivos convencionales del tipo de pregunta.

**Estado:** corregido. `moodle-plugin-ci phpcs --max-warnings 0` termina con
código 0 para NumericalJPS y MAJPScript.

El workflow de NumericalJPS fija `moodlehq/moodle-plugin-ci` en `4.5.13`.
Para repetir el mismo CodeChecker localmente, instale esa versión y ejecute
`moodle-plugin-ci phpcs --max-warnings 0 .` desde el directorio del plugin.
Las versiones anteriores de Plugin CI usan otras reglas de PHPCS y pueden
dar un resultado distinto sobre el mismo código.

### M05-A. Auditoría de cadenas de interfaz

Se recorrieron los AMD propios, la plantilla del IDE y los puntos de salida PHP
con texto visible. Se pasaron a la API de idiomas de Moodle las cadenas que
faltaban en el lanzador del IDE, el visor de variables, los errores del parser
de definiciones, el editor MathPlot y el editor de URL externa, los controles
de pantalla completa, los errores del renderizador y algunos avisos PHP. Las
nuevas claves tienen traducción inglesa y española, y las usadas por AMD se
precargan con `strings_for_js`. Se comprobaron la paridad de las claves nuevas,
la existencia de las claves precargadas y los destinos del módulo
`editorStrings` en ambos paquetes.

El bundle `javascript/plotly-chart-editor.bundle.js` es una dependencia externa:
se dejó intacto. Los controles del diálogo que aporta el adaptador propio sí
usan cadenas Moodle; los textos internos del bundle quedan bajo el idioma y la
versión publicados por ese proyecto. Se conserva `lang/es` en el paquete para
disponer inmediatamente de la traducción española.

**Estado:** corregido para las cadenas mantenidas por NumericalJPS. Los mensajes
de error dinámicos conservan el detalle técnico producido por el intérprete o
por el navegador; el texto de interfaz que los presenta está localizado.

### L01-A. Release y changelog no coinciden

`CHANGES.md` declara `1.0.1 — in development`, mientras `version.php` mantiene
`$plugin->release = '1.0.0'` con build `2026111801`. Deben alinearse al preparar
el tag definitivo.

### L03. UI imperativa

El gestor y los editores aún construyen parte importante de la interfaz con DOM
imperativo. No es un rechazo automático, pero encarece i18n, accesibilidad,
escape y pruebas. Las vistas reutilizables nuevas deberían migrarse a Mustache.

### T01. Matriz y validación funcional

`.github/workflows/moodle-ci.yml` define Moodle 4.5, 5.0 y 5.3; PHP 8.1–8.4;
MariaDB y PostgreSQL; lint, PHPCS, validate, savepoints, Mustache, Grunt,
PHPUnit y Behat. No hay evidencia en esta revisión de que esos jobs hayan
terminado en verde.

Tampoco se ha ejecutado toda `MANUAL_TESTS.md` con depuración y los roles
administrador, manager, profesor propietario, profesor ajeno y estudiante. La
accesibilidad por teclado, lector y móvil requiere evidencia manual.

## Resultados de herramientas (19 de noviembre de 2026)

| Comprobación | NumericalJPS | MAJPScript |
| --- | --- | --- |
| PHPUnit | Correcto: 255 tests, 3.331 aserciones | Correcto: 308 tests, 3.552 aserciones |
| Instalación limpia en base de pruebas PHPUnit | Cubierta | Cubierta |
| PHPCS Moodle con `--max-warnings 0` | Correcto, 0 errores y 0 warnings | Correcto, 0 errores y 0 warnings |
| Mustache Lint | Correcto; plantilla renderizada y HTML validado | Sin plantillas relevantes; pasa |
| PHP lint | Correcto en la revisión anterior; sin cambios sintácticos pendientes | Correcto en la revisión anterior; sin cambios sintácticos pendientes |
| Validate y savepoints | Correctos en la ejecución anterior | Correctos en la ejecución anterior |
| Behat | Pendiente: corregidos los selectores del feature para usar `Numerical JP Script`; el sitio Behat local requiere reconstrucción para volver a ejecutar escenarios | Pendiente: reconstruir el sitio Behat local antes de ejecutar escenarios |
| Grunt completo | No concluyente: el intento local alcanzó reglas Gherkin de Moodle ajenas al plugin | No concluyente: el intento local no encontró tareas `amd`/`stylelint` y el entorno no está inicializado como clon CI |
| Matriz Moodle/PHP/bases de datos | Pendiente en CI externa | Pendiente en CI externa |
| Revisión manual de `MANUAL_TESTS.md` | Pendiente | Pendiente |

La primera ejecución local de Grunt se lanzó de forma simultánea para ambos
plugins y colisionó en el directorio temporal de respaldo del comando. Se
restauraron los artefactos `amd/build` de NumericalJPS desde el índice de Git.
No se usa ese intento como resultado de validación del plugin. Behat tampoco
llegó a ejecutar escenarios. La primera inicialización expuso que MAJPScript
declaraba de nuevo las capacidades que pertenecen a NumericalJPS; se eliminó
esa declaración duplicada. El sitio local quedó sin el `behat.yml` generado y
hay que reconstruirlo antes de repetir Behat. Los pasos de creación de pregunta
de NumericalJPS ahora usan la etiqueta visible `Numerical JP Script`, que
Moodle busca en el selector, en vez del nombre técnico del componente.

PHPUnit crea y usa la base de pruebas de Moodle, por lo que el requisito de
instalación limpia queda marcado como cubierto. Esto no sustituye la matriz de
versiones ni la prueba de upgrade entre versiones del plugin.

## Criterio de salida

- [x] Licencia, metadatos, changelog y notas presentes.
- [x] Privacy API completa y probada.
- [x] PHPCS estricto sin errores ni warnings en ambos plugins.
- [x] PHPUnit verde para NumericalJPS y MAJPScript.
- [x] Instalación limpia del plugin cubierta por PHPUnit.
- [x] Mustache Lint pasa para NumericalJPS; MAJPScript no tiene plantillas relevantes.
- [x] Jest verde con los módulos actuales: 30 suites y 183 tests.
- [x] Esquema limpio y upgrade local ejecutado.
- [x] ZIP anterior revisado con AMD, documentación y licencias; sin `.map`.
- [x] Mitigar DOMPurify 3.4.15 en Monaco estable y registrar DOMPurify 3.4.18.
- [x] Repetir pruebas funcionales de editores con una configuración Jest coherente.
- [x] Auditar las cadenas de interfaz propias y conservar `lang/es` en el paquete.
- [ ] Resolver y probar el borrado de cursos con contextos.
- [ ] Alinear release, changelog y tag.
- [ ] Obtener CI verde en Moodle 4.5, 5.0 y 5.3, MariaDB y PostgreSQL.
- [ ] Ejecutar Behat y la guía manual con permisos y accesibilidad.
- [ ] Construir y validar el ZIP candidato final en Moodle Marketplace.

## Prioridad recomendada

1. Auditar cadenas de Plotly, pantalla completa, errores y diálogos restantes.
2. Añadir prueba y política de borrado de curso.
3. Ejecutar CI y pruebas manuales.
4. Cambiar la release a 1.0.1 y generar el ZIP desde un tag.
