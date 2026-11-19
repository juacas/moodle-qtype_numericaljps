# Numerical JPS (`qtype_numericaljps`)

**Idiomas:** [English](README.md) · Español

**JPScript — JavaScript for Problem Scripting.** Un lenguaje de scripting similar a JavaScript, interpretado de forma segura en PHP para generar preguntas paramétricas de Moodle.

Tipo de pregunta numérica para Moodle que ejecuta un programa **JPScript** al iniciar cada intento. El programa recibe variables de entrada y produce variables que se pueden insertar en el enunciado, las respuestas, la retroalimentación y las pistas. También puede definir gráficos interactivos. La calificación sigue el modelo de la pregunta numérica: respuestas con fracción, tolerancia y, opcionalmente, unidades.

Hay una presentación mucho más visual del proyecto y con ejemplos de uso en el sitio web del proyecto. El sitio web del proyecto es [https://juacas.github.io/moodle-qtype_numericaljps](https://juacas.github.io/moodle-qtype_numericaljps).

Esta documentación describe el código del plugin. El [README antiguo de JPScripter](https://github.com/juacas/JPScripter) corresponde al intérprete independiente y contiene sintaxis y funciones que han cambiado.

### Uso para otros módulos

Los demás componentes Moodle pueden integrar los contextos JPScript mediante la [API compartida de contextos JPScript](docs/context-api.md), sin acceder directamente a sus tablas ni a las clases internas de persistencia. La [arquitectura del snapshot de intento](docs/attempt-snapshot-architecture.md) explica el cambio estructural de `e479200`, su integración con majpscript y los acoplamientos que aún permanecen.

## Instalación y uso en Moodle

El plugin reside en `question/type/numericaljps`. Requiere una versión de Moodle igual o posterior a la indicada en [`version.php`](version.php) y el tipo de pregunta `qtype_numerical`. Tras instalarlo o actualizarlo, complete la actualización de la base de datos de Moodle.

Para crear una pregunta:

1. Añada una pregunta **Numerical JPS** en el banco de preguntas.
2. En **Contexto JPScript**, la tarjeta muestra el contexto elegido para la pregunta, sus estadísticas y enlaces a usos y plots; **Editar** abre su IDE. **Gestionar contextos** abre la colección personal: permite crear otro contexto, buscar por nombre o descripción, ordenar la tabla, cambiar a tarjetas, consultar usos y plots, editar la descripción y seleccionar un contexto. El contexto de la pregunta aparece destacado. Cada contexto conserva un UUID para reutilizarlo entre plataformas y un número de versión. No se puede borrar mientras alguna pregunta lo referencie. También se puede guardar una copia desde el IDE. Tras actualizar los archivos del plugin, ejecute la actualización de Moodle para registrar los servicios AJAX nuevos antes de usar el gestor.
3. Abra el editor, escriba el script, prepare las variables de entrada, ejecútelo y guarde el contexto.
4. Escriba el enunciado y las respuestas numéricas. Use `[nombre]` para insertar el valor de una variable de salida. Defina para cada respuesta la calificación y la tolerancia; configure las unidades si procede.
5. Previsualice la pregunta para comprobar tanto la sustitución de variables como la calificación.

El script se ejecuta en el servidor al comenzar el intento. Sus variables de salida y las definiciones de gráficos quedan guardadas en el estado del intento y se recuperan al volver a mostrar la pregunta. Los valores se sustituyen en el enunciado, la retroalimentación general, las respuestas, la retroalimentación de cada respuesta y las pistas. Un array se presenta como tabla cuando se inserta con `[nombre]`; también se pueden usar rutas como `[objeto.propiedad]`.

Guardar conserva el UUID e incrementa la versión del contexto compartido. Todas las preguntas vinculadas usarán la actualización al iniciar nuevos intentos. Si el contexto aparece en más de una definición de pregunta o en más de un uso en actividades, el IDE muestra un aviso que permite guardar. Los intentos ya iniciados conservan sus variables y plots guardados. Los recuentos de referencias impiden el borrado, pero permiten modificar el script, los plots, el nombre y la descripción.

El icono **Descargar** de cada tarjeta o fila exporta el contexto completo en JSON: UUID, nombre, descripción, versión, fechas, script, variables de entrada y salida, adjuntos, plots y datos de la última ejecución. El icono **Cargar** del gestor permite importar ese JSON usando la validación de `jpscontext`, sin ejecutar el script. Un UUID nuevo crea un contexto local con versión 1; si ya pertenece a la colección del usuario, se solicita confirmación y se guarda una nueva versión del mismo contexto. Si pertenece a otro usuario, se avisa y se ofrece importar una copia con un UUID nuevo y propio. El identificador de base de datos del archivo se ignora.

El icono **Cargar** de cada contexto (también en la tarjeta de la pregunta) sustituye, tras confirmación, todo su contenido por el JSON seleccionado, incluso si procede de otra persona: nombre, descripción, script, variables, adjuntos, plots y datos de ejecución. Conserva el UUID de destino y las preguntas vinculadas. El identificador, la versión y las fechas locales se gestionan mediante la API: la versión se incrementa y se mantiene la fecha de creación. No se pueden reemplazar contextos de otro usuario.

Antes de sustituir un contexto, el diálogo de revisión explica la operación y muestra el aviso sobre las preguntas que lo comparten. A la derecha compara el JPScript actual y el importado con Monaco; a la izquierda indica los adjuntos y plots añadidos, eliminados o modificados, incluidos los plots antiguos de `output_vars.plotdefs`. Solo se guarda al confirmar el diálogo.

En los ajustes de **Numerical JPS**, el administrador puede limitar cada ejecución por pasos (`10000`, valor predeterminado) o por tiempo (`500ms`, `2s`). El cronómetro comienza en el primer paso del script. Al superar el límite se informa de un error de ejecución.

Ejemplo mínimo:

```jps
base = 6;
altura = 4;
area = base * altura;
```

Enunciado: `Calcula el área de un rectángulo de base [base] y altura [altura].` Respuesta correcta: `[area]`. En cada intento, Moodle sustituye esos marcadores por los valores calculados. El resultado se evalúa con las reglas de tolerancia y unidades de la pregunta.

La tolerancia de una respuesta puede ser nominal (`0.1`), relativa (`5%`) o geométrica (`5g`). Las unidades son opcionales y, según la configuración de la pregunta, pueden introducirse junto al número o elegirse en un control separado; se pueden aplicar penalizaciones por unidad incorrecta.

### Expresiones en respuestas del estudiante

La opción **Permitir expresiones en las respuestas** permite anteponer `=`. Por ejemplo, `=2*pi` se evalúa antes de la calificación numérica. MAJPScript aplica la misma opción a sus campos numéricos y de texto corto. Las respuestas sin `=` conservan su significado actual, incluido el procesamiento de unidades y multiplicadores de Moodle.

Las expresiones no pueden acceder a variables del contexto ni contener asignaciones, instrucciones de control, arrays u objetos. Se limitan a una expresión escalar, 250 caracteres, 100 pasos del intérprete y 250 caracteres generados. No están disponibles las funciones que acceden al contexto, alteran la ejecución, dependen del tiempo o del azar, o devuelven colecciones.

### Variables automáticas del intento

Al ejecutar la pregunta se añaden a las variables de entrada `attemptstepid`, `questionid` y `attemptid`. Si se conoce el usuario, también se añaden `userid`, `firstname` y `lastname`. En el IDE, los identificadores de intento y pregunta toman el valor `0` cuando no existe un intento. Son datos de entrada; el script puede calcular otras variables a partir de ellos.

Para que los valores aleatorios sean reproducibles para cada usuario y cada intento, inicializa el generador con `userid` y `attemptid` antes de llamar a `random`. No uses `attemptstepid` como semilla: cambia en cada paso de respuesta.

```jps
seedRandom(userid + attemptid);
test_var = random();
```

## IDE de JPScript

El editor se abre desde el selector de contextos de la pregunta y dispone de:

| Zona | Función |
| --- | --- |
| Barra superior | Nombre del contexto, UUID, guardar, guardar como copia, salir, cargar el ejemplo y cambiar el tema. |
| Script | Editor Monaco con resaltado, autocompletado, comprobación de sintaxis y lista de errores. `▶` ejecuta el script. |
| Input Variables | Añadir, modificar y borrar variables que se pasarán al script. Una fila sin nombre impide la ejecución. |
| Output Variables | Inspeccionar el resultado de la última ejecución, incluidos arrays y objetos. |
| Plots | Crear gráficos MathPlot o Plotly, cambiar su identificador con doble clic y abrir el editor visual o el código JSON de cada gráfico. Cada gráfico tiene un botón de borrado. |
| Console (print) | Ver `print()`, errores y resumen de ejecución; ejecutar un comando breve y consultar el historial con ↑/↓. |

Al pulsar `▶`, el IDE valida el código y lo envía al intérprete PHP del servidor. El resumen indica pasos, posición y resultado de la ejecución. Las variables de salida y los gráficos se actualizan tras ejecutar. La consola permite conservar o limpiar su contenido entre ejecuciones. Su línea de comandos sugiere funciones y variables disponibles mientras se escribe; `↑` y `↓` recorren las sugerencias, `Tab` o `Enter` insertan la seleccionada y `Esc` cierra la lista. Sin la lista abierta, `Enter` ejecuta el comando. La salida sigue automáticamente el final de la consola si esta ya estaba allí; si se ha desplazado hacia arriba, conserva la posición. El comando de consola se ejecuta con las variables disponibles como contexto, pero sirve para explorar: no reemplaza el script guardado.

Se pueden marcar puntos de interrupción en el margen del editor. `⏭` continúa hasta el siguiente punto y `⏹` termina la sesión de depuración. **Ejecutar y guardar son acciones distintas**: compruebe el resultado y guarde el contexto antes de cerrar.

## Paquete de referencia para IA

El skill y las referencias autocontenidas para asistentes de IA están en [`docs/ai/README.md`](docs/ai/README.md). Incluyen una referencia del lenguaje generada desde este README, catálogos builtin derivados de los paquetes instalados y ejemplos completos de JPScript, plots, adjuntos y preguntas majpscript.

## Referencia de JPScript

JPScript significa **JavaScript for Problem Scripting**. Es un lenguaje similar a JavaScript, pero tiene su propio analizador e intérprete seguro en PHP. Las sentencias simples terminan en `;`. Las funciones y los bloques de control usan `{ ... }`. Los nombres de variables empiezan con una letra o `_` y pueden contener dígitos.

### Valores, comentarios y expresiones

```jps
// Comentario de una línea; también se admite # hasta el final de línea.
texto = "hola";       // También se admiten comillas simples.
activo = true;
inactivo = false;
entero = 12;
decimal = 1.2E-3;
imaginario = 2.5i;
complejo = 2+3i;
circulo = pi * 2;    // También: π. La constante e está disponible.
```

Hay números reales y complejos, cadenas, booleanos, arrays y objetos. El operador `+` suma números o concatena cadenas. Se admiten `+`, `-`, `*`, `/`, `==`, `!=`, `<`, `<=`, `>` y `>=`, además de `!`, `&&` y `||`. Los paréntesis cambian la precedencia. Para modificar variables, propiedades o elementos de un array se pueden usar `=`, `+=`, `-=`, `++` y `--`.

Los arrays usan `[]`; los objetos usan `{clave: valor}`. El `:` solo define miembros dentro de un objeto: fuera de él se usa `=` para asignar. Los accesos se pueden encadenar.

```jps
numeros = [2, 4, 6];
persona = {nombre: "Ana", notas: [7, 8]};
primera = numeros[0];
ultima = persona.notas[1];
persona.notas[0] = 9;
```

Los índices de arrays empiezan en cero. Tanto un vector plano como una matriz de una sola fila o una sola columna permiten acceder directamente a sus elementos con un índice:

```jps
fila = [[3, 45, "e"]];
columna = [[3], [45], ["e"]];
a = fila[1];       // 45
b = columna[1];    // 45
c = fila[0][1];    // 45; también se admite el acceso matricial explícito
```

En una matriz con varias filas y columnas, `matriz[i]` devuelve la fila `i` y `matriz[i][j]` la celda. Un índice fuera de rango produce un error de ejecución; una celda existente cuyo valor sea `null` conserva ese valor.

### Control de flujo y funciones propias

```jps
if (primera > 0) {
    print("positivo");
} else {
    print("cero o negativo");
}

for (j = 0; j < 3; j++) {
    print(j);
}

foreach (numeros as valor) {
    print(valor);
}

while (primera < 5) {
    primera++;
}

func doble(x) {
    return x * 2;
}
resultado = doble(4);
```

`func` y `function` son equivalentes. Las funciones tienen variables locales; dentro de una función, `global nombre;` permite modificar una variable global. `unset nombre;` elimina una variable global. Los bucles están sujetos a un límite de pasos para detener ejecuciones interminables.

`var temporal = expresión;` declara una variable utilizable durante la ejecución que no aparecerá en `outputvars` al terminar. También se admite `var temporal;`, con valor inicial `null`, para asignarla después. Puede reutilizarse en cálculos y asignaciones posteriores: `var base = 10 - 5; resultado = base * 2;` exporta `resultado = 10`, pero no `base`. El descarte de variables `var` también se aplica cuando la ejecución termina por `halt` o por error. Dentro de una función, `var` crea una variable local, igual que las demás asignaciones locales.

### Funciones disponibles

Los números de JPScript se representan con `Complex`. El intérprete convierte automáticamente los `int` y `float` de las variables de entrada y de los resultados de funciones PHP, también dentro de arrays anidados. Conserva las claves, las cadenas numéricas, los booleanos y `null`. Al llamar a una función PHP con parámetros `int` o `float`, convierte de nuevo los valores reales al tipo requerido; un valor con parte imaginaria no puede convertirse a real. Estas reglas se centralizan en `JPScripter::normalizeNumbers()` y en el adaptador de llamadas PHP, documentados con PHPDoc.

Los argumentos enteros, como los de `intdiv`, `random`, el número de decimales de `round` y las longitudes de cadenas, deben ser enteros reales finitos dentro del rango admitido. Los valores fraccionarios producen error y no se truncan; utilice explícitamente `floor`, `ceil` o `round` para convertirlos. `^` y `pow` comparten las reglas de potencia real y compleja y evalúan los exponentes enteros por cuadrados. Ambos rechazan `0^0` y la potencia de cero con exponente negativo o no real. `math.pow` acepta argumentos reales y exige un resultado real.

Los nombres de esta tabla proceden del registro de funciones de [`JPScript/JPScripter.php`](JPScript/JPScripter.php). Las funciones con prefijo se llaman con punto, por ejemplo `str.upper("hola")`. El anexo al final del README detalla los parámetros y aporta un ejemplo de cada función registrada.

| Grupo | Funciones |
| --- | --- |
| Salida y control | `print(...)` escribe en la consola; `halt(mensaje)` termina; `info()` da metadatos, `info("functions")` enumera los nombres disponibles. `bp(pasos)` es una ayuda interna para los puntos de interrupción del IDE. |
| Conversión y arrays | `str(x)`, `toString(x)`, `toNumber(x)`, `array(...)`, `len(array)`, `range(inicio, fin, paso)`, `sample(array, nombreFuncion)`. |
| Matemáticas | `min(...)`, `max(...)`, `round(x, decimales)`, `intdiv(a,b)`, `floor(x)`, `ceil(x)`, `abs(x)`, `abs2(x)`, `arg(x)`, `real(x)`, `imag(x)`, `conj(x)`, `sin(x)`, `cos(x)`, `tan(x)`, `asin(x)`, `acos(x)`, `atan(x)`, `sqrt(x)`, `sinh(x)`, `cosh(x)`, `tanh(x)`, `pow(a,b)`, `log(x)`, `ln(x)`, `logbase(x,base)`, `exp(x)`, `random(...)`, `seedRandom(semilla)`. |
| Lógica de bits | `bit.and(a,b)`, `bit.or(a,b)`, `bit.xor(a,b)`, `bit.not(valor)`. |
| Vectores y matrices | `vec.sum(v)`, `vec.mean(v)`, `vec.median(v)`, `vec.variance(v, muestra)`, `vec.stddev(v, muestra)`, `vec.min(v)`, `vec.max(v)`, `vec.size(datos)`, `vec.det(matriz)`, `vec.dot(a,b)`, `vec.cross(x,y)`, `vec.flip(v)`, `vec.transpose(v)`, `vec.select(datos,rows,cols)`, `toPoints(xs,ys)`, `fromPoints(puntos)`. |
| Adjuntos (`data.`) | `load(nombre, omitirCabecera)`, `column(matriz, índice)` (**Caducada**), `attribute(array, ruta)`, `loadNumber(nombre, columna, omitirCabecera)`, `loadTimes(nombreCsv, columna, formato, omitirCabecera)`, `loadAttribute(nombre, ruta)`, `parseTimes(textos, formato, zonaHoraria)`. |
| Cadenas (`str.`) | `len`, `strpos`, `stripos`, `strrpos`, `substr`, `lower`, `upper`, `trim`, `ltrim`, `rtrim`, `explode`, `implode`, `join`, `replace`, `repeat`, `split`, `strcmp`, `strncmp`, `strcasecmp`, `substr_count`, `chunk_split`, `printf`, `intval`, `floatval`, `val`, `is_numeric`, `number_format`. |
| Fechas (`date.`) | `date`, `time`, `getdate`, `strtotime`, `timestamp`. |
| Matemáticas PHP (`math.`) | `intdiv`, `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `sqrt`, `pow`, `log`, `exp`, `abs`, `random`, `seedRandom`. |

`range()` incluye el extremo final cuando la progresión llega a él. `str.explode(separador, texto)` y `str.implode(separador, array)` siguen el orden de argumentos de PHP. Las funciones sin prefijo de números complejos operan con el tipo numérico de JPScript; el grupo `math.` expone funciones matemáticas de PHP. `sample(valores, "doble")` aplica una función indicada por su nombre a cada elemento. Para ver el catálogo efectivo en la instalación, ejecute `print(info("functions"));`. `info("functionHelp")` devuelve la signatura, descripción, ejemplo y resultado de cada función; el IDE los muestra en el autocompletado. Los resultados de operaciones aleatorias o dependientes de la hora se indican como rangos o valores variables; los ejemplos con adjuntos indican el contenido supuesto del fichero.

Las estadísticas `vec.mean`, `vec.median`, `vec.variance`, `vec.stddev`, `vec.min` y `vec.max` aceptan vectores no vacíos de números reales. `vec.variance` y `vec.stddev` usan la definición poblacional por defecto; pasar `true` como segundo argumento usa la fórmula muestral. Para CSV con una columna de fechas, `data.parseTimes(textos, formato, zonaHoraria?)` interpreta textos con tokens de formato PHP, rechaza fechas inválidas y devuelve cadenas ISO 8601 en UTC, por ejemplo `2026-10-18T22:00:00.000Z`. Con el formato `"timestamp"` convierte segundos Unix enteros a esas cadenas. `data.loadTimes(nombreCsv, columna, formato, omitirCabecera?)` aplica el mismo formato a una columna CSV indicada por ordinal desde 1. MathPlot detecta cadenas ISO 8601 en X; para tratar números como timestamps Unix en segundos se fija `axes.xType = "date"`. Plotly detecta las cadenas ISO 8601; para números se declara `layout.xaxis.type = "date"`. Las etiquetas de MathPlot se personalizan con `axes.xDateFormat` (formato D3, por defecto `%Y-%m-%d`).

`info("functions")` devuelve la lista completa de nombres registrados.

### Números complejos, vectores y matrices

Los números admiten parte imaginaria con el sufijo `i`. Se pueden combinar reales y complejos en expresiones y arrays. Las funciones matemáticas sin prefijo operan con números complejos; `real` e `imag` extraen componentes, `conj` calcula el conjugado, `abs` el módulo y `arg` el ángulo en radianes.

```jps
z = 3+4i;
suma = z + (1-2i); // 4+2i
modulo = abs(z);   // 5
parteReal = real(z); // 3
parteImaginaria = imag(z); // 4
conjugado = conj(z); // 3-4i
```

En todas las funciones `vec.*`, un vector plano `[a, b, c, d]` representa una fila de 1×4, igual que la matriz `[[a, b, c, d]]`. Una columna de 4×1 se escribe `[[a], [b], [c], [d]]`, o se obtiene con `vec.transpose([a, b, c, d])`. La transposición intercambia filas y columnas; `vec.dot` realiza el producto matricial y exige que coincidan las dimensiones internas. Un resultado de 1×1 se devuelve como escalar.

```jps
fila = [1, 2, 3];
columna = vec.transpose(fila); // [[1], [2], [3]]
producto = vec.dot(fila, columna); // 14
matriz = [[1, 2], [3, 4]];
transpuesta = vec.transpose(matriz); // [[1, 3], [2, 4]]
```

`vec.size(datos)` devuelve `[filas, columnas]`: `vec.size([1, 2, 3])` y `vec.size([[1, 2, 3]])` dan `[1, 3]`; `vec.size([[1], [2], [3]])` da `[3, 1]`. El array vacío `[]` da `[0, 0]` y `[[]]` da `[1, 0]`. Una matriz con filas de distinta longitud produce un error.

`vec.select(datos, rows, cols)` selecciona filas y columnas por sus índices, en el orden solicitado. `rows` es el segundo argumento y `cols` el tercero; cada uno acepta una lista de índices o `"*"` para todos. Ambos son opcionales y por defecto valen `"*"`. Los índices empiezan en cero y pueden repetirse. Una selección de una sola fila devuelve un vector plano; una selección de varias filas devuelve una matriz, incluso si tiene una sola columna. Así se conserva la orientación de la columna. `vec.select([a, b])` y `vec.select([[a, b]])` devuelven lo mismo.

```jps
m = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
a = vec.select(m, [2, 0], [1, 2]); // [[8, 9], [2, 3]]
b = vec.select(m, "*", [1]);       // [[2], [5], [8]]
v = vec.select([10, 20, 30], [0], [2, 0]); // [30, 10]
v2 = vec.select([[10, 20, 30]], [0], [2, 0]); // [30, 10]
```

Los índices deben ser enteros válidos; una matriz irregular produce un error.

### Gráficos

Los gráficos se guardan en la sección `plots` del contexto, separados del script. El botón **＋** del panel **Plots** ofrece MathPlot, Plotly y URL externo. El identificador es único y se cambia con doble clic en su nombre. **Editar** abre el editor visual correspondiente, **</>** abre el código JSON de la definición y **✖** borra el gráfico. Guarde el contexto para conservar los cambios. Inserte `[plot-parabola]` en el enunciado para mostrar el gráfico con identificador `parabola`.

```json
{
  "plots": {
    "parabola": {
      "engine": "mathplot",
      "definition": {
        "height": 280,
        "samples": [{
          "x_data": {"ref": "xs"},
          "y_data": {"ref": "ys"},
          "style": {"shape": "segment", "color": "steelblue"}
        }]
      }
    }
  }
}
```

El script calcula las variables finales, por ejemplo `xs` e `ys`; cada `{"ref":"xs"}` se resuelve con `output_vars.xs` al dibujar. Las series inline permanecen en la definición. Si falta una referencia, el gráfico muestra el nombre de la variable ausente. La referencia de opciones MathPlot está en [`docs/mathplotWidget.md`](docs/mathplotWidget.md).

En el editor visual MathPlot, cada serie puede introducirse en la pestaña **Puntos XY** (pares con etiqueta y atributos) o en **Arrays X/Y** (vectores inline o variables de salida). Los controles de Color y Relleno incluyen un deslizador **Alfa** para la transparencia.

#### Expresiones en la configuración MathPlot

Los campos numéricos de MathPlot aceptan números o expresiones. Puede combinar operaciones, paréntesis, constantes como `pi` y variables escalares calculadas por el script. En el editor, escriba la expresión en el campo numérico; el selector de variables ayuda a encontrar los valores disponibles. También puede usar atributos escalares de objetos, como `param.m`.

Por ejemplo, si el script calcula `Ac`, `fc` y `plot_xmax`, puede configurar la función y sus límites así:

```json
{
  "axes": {"xDomain": [0, "plot_xmax"]},
  "piecewiseFunctions": [{
    "expr": "Ac * cos(2 * fc * pi * x)",
    "domain": [-5, 5],
    "step": "1 / (20 * fc)",
    "samples": 20000,
    "width": 2
  }]
}
```

La misma forma de expresión se puede usar en otros valores numéricos, como altura, tamaño de puntos, grosor de línea, dominios, límites de zoom y separación de cuadrícula. Por ejemplo, `Ac / 2`, `2 * fc` o `param.m + 1`. Los campos de texto, colores y opciones no numéricas siguen esperando sus valores habituales.

### URL externo

Seleccione **Añadir URL externo** para abrir su editor específico. Introduzca una URL HTTP(S) literal o seleccione una variable de texto de `outputvars`. Al abrir o pegar una URL literal con argumentos de consulta, el editor separa esos argumentos en **Parámetros de URL** para editarlos individualmente. Los parámetros se pueden editar como **Clave / valor**, seleccionando una variable para cada valor, o como **Objeto**, seleccionando una variable objeto de `outputvars` o escribiendo un objeto JSON inline. Los desplegables muestran también los atributos de los objetos anidados, por ejemplo `params.pulse`. En el código del contexto, un objeto de parámetros puede enlazarse directamente con `"params": {"ref": "urlparams"}`. El editor muestra los valores actuales de las variables en modo lectura y previsualiza la URL resultante. Las referencias se resuelven de nuevo al dibujar el plot en la pregunta. El botón flotante sobre el iframe lo expande a pantalla completa y permite restaurarlo. Si cancela la creación, no se añade el plot.

```json
{
  "plots": {
    "vista-externa": {
      "engine": "iframe",
      "definition": {
        "url": {"ref": "pagina"},
        "params": {"puntos": {"ref": "xs"}, "modo": "detalle"},
        "aspect-ratio": "16:9",
        "title": "Vista externa"
      }
    }
  }
}
```

`pagina` debe contener una URL; los valores compuestos de los parámetros se serializan como JSON. La página de destino debe permitir su visualización dentro de un iframe. El iframe ocupa el ancho disponible y su alto se calcula con `aspect-ratio`, que vale `16:9` por defecto y admite, por ejemplo, `4:3`. Todos los plots (MathPlot, Plotly y URL externo) tienen un botón flotante para ampliar y restaurar la visualización; también se puede salir de pantalla completa con Escape.

Los contextos antiguos con `plotdefs = [...]` o `plotdefs = {identificador: {...}}` siguen mostrándose. En ambos formatos aparece **Migrar** en el panel **Plots**. Tras ejecutar el script, este botón puede trasladar sus definiciones al contexto y quitar la asignación del script. En el formato de objeto se conservan sus claves como identificadores, aunque falte el atributo `name` o tenga otro valor. La conversión automática admite literales, operaciones aritméticas con números constantes y referencias directas a variables finales. Para expresiones que dependen de funciones u otras variables dentro del gráfico, cree primero una variable final en JPScript. Si una definición no se puede convertir, el mensaje indica el campo y la expresión que deben revisarse. Los gráficos de intentos ya iniciados conservan la definición guardada con ese intento.

El renderizado Plotly fuerza `responsive: true` y `displaylogo: false`.

## Adjuntos de datos CSV y JSON

El botón 📎 de la barra del IDE abre el gestor de adjuntos. Los nombres aparecen a la izquierda y se pueden cambiar con doble clic. «Cargar» abre un fichero; «Crear nuevo» prepara uno vacío y sin tipo. El panel derecho tiene las pestañas «Vista formateada» y «Código fuente». La primera usa Monaco para editar JSON con números de línea, plegado y validación, o una tabla editable para CSV con controles para añadir y borrar filas y columnas. La segunda permite pegar o editar el texto original. Las pestañas mantienen el mismo contenido sincronizado. El formato se infiere del contenido pegado: JSON si empieza por `{` o `[`, CSV si tiene columnas separadas por comas o punto y coma. «Vaciar» limpia el editor y «Guardar» aplica el nombre y el contenido al adjunto; después debe guardarse también el contexto JPScript. Se admiten hasta 20 ficheros UTF-8, con un máximo de 256 KiB cada uno y 1 MiB en total. Los contextos anteriores tienen `files: {}`.

```jps
datos = data.load("medidas.csv", true); // true omite la primera fila de cabecera.
primerasColumnas = vec.select(datos, "*", [0, 1]); // Matriz con dos columnas.
xs = data.loadNumber("medidas.csv", 1, true); // Vector numérico.
ys = data.loadNumber("medidas.csv", 2, true);
tiempos = data.loadTimes("medidas.csv", 1, "Y-m-d\\TH:i:s.v\\Z", true); // Primera columna ISO 8601 en UTC.
tiemposUnix = data.parseTimes([1792360800], "timestamp");

personas = data.load("personas.json");
nombres = data.attribute(personas, "nombre");
ciudades = data.attribute(personas, "direccion.ciudad");

// Extracción directa sin variable intermedia:
xs = data.loadNumber("medidas.csv", 1, true);
ciudades = data.loadAttribute("personas.json", "direccion.ciudad");
```

`data.load(nombre)` devuelve una matriz de cadenas para CSV, o el valor decodificado para JSON. En CSV se respetan las comillas, separadores y saltos de línea dentro de celdas; las filas deben tener el mismo número de columnas. La primera fila se conserva salvo que se indique `true` como segundo argumento. **`data.column` está Caducada**: use `vec.select(matriz, "*", [índice])` para obtener una matriz de una columna; `data.column` devolvía un vector plano. `data.attribute(array, ruta)` devuelve un vector de atributos. Las funciones solo pueden leer adjuntos incluidos en el contexto; no acceden a rutas ni URL.

`data.loadNumber(nombreCsv, columna, omitirCabecera?)` devuelve directamente una columna CSV convertida a números y señala los valores no numéricos. El ordinal de columna comienza en 1 (1 es la primera columna). `data.loadTimes(nombreCsv, columna, formato, omitirCabecera?)` interpreta la columna indicada por ordinal desde 1 como fechas y devuelve cadenas ISO 8601 en UTC; el formato `"timestamp"` convierte segundos Unix enteros. `data.loadAttribute(nombreJson, ruta)` extrae directamente un atributo de cada objeto del array JSON. El ordinal de `data.loadNumber` comienza en 1; en cambio, `data.column` y los índices de matrices empiezan en cero. `omitirCabecera` es opcional y vale `false` por defecto.

## Intérprete por línea de comandos

El intérprete también se puede ejecutar fuera de Moodle para probar el lenguaje. Desde el directorio del plugin:

```bash
printf '%s\n' '{"script":"a = 3; print(a);","context":{"vars":{}}}' \
    | php JPScript/jpscriptercli.php
```

La entrada es JSON con `script` o `scriptFile` y, opcionalmente, `context.vars` y `context.files` con el mismo formato de los adjuntos del IDE. Si se proporciona `scriptFile`, prevalece sobre `script`. La clave opcional `executionLimit` permite fijar el límite de pasos o tiempo de la CLI; por defecto son 10000 pasos. La salida incluye `terminated`, `vars`, `output` y `steps`; `halt()` añade `reason`. Los errores se devuelven en `error`. La CLI no guarda contextos de Moodle ni reproduce la sustitución de marcadores de la pregunta.

## Código relevante

- [`questiontype.php`](questiontype.php) y [`question.php`](question.php): configuración, sustitución de variables y calificación.
- [`classes/jpscontext.php`](classes/jpscontext.php) y [`classes/jpscontextmanager.php`](classes/jpscontextmanager.php): datos y persistencia del contexto.
- [`JPScript/Lexer.php`](JPScript/Lexer.php), [`JPScript/Parser.php`](JPScript/Parser.php) y [`JPScript/JPScripter.php`](JPScript/JPScripter.php): lenguaje y ejecución.
- [`amd/src/jps/jpscriptIDE.js`](amd/src/jps/jpscriptIDE.js): interfaz del IDE.

## Anexo: catálogo de funciones JPScript

Este catálogo corresponde a los nombres devueltos por `info("functions")` en esta versión. Cada nombre separado por `/` es un alias disponible con los mismos parámetros. `?` marca un parámetro opcional, `...` admite varios valores y los índices de arrays empiezan en cero. Los ejemplos son fragmentos de JPScript; los de `data.*` presuponen adjuntos con los nombres indicados. Las funciones `str.*`, `date.*` y `math.*` delegan en las funciones PHP indicadas y pueden producir los mismos errores para argumentos inválidos.

### Control y metadatos

| Función | Parámetros y funcionamiento | Ejemplo |
| --- | --- | --- |
| `print` | `print(...valores)`: añade cada valor a la consola, convirtiéndolo en texto. | `print("Área", 12);` |
| `info` | `info(sección?)`: sin argumento devuelve versión y recuentos; `"functions"` enumera funciones, `"functionHelp"` devuelve signaturas y documentación, y `"extensions"` enumera grupos. | `nombres = info("functions");` |
| `sample` | `sample(array, nombreFunción)`: llama a la función indicada para cada elemento; si un elemento es un array, lo despliega como argumentos. | `raices = sample([1, 4], "sqrt");` |
| `halt` | `halt(mensaje?)`: termina inmediatamente la ejecución con un motivo opcional. | `halt("fin");` |
| `bp` | `bp(pasosMínimos?)`: detiene la ejecución si el contador de pasos supera el mínimo; lo usa el depurador. | `bp(20);` |

### Conversión, arrays, vectores y matrices

| Función | Parámetros y funcionamiento | Ejemplo |
| --- | --- | --- |
| `str` / `toString` | `(valor)`: convierte a texto; los arrays se codifican como JSON. | `texto = toString([1, 2]);` |
| `toNumber` | `(valor)`: convierte números, booleanos y cadenas numéricas; sobre un array aplica la conversión recursivamente. Una cadena no numérica da `0`. | `valores = toNumber(["1.5", "2"]);` |
| `array` | `(...valores)`: construye un array con los argumentos. | `v = array(2, 4, 6);` |
| `len` | `(array, modo?)`: número de elementos; el modo opcional usa las constantes de recuento de PHP. | `n = len([4, 5, 6]);` |
| `range` | `(inicio, fin?, paso?)`: progresión numérica que incluye el extremo final cuando se alcanza; con un solo argumento empieza en cero. | `v = range(1, 5, 2);` |
| `min` | `(...valores)`: menor valor tras conversión numérica; admite los argumentos que acepta `min` de PHP. | `m = min(3, 8, 2);` |
| `max` | `(...valores)`: mayor valor tras conversión numérica. | `m = max(3, 8, 2);` |
| `round` | `(númeroOArray, decimales?)`: redondea un número complejo o cada elemento de un array; por defecto, cero decimales. | `r = round(3.14159, 2);` |
| `toPoints` | `(xs, ys)`: empareja hasta la menor longitud de los dos arrays en objetos `{x, y}`. | `p = toPoints([1, 2], [3, 4]);` |
| `fromPoints` | `(puntos)`: extrae `x_data` e `y_data` de un array de objetos con `x` e `y`. | `s = fromPoints([{x: 1, y: 3}]);` |
| `vec.sum` | `(vectorOMatriz)`: suma todos los elementos numéricos, incluidas las filas de una matriz. | `s = vec.sum([[1, 2], [3, 4]]);` |
| `vec.size` | `(datos)`: devuelve `[filas, columnas]` de un vector fila o una matriz rectangular. `[]` devuelve `[0, 0]`. | `dimensiones = vec.size([[1, 2], [3, 4]]);` |
| `vec.det` | `(matriz)`: determinante de una matriz cuadrada no vacía de números reales o complejos finitos. Un vector plano es una fila. | `d = vec.det([[1, 2], [3, 4]]);` → `-2` |
| `vec.dot` | `(a, b)`: producto matricial; los vectores se tratan como matrices de una fila. Exige dimensiones compatibles y devuelve un escalar para resultado 1×1. | `p = vec.dot([[1, 2]], [[3], [4]]);` |
| `vec.cross` | `(x, y)`: producto vectorial de vectores de tres componentes reales o complejas finitas. Acepta vectores planos, matrices de una fila o de una columna; devuelve un vector fila plano. | `v = vec.cross([1, 0, 0], [0, 1, 0]);` → `[0, 0, 1]` |
| `vec.flip` / `vec.transpose` | `(vectorOMatriz)`: transpone filas y columnas; un vector se trata como una fila. | `t = vec.transpose([[1, 2], [3, 4]]);` |
| `vec.select` | `(datos, rows?, cols?)`: selecciona filas `rows` y columnas `cols`; `"*"` u omitir un eje selecciona todos sus índices. Un vector plano es una fila. Conserva orden y duplicados. Una sola fila se devuelve como vector; varias filas, incluso con una sola columna, se devuelven como matriz. | `s = vec.select([[1, 2], [3, 4]], "*", [1]);` |

### Adjuntos de datos

| Función | Parámetros y funcionamiento | Ejemplo |
| --- | --- | --- |
| `data.load` | `(nombre, omitirCabecera?)`: carga un CSV como matriz de cadenas o un JSON como valor decodificado. `true` como segundo argumento omite la primera fila del CSV; por defecto es `false`. | `filas = data.load("medidas.csv", true);` |
| `data.column` **Caducada** | `(matriz, índice)`: extrae una columna como vector plano. Use `vec.select(matriz, "*", [índice])` para conservarla como matriz de una columna. | `columna = vec.select(filas, "*", [0]);` |
| `data.attribute` | `(arrayObjetos, ruta)`: devuelve un vector con el atributo de cada objeto; una ruta con puntos accede a objetos anidados. | `nombres = data.attribute(personas, "nombre");` |
| `data.loadNumber` | `(nombreCsv, columna, omitirCabecera?)`: carga directamente una columna CSV como vector numérico; falla ante un valor no numérico. | `xs = data.loadNumber("medidas.csv", 1, true);` |
| `data.loadTimes` | `(nombreCsv, columna, formato, omitirCabecera?)`: carga la columna CSV indicada por ordinal desde 1 como fechas y devuelve cadenas ISO 8601 UTC. `"timestamp"` convierte segundos Unix enteros; los demás formatos siguen los tokens PHP. | `fechas = data.loadTimes("fechas.csv", 1, "Y-m-d\\TH:i:s.v\\Z", true);` |
| `data.loadAttribute` | `(nombreJson, ruta)`: carga un array JSON y extrae directamente el atributo indicado de cada objeto. | `nombres = data.loadAttribute("personas.json", "nombre");` |

### Lógica de bits

Las funciones operan sobre enteros con signo en complemento a dos. Los argumentos y los resultados deben estar entre `-(2^53-1)` y `2^53-1` y dentro del rango entero de PHP, para que los números de JPScript los representen sin ambigüedad. Las fracciones, valores no reales y resultados fuera de rango producen error. Para complementar un valor sin signo de ancho fijo se puede aplicar una máscara: `bit.and(bit.not(12), 255)` devuelve `243`.

| Función | Parámetros y funcionamiento | Ejemplo y resultado |
| --- | --- | --- |
| `bit.and` | `(a, b)`: AND bit a bit. | `valor = bit.and(12, 10);` → `8` |
| `bit.or` | `(a, b)`: OR bit a bit. | `valor = bit.or(12, 10);` → `14` |
| `bit.xor` | `(a, b)`: OR exclusivo bit a bit. | `valor = bit.xor(12, 10);` → `6` |
| `bit.not` | `(valor)`: complemento bit a bit, igual a `-valor - 1`. | `valor = bit.not(12);` → `-13` |

### Matemáticas y números complejos

Las funciones de esta tabla sin prefijo usan la implementación de números complejos de JPScript cuando corresponde. `log` es logaritmo decimal; `ln` es logaritmo natural.

| Función | Parámetros y funcionamiento | Ejemplo |
| --- | --- | --- |
| `intdiv` | `(a, b)`: cociente de dos enteros reales; los argumentos fraccionarios y la división por cero producen error. | `q = intdiv(7, 2);` |
| `abs` | `(z)`: módulo de un número complejo. | `m = abs(3+4i);` |
| `abs2` | `(z)`: cuadrado del módulo. | `m2 = abs2(3+4i);` |
| `arg` | `(z)`: argumento o ángulo de `z`, en radianes. | `a = arg(1+1i);` |
| `real` | `(z)`: componente real. | `r = real(3+4i);` |
| `imag` | `(z)`: componente imaginaria. | `iPart = imag(3+4i);` |
| `conj` | `(z)`: conjugado complejo. | `c = conj(3+4i);` |
| `floor` | `(x)`: entero inferior mediante `floor` de PHP; requiere valor real. | `n = floor(2.9);` |
| `ceil` | `(x)`: entero superior mediante `ceil` de PHP; requiere valor real. | `n = ceil(2.1);` |
| `sin` | `(z)`: seno complejo. | `s = sin(1);` |
| `cos` | `(z)`: coseno complejo. | `c = cos(1);` |
| `tan` | `(z)`: tangente compleja. | `t = tan(1);` |
| `asin` | `(z)`: arco seno complejo. | `a = asin(0.5);` |
| `acos` | `(z)`: arco coseno complejo. | `a = acos(0.5);` |
| `atan` | `(z)`: arco tangente compleja. | `a = atan(1);` |
| `sqrt` | `(z)`: raíz cuadrada compleja principal. | `r = sqrt(-1);` |
| `sinh` | `(z)`: seno hiperbólico complejo. | `s = sinh(1);` |
| `cosh` | `(z)`: coseno hiperbólico complejo. | `c = cosh(1);` |
| `tanh` | `(z)`: tangente hiperbólica compleja. | `t = tanh(1);` |
| `pow` | `(base, exponente)`: potencia real o compleja, equivalente a `^`; `0^0` produce error. | `p = pow(2, 3);` |
| `log` | `(z)`: logaritmo complejo en base 10. | `l = log(100);` |
| `ln` | `(z)`: logaritmo complejo natural. | `l = ln(e);` |
| `logbase` | `(z, base)`: logaritmo complejo de `z` en la base indicada. | `l = logbase(8, 2);` |
| `exp` | `(z)`: exponencial compleja. | `v = exp(1);` |
| `random` | `(mínimo?, máximo?)`: entero aleatorio; con ambos límites, el intervalo es inclusivo. | `test_var = random();` |
| `seedRandom` | `(semilla?, modo?)`: inicializa el generador de `random`; devuelve `null`. | `seedRandom(userid + attemptid);` |

### Cadenas (`str.*`)

Estas funciones delegan en las operaciones de cadenas de PHP. Las longitudes y posiciones se miden en bytes, no en caracteres Unicode.

| Función | Parámetros y funcionamiento | Ejemplo |
| --- | --- | --- |
| `str.len` | `(texto)`: longitud en bytes. | `n = str.len("hola");` |
| `str.strpos` | `(texto, buscado, desde?)`: posición de la primera coincidencia, o `false`. | `p = str.strpos("casa", "sa");` |
| `str.stripos` | `(texto, buscado, desde?)`: primera coincidencia sin distinguir mayúsculas, o `false`. | `p = str.stripos("Casa", "ca");` |
| `str.strrpos` | `(texto, buscado, desde?)`: posición de la última coincidencia, o `false`. | `p = str.strrpos("banana", "an");` |
| `str.substr` | `(texto, desde, longitud?)`: extrae un tramo por posición y longitud en bytes. | `s = str.substr("abcdef", 2, 3);` |
| `str.lower` | `(texto)`: convierte letras ASCII a minúsculas. | `s = str.lower("HOLA");` |
| `str.upper` | `(texto)`: convierte letras ASCII a mayúsculas. | `s = str.upper("hola");` |
| `str.trim` | `(texto, caracteres?)`: quita espacios, o los caracteres indicados, de ambos extremos. | `s = str.trim(" hola ");` |
| `str.ltrim` | `(texto, caracteres?)`: quita caracteres del extremo izquierdo. | `s = str.ltrim("---hola", "-");` |
| `str.rtrim` | `(texto, caracteres?)`: quita caracteres del extremo derecho. | `s = str.rtrim("hola---", "-");` |
| `str.explode` | `(separador, texto, límite?)`: divide el texto en un array. | `partes = str.explode(",", "a,b,c");` |
| `str.implode` / `str.join` | `(separador, array)`: une elementos con el separador. | `s = str.join("-", ["a", "b"]);` |
| `str.replace` | `(buscado, reemplazo, texto)`: sustituye todas las apariciones; buscado y reemplazo también pueden ser arrays. | `s = str.replace("a", "o", "casa");` |
| `str.repeat` | `(texto, veces)`: repite una cadena. | `s = str.repeat("ab", 3);` |
| `str.split` | `(texto, longitud?)`: divide en fragmentos de esa longitud en bytes; por defecto, uno. | `v = str.split("abcd", 2);` |
| `str.strcmp` | `(a, b)`: comparación lexicográfica sensible a mayúsculas; resultado negativo, cero o positivo. | `c = str.strcmp("a", "b");` |
| `str.strncmp` | `(a, b, longitud)`: compara solo los primeros bytes indicados. | `c = str.strncmp("abc", "abd", 2);` |
| `str.strcasecmp` | `(a, b)`: compara sin distinguir mayúsculas. | `c = str.strcasecmp("Casa", "casa");` |
| `str.substr_count` | `(texto, buscado, desde?, longitud?)`: cuenta apariciones en el tramo indicado. | `n = str.substr_count("banana", "an");` |
| `str.chunk_split` | `(texto, longitud?, separador?)`: inserta un separador tras cada fragmento, incluido el último. | `s = str.chunk_split("abcd", 2, "-");` |
| `str.printf` | `(formato, ...valores)`: devuelve una cadena formateada; no imprime. | `s = str.printf("Hola %s", "Ana");` |
| `str.intval` | `(valor, base?)`: convierte a entero según PHP; para elegir base, pase una cadena. | `n = str.intval("ff", 16);` |
| `str.floatval` | `(valor)`: convierte a número real según PHP. | `x = str.floatval("1.5");` |
| `str.val` | `(valor)`: convierte a cadena mediante PHP. | `s = str.val("texto");` |
| `str.is_numeric` | `(valor)`: indica si el valor es numérico o una cadena numérica. | `ok = str.is_numeric("1.5");` |
| `str.number_format` | `(número, decimales?, separadorDecimal?, separadorMiles?)`: devuelve texto con el formato numérico indicado. | `s = str.number_format(1234.5, 2, ",", ".");` |

### Fechas (`date.*`)

Las fechas usan la zona horaria del servidor PHP. Los timestamps se expresan en segundos desde la época Unix.

| Función | Parámetros y funcionamiento | Ejemplo |
| --- | --- | --- |
| `date.date` | `(formato, timestamp?)`: formatea una fecha; sin timestamp usa la hora actual. | `s = date.date("Y-m-d", 0);` |
| `date.time` / `date.timestamp` | `()`: timestamp actual en segundos. | `ahora = date.time();` |
| `date.getdate` | `(timestamp?)`: devuelve un array con las partes de la fecha. | `partes = date.getdate(0);` |
| `date.strtotime` | `(texto, timestampBase?)`: interpreta una fecha o expresión temporal y devuelve timestamp, o `false`. | `t = date.strtotime("2026-01-15");` |

### Matemáticas PHP (`math.*`)

Este grupo usa funciones matemáticas reales de PHP. A diferencia de `sin`, `sqrt`, `pow` o `log` sin prefijo, no hace cálculo complejo. `math.log` es natural por defecto y acepta una base opcional. `math.pow` recibe parámetros PHP sin conversión automática desde los literales numéricos complejos de JPScript; use cadenas numéricas o valores PHP de entrada.

| Función | Parámetros y funcionamiento | Ejemplo |
| --- | --- | --- |
| `math.intdiv` | `(a, b)`: división de dos enteros reales; rechaza valores fraccionarios. | `q = math.intdiv(7, 2);` |
| `math.sin` | `(x)`: seno real, en radianes. | `s = math.sin(1);` |
| `math.cos` | `(x)`: coseno real, en radianes. | `c = math.cos(1);` |
| `math.tan` | `(x)`: tangente real, en radianes. | `t = math.tan(1);` |
| `math.asin` | `(x)`: arco seno real. | `a = math.asin(0.5);` |
| `math.acos` | `(x)`: arco coseno real. | `a = math.acos(0.5);` |
| `math.atan` | `(x)`: arco tangente real. | `a = math.atan(1);` |
| `math.sqrt` | `(x)`: raíz cuadrada real; un argumento negativo no da un número complejo. | `r = math.sqrt(9);` |
| `math.pow` | `(base, exponente)`: potencia real; rechaza resultados complejos y `0^0`. | `p = math.pow(2, 3);` |
| `math.log` | `(x, base?)`: logaritmo natural o de la base indicada. | `l = math.log(8, 2);` |
| `math.exp` | `(x)`: exponencial real. | `v = math.exp(1);` |
| `math.abs` | `(x)`: valor absoluto real. | `v = math.abs(-3);` |
| `math.random` | `(mínimo?, máximo?)`: entero aleatorio de PHP, con límites inclusivos. | `dado = math.random(1, 6);` |
| `math.seedRandom` | `(semilla?, modo?)`: inicializa el generador compartido con `random`. | `math.seedRandom(userid + attemptid);` |

Licencia: GPL v3 o posterior, como el resto del plugin Moodle.
