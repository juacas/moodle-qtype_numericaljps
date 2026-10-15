# Numerical JPS (`qtype_numericaljps`)

Tipo de pregunta numérica para Moodle que ejecuta un programa **JPScript** al iniciar cada intento. El programa recibe variables de entrada y produce variables que se pueden insertar en el enunciado, las respuestas, la retroalimentación y las pistas. También puede definir gráficos interactivos. La calificación sigue el modelo de la pregunta numérica: respuestas con fracción, tolerancia y, opcionalmente, unidades.

Esta documentación describe el código del plugin. El [README antiguo de JPScripter](https://github.com/juacas/JPScripter) corresponde al intérprete independiente y contiene sintaxis y funciones que han cambiado.

## Instalación y uso en Moodle

El plugin reside en `question/type/numericaljps`. Requiere una versión de Moodle igual o posterior a la indicada en [`version.php`](version.php) y el tipo de pregunta `qtype_numerical`. Tras instalarlo o actualizarlo, complete la actualización de la base de datos de Moodle.

Para crear una pregunta:

1. Añada una pregunta **Numerical JPS** en el banco de preguntas.
2. En **Contexto JPScript**, cree un contexto o seleccione uno existente. El selector muestra el nombre, UUID, versión y número de usos. Un contexto puede compartirse entre preguntas; también se puede guardar una copia desde el IDE.
3. Abra el editor, escriba el script, prepare las variables de entrada, ejecútelo y guarde el contexto.
4. Escriba el enunciado y las respuestas numéricas. Use `[nombre]` para insertar el valor de una variable de salida. Defina para cada respuesta la calificación y la tolerancia; configure las unidades si procede.
5. Previsualice la pregunta para comprobar tanto la sustitución de variables como la calificación.

El script se ejecuta en el servidor al comenzar el intento. Sus variables de salida quedan guardadas en el estado del intento y se recuperan al volver a mostrar la pregunta. Los valores se sustituyen en el enunciado, la retroalimentación general, las respuestas, la retroalimentación de cada respuesta y las pistas. Un array se presenta como tabla cuando se inserta con `[nombre]`; también se pueden usar rutas como `[objeto.propiedad]`. `plotdefs` se reserva para los gráficos y no se inserta como texto.

Ejemplo mínimo:

```jps
base = 6;
altura = 4;
area = base * altura;
```

Enunciado: `Calcula el área de un rectángulo de base [base] y altura [altura].` Respuesta correcta: `[area]`. En cada intento, Moodle sustituye esos marcadores por los valores calculados. El resultado se evalúa con las reglas de tolerancia y unidades de la pregunta.

La tolerancia de una respuesta puede ser nominal (`0.1`), relativa (`5%`) o geométrica (`5g`). Las unidades son opcionales y, según la configuración de la pregunta, pueden introducirse junto al número o elegirse en un control separado; se pueden aplicar penalizaciones por unidad incorrecta.

### Variables automáticas del intento

Al ejecutar la pregunta se añaden a las variables de entrada `attemptstepid`, `questionid` y `attemptid`. Si se conoce el usuario, también se añaden `userid`, `firstname` y `lastname`. En el IDE, los identificadores de intento y pregunta toman el valor `0` cuando no existe un intento. Son datos de entrada; el script puede calcular otras variables a partir de ellos.

## IDE de JPScript

El editor se abre desde el selector de contextos de la pregunta y dispone de:

| Zona | Función |
| --- | --- |
| Barra superior | Nombre del contexto, UUID, guardar, guardar como copia, salir, cargar el ejemplo y cambiar el tema. |
| Script | Editor Monaco con resaltado, autocompletado, comprobación de sintaxis y lista de errores. `▶` ejecuta el script. |
| Input Variables | Añadir, modificar y borrar variables que se pasarán al script. Una fila sin nombre impide la ejecución. |
| Output Variables | Inspeccionar el resultado de la última ejecución, incluidos arrays y objetos. |
| Plots | Mostrar los gráficos de `plotdefs` generados por la última ejecución, quitar uno del panel o limpiar el panel. |
| Console (print) | Ver `print()`, errores y resumen de ejecución; ejecutar un comando breve y consultar el historial con ↑/↓. |

Al pulsar `▶`, el IDE valida el código y lo envía al intérprete PHP del servidor. El resumen indica pasos, posición y resultado de la ejecución. Las variables de salida y los gráficos se actualizan tras ejecutar. La consola permite conservar o limpiar su contenido entre ejecuciones. El comando de consola se ejecuta con las variables disponibles como contexto, pero sirve para explorar: no reemplaza el script guardado.

Se pueden marcar puntos de interrupción en el margen del editor. `⏭` continúa hasta el siguiente punto y `⏹` termina la sesión de depuración. El botón del ejemplo carga [`sample.jps`](sample.jps) y sustituye el contenido actual del editor; guarde si desea conservarlo. **Ejecutar y guardar son acciones distintas**: compruebe el resultado y guarde el contexto antes de cerrar.

## Referencia de JPScript

JPScript se parece a C o JavaScript, pero tiene su propio analizador e intérprete PHP. Las sentencias simples terminan en `;`. Las funciones y los bloques de control usan `{ ... }`. Los nombres de variables empiezan con una letra o `_` y pueden contener dígitos.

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

**Diferencia respecto al README antiguo:** la forma `obj = [clave=valor]` ya no es la sintaxis de objeto. Use `obj = {clave: valor};`; `[]` crea un array.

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

### Funciones disponibles

Los nombres de esta tabla proceden del registro de funciones de [`JPScript/JPScripter.php`](JPScript/JPScripter.php). Las funciones con prefijo se llaman con punto, por ejemplo `str.upper("hola")`.

| Grupo | Funciones |
| --- | --- |
| Salida y control | `print(...)` escribe en la consola; `halt(mensaje)` termina; `info()` da metadatos, `info("functions")` enumera los nombres disponibles. `bp(pasos)` es una ayuda interna para los puntos de interrupción del IDE. |
| Conversión y arrays | `str(x)`, `toString(x)`, `toNumber(x)`, `array(...)`, `len(array)` (alias `count`), `range(inicio, fin, paso)`, `sample(array, nombreFuncion)`. |
| Matemáticas | `min(...)`, `max(...)`, `round(x, decimales)`, `intdiv(a,b)`, `floor(x)`, `ceil(x)`, `abs(x)`, `abs2(x)`, `arg(x)`, `real(x)`, `imag(x)`, `conj(x)`, `sin(x)`, `cos(x)`, `tan(x)`, `asin(x)`, `acos(x)`, `atan(x)`, `sqrt(x)`, `sinh(x)`, `cosh(x)`, `tanh(x)`, `pow(a,b)`, `log(x)`, `ln(x)`, `logbase(x,base)`, `exp(x)`, `random(...)` (alias `rand`), `seedRandom(semilla)` (alias `srand`). |
| Vectores y matrices | `vec.sum(v)`, `vec.dot(a,b)`, `vec.flip(v)`, `vec.transpose(v)`, `toPoints(xs,ys)`, `fromPoints(puntos)`. |
| Adjuntos (`data.`) | `load(nombre, omitirCabecera)`, `column(matriz, índice)`, `attribute(array, ruta)`. |
| Cadenas (`str.`) | `len`, `strpos`, `stripos`, `strrpos`, `substr`, `lower`, `upper`, `trim`, `ltrim`, `rtrim`, `explode`, `implode`, `join`, `replace`, `repeat`, `split`, `strcmp`, `strncmp`, `strcasecmp`, `substr_count`, `chunk_split`, `printf`, `intval`, `floatval`, `val`, `is_numeric`, `number_format`. |
| Fechas (`date.`) | `date`, `time`, `getdate`, `strtotime`, `timestamp`. |
| Matemáticas PHP (`math.`) | `intdiv`, `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `sqrt`, `pow`, `log`, `exp`, `abs`, `random`, `seedRandom`. |

`range()` incluye el extremo final cuando la progresión llega a él. `str.explode(separador, texto)` y `str.implode(separador, array)` siguen el orden de argumentos de PHP. Las funciones sin prefijo de números complejos operan con el tipo numérico de JPScript; el grupo `math.` expone funciones matemáticas de PHP. `sample(valores, "doble")` aplica una función indicada por su nombre a cada elemento. Para ver el catálogo efectivo en la instalación, ejecute `print(info("functions"));`.

El registro también acepta alias de algunas funciones PHP, como `str.strlen`, `str.strtolower`, `str.strtoupper`, `str.str_replace`, `str.str_repeat`, `str.str_split`, `str.sprintf`, `str.strval`, `math.rand` y `math.srand`. `info("functions")` devuelve la lista completa de nombres registrados.

### Gráficos

El script puede crear `plotdefs`, un array de definiciones de gráfico. Cada definición debe tener un `name` para referenciarla desde la pregunta mediante `[plot-nombre]`. El IDE muestra los gráficos de la última ejecución en el panel **Plots**. En la pregunta, el marcador se sustituye por un widget interactivo.

```jps
xs = [0, 1, 2, 3];
ys = [0, 1, 4, 9];
plotdefs = [{
    name: "parabola",
    width: "auto",
    height: 280,
    axes: {xLabel: "x", yLabel: "y"},
    samples: [{
        x_data: xs,
        y_data: ys,
        label: "x al cuadrado",
        style: {shape: "segment", color: "steelblue", width: 2}
    }]
}];
```

Inserte `[plot-parabola]` en el enunciado. El widget admite series `samples` con `x_data`/`y_data` o `points`, y funciones por tramos con `piecewiseFunctions`. Algunas opciones útiles son `showGrid`, `autoScale`, `enableZoomPan`, `zoomScaleExtent`, `axes` y `showCursorReadout`. La referencia detallada de estas opciones está en [`amd/src/jps/mathplotWidget.md`](amd/src/jps/mathplotWidget.md). Los valores de `plotdefs` no aparecen en el resumen textual de la respuesta correcta.

## Adjuntos de datos CSV y JSON

El botón 📎 de la barra del IDE abre el gestor de adjuntos. Los nombres aparecen a la izquierda y se pueden cambiar con doble clic. «Cargar» abre un fichero; «Crear nuevo» prepara uno vacío y sin tipo. El panel derecho permite editar el texto, pegar contenido y ver JSON con sangría o CSV en tabla. El formato se infiere del contenido pegado: JSON si empieza por `{` o `[`, CSV si tiene columnas separadas por comas o punto y coma. «Vaciar» limpia el editor y «Guardar» aplica el nombre y el contenido al adjunto; después debe guardarse también el contexto JPScript. Se admiten hasta 20 ficheros UTF-8, con un máximo de 256 KiB cada uno y 1 MiB en total. Los contextos anteriores tienen `files: {}`.

```jps
datos = data.load("medidas.csv", true); // true omite la primera fila de cabecera.
xs = toNumber(data.column(datos, 0)); // Índices de columna desde 0.
ys = toNumber(data.column(datos, 1));

personas = data.load("personas.json");
nombres = data.attribute(personas, "nombre");
ciudades = data.attribute(personas, "direccion.ciudad");

// Extracción directa sin variable intermedia:
xs = data.loadNumber("medidas.csv", 0, true);
ciudades = data.loadAttribute("personas.json", "direccion.ciudad");
```

`data.load(nombre)` devuelve una matriz de cadenas para CSV, o el valor decodificado para JSON. En CSV se respetan las comillas, separadores y saltos de línea dentro de celdas; las filas deben tener el mismo número de columnas. La primera fila se conserva salvo que se indique `true` como segundo argumento. `data.column(matriz, índice)` y `data.attribute(array, ruta)` devuelven vectores y señalan las filas o elementos que carecen del dato solicitado. Las funciones solo pueden leer adjuntos incluidos en el contexto; no acceden a rutas ni URL.

`data.loadNumber(nombreCsv, columna, omitirCabecera?)` devuelve directamente una columna CSV convertida a números y señala los valores no numéricos. `data.loadAttribute(nombreJson, ruta)` extrae directamente un atributo de cada objeto del array JSON. Los índices de columna comienzan en cero; `omitirCabecera` es opcional y vale `false` por defecto.

## Intérprete por línea de comandos

El intérprete también se puede ejecutar fuera de Moodle para probar el lenguaje. Desde el directorio del plugin:

```bash
printf '%s\n' '{"script":"a = 3; print(a);","context":{"vars":{}}}' \
    | php JPScript/jpscriptercli.php
```

La entrada es JSON con `script` o `scriptFile` y, opcionalmente, `context.vars` y `context.files` con el mismo formato de los adjuntos del IDE. Si se proporciona `scriptFile`, prevalece sobre `script`. La salida incluye `terminated`, `vars`, `output` y `steps`; `halt()` añade `reason`. Los errores se devuelven en `error`. La CLI no guarda contextos de Moodle ni reproduce la sustitución de marcadores de la pregunta.

## Código relevante

- [`questiontype.php`](questiontype.php) y [`question.php`](question.php): configuración, sustitución de variables y calificación.
- [`classes/jpscontext.php`](classes/jpscontext.php) y [`classes/jpscontextmanager.php`](classes/jpscontextmanager.php): datos y persistencia del contexto.
- [`JPScript/Lexer.php`](JPScript/Lexer.php), [`JPScript/Parser.php`](JPScript/Parser.php) y [`JPScript/JPScripter.php`](JPScript/JPScripter.php): lenguaje y ejecución.
- [`amd/src/jps/jpscriptIDE.js`](amd/src/jps/jpscriptIDE.js): interfaz del IDE.

Licencia: GPL v3 o posterior, como el resto del plugin Moodle.
