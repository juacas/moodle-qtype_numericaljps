## Referencia del lenguaje JPScript

> Generado desde la sección de referencia de [README.es.md](https://github.com/juacas/moodle-qtype_numericaljps/blob/main/README.es.md). Actualiza README.es.md y ejecuta `python3 docs/ai/generate_reference.py` para regenerarlo.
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

Los nombres de esta tabla proceden del registro de funciones de [`JPScript/JPScripter.php`](https://github.com/juacas/moodle-qtype_numericaljps/blob/main/JPScript/JPScripter.php). Las funciones con prefijo se llaman con punto, por ejemplo `str.upper("hola")`. El [catálogo builtin generado](functions.es.md) detalla firmas, parámetros, descripciones, ejemplos y salidas.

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

El script calcula las variables finales, por ejemplo `xs` e `ys`; cada `{"ref":"xs"}` se resuelve con `output_vars.xs` al dibujar. Las series inline permanecen en la definición. Si falta una referencia, el gráfico muestra el nombre de la variable ausente. La referencia de opciones MathPlot está en [`docs/mathplotWidget.md`](https://github.com/juacas/moodle-qtype_numericaljps/blob/main/docs/mathplotWidget.md).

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
