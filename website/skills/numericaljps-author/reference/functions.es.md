# Funciones builtin de JPScript

> Generado con `python3 docs/ai/generate_reference.py`. Los catálogos de ayuda de los paquetes son la fuente de verdad.

Este catálogo se genera desde los archivos `help.es.json` de los paquetes instalados. La firma, explicación, ejemplo y salida proceden de esos catálogos; consulta el plugin de la versión instalada.

## Ejecución, conversión y arrays

### `print`

**print(...valores)**

añade cada valor a la consola, convirtiéndolo en texto.

```jps
print("Área", 12);
```

**Resultado:** `Consola:
Área
12`

### `info`

**info(sección?)**

sin argumento devuelve versión y recuentos; `"functions"` enumera funciones, `"functionHelp"` devuelve signaturas y documentación, y `"extensions"` enumera grupos.

```jps
version = info().version;
```

**Resultado:** `version = "1.0.0"`

### `sample`

**sample(array, nombreFunción)**

llama a la función indicada para cada elemento; si un elemento es un array, lo despliega como argumentos.

```jps
raices = sample([1, 4], "sqrt");
```

**Resultado:** `raices = [1,2]`

### `halt`

**halt(mensaje?)**

termina inmediatamente la ejecución con un motivo opcional.

```jps
halt("fin");
```

**Resultado:** `Ejecución detenida con motivo «fin».`

### `bp`

**bp(pasosMínimos?)**

detiene la ejecución si el contador de pasos supera el mínimo; lo usa el depurador.

```jps
bp(20);
```

**Resultado:** `null; no se detiene si aún no se han superado 20 pasos.`

### `str`

**str(valor)**

convierte a texto; los arrays se codifican como JSON.

```jps
texto = str([1, 2]);
```

**Resultado:** `texto = "[1,2]"`

### `toString`

**toString(valor)**

convierte a texto; los arrays se codifican como JSON.

```jps
texto = toString([1, 2]);
```

**Resultado:** `texto = "[1,2]"`

### `toNumber`

**toNumber(valor)**

convierte números, booleanos y cadenas numéricas; sobre un array aplica la conversión recursivamente. Una cadena no numérica da `0`.

```jps
valores = toNumber(["1.5", "2"]);
```

**Resultado:** `valores = [1.5,2]`

### `array`

**array(...valores)**

construye un array con los argumentos.

```jps
v = array(2, 4, 6);
```

**Resultado:** `v = [2,4,6]`

### `len`

**len(array, modo?)**

número de elementos; el modo opcional usa las constantes de recuento de PHP.

```jps
n = len([4, 5, 6]);
```

**Resultado:** `n = 3`

### `range`

**range(inicio, fin?, paso?)**

progresión numérica que incluye el extremo final cuando se alcanza; con un solo argumento empieza en cero. Los argumentos deben ser números escalares; los arrays producen un error de tipos.

```jps
v = range(1, 5, 2);
```

**Resultado:** `v = [1,3,5]`

### `min`

**min(...valores)**

menor valor tras conversión numérica; admite los argumentos que acepta `min` de PHP.

```jps
m = min(3, 8, 2);
```

**Resultado:** `m = 2`

### `max`

**max(...valores)**

mayor valor tras conversión numérica.

```jps
m = max(3, 8, 2);
```

**Resultado:** `m = 8`

### `round`

**round(númeroOArray, decimales?)**

redondea un número complejo o cada elemento de un array; los decimales deben ser enteros y por defecto son cero.

```jps
r = round(3.14159, 2);
```

**Resultado:** `r = 3.14`

### `toPoints`

**toPoints(xs, ys)**

empareja hasta la menor longitud de los dos arrays en objetos `{x, y}`.

```jps
p = toPoints([1, 2], [3, 4]);
```

**Resultado:** `p = [{"x":1,"y":3},{"x":2,"y":4}]`

### `fromPoints`

**fromPoints(puntos)**

extrae `x_data` e `y_data` de un array de objetos con `x` e `y`.

```jps
s = fromPoints([{x: 1, y: 3}]);
```

**Resultado:** `s = {"x_data":[1],"y_data":[3]}`

## Vectores y matrices

### `vec.sum`

**vec.sum(vectorOMatriz)**

suma todos los elementos numéricos, incluidas las filas de una matriz.

```jps
s = vec.sum([[1, 2], [3, 4]]);
```

**Resultado:** `s = 10`

### `vec.mean`

**vec.mean(serie)**

media aritmética de una serie no vacía de valores reales.

```jps
m = vec.mean([1, 2, 6]);
```

**Resultado:** `m = 3`

### `vec.median`

**vec.median(serie)**

mediana de una serie no vacía de valores reales.

```jps
m = vec.median([1, 6, 2]);
```

**Resultado:** `m = 2`

### `vec.variance`

**vec.variance(serie, muestra?)**

varianza poblacional; si muestra es true, calcula la varianza muestral con divisor n - 1.

```jps
v = vec.variance([1, 2, 3]);
```

**Resultado:** `v = 0.666667`

### `vec.stddev`

**vec.stddev(serie, muestra?)**

desviación típica poblacional; si muestra es true, calcula la desviación muestral.

```jps
d = vec.stddev([1, 2, 3]);
```

**Resultado:** `d ≈ 0.816497`

### `vec.min`

**vec.min(serie)**

valor mínimo de una serie no vacía de valores reales.

```jps
m = vec.min([3, 1, 2]);
```

**Resultado:** `m = 1`

### `vec.max`

**vec.max(serie)**

valor máximo de una serie no vacía de valores reales.

```jps
m = vec.max([3, 1, 2]);
```

**Resultado:** `m = 3`

### `vec.size`

**vec.size(datos)**

devuelve `[filas, columnas]` de un vector fila o una matriz rectangular. `[]` devuelve `[0, 0]`; `[[]]` devuelve `[1, 0]`.

```jps
dimensiones = vec.size([[1, 2], [3, 4]]);
```

**Resultado:** `dimensiones = [2,2]`

### `vec.det`

**vec.det(matriz)**

Determinante de una matriz cuadrada no vacía de números reales o complejos finitos. Un vector plano es una fila; solo es cuadrado si tiene un elemento.

```jps
d = vec.det([[1, 2], [3, 4]]);
```

**Resultado:** `d = -2`

### `vec.dot`

**vec.dot(a, b)**

producto matricial; los vectores se tratan como matrices de una fila. Exige dimensiones compatibles y devuelve un escalar para resultado 1×1.

```jps
p = vec.dot([[1, 2]], [[3], [4]]);
```

**Resultado:** `p = 11`

### `vec.cross`

**vec.cross(x, y)**

Producto vectorial de dos vectores de tres componentes reales o complejas finitas. Acepta vectores planos, matrices de una fila o de una columna; devuelve un vector fila plano.

```jps
v = vec.cross([1, 0, 0], [0, 1, 0]);
```

**Resultado:** `v = [0, 0, 1]`

### `vec.flip`

**vec.flip(vectorOMatriz)**

transpone filas y columnas; un vector se trata como una fila.

```jps
t = vec.flip([[1, 2], [3, 4]]);
```

**Resultado:** `t = [[1,3],[2,4]]`

### `vec.transpose`

**vec.transpose(vectorOMatriz)**

transpone filas y columnas; un vector se trata como una fila.

```jps
t = vec.transpose([[1, 2], [3, 4]]);
```

**Resultado:** `t = [[1,3],[2,4]]`

### `vec.select`

**vec.select(datos, rows?, cols?)**

selecciona filas `rows` y columnas `cols`; `"*"` u omitir un eje selecciona todos sus índices. Un vector plano es una fila, igual que una matriz de una fila. Conserva orden y duplicados. Una sola fila se devuelve como vector; varias filas, incluso con una sola columna, se devuelven como matriz.

```jps
s = vec.select([[1, 2], [3, 4]], "*", [1]);
```

**Resultado:** `s = [[2],[4]]`

## Adjuntos y series de fechas

### `data.load`

**data.load(nombre, omitirCabecera?)**

carga un CSV como matriz de cadenas o un JSON como valor decodificado. `true` como segundo argumento omite la primera fila del CSV; por defecto es `false`.

```jps
filas = data.load("medidas.csv", true);
```

**Resultado:** `filas = [["1","2"],["3","4"]] (si medidas.csv contiene «x,y\n1,2\n3,4»)`

### `data.column`

**data.column(matriz, índice)**

extrae una columna como vector plano. Use `vec.select(matriz, "*", [índice])` para conservarla como matriz de una columna.

```jps
columna = vec.select([["x", "y"], ["1", "2"]], "*", [0]);
```

**Resultado:** `columna = [["x"],["1"]]`

### `data.attribute`

**data.attribute(arrayObjetos, ruta)**

devuelve un vector con el atributo de cada objeto; una ruta con puntos accede a objetos anidados.

```jps
nombres = data.attribute([{nombre: "Ana"}, {nombre: "Luis"}], "nombre");
```

**Resultado:** `nombres = ["Ana","Luis"]`

### `data.loadNumber`

**data.loadNumber(nombreCsv, columnaDesde1, omitirCabecera?)**

carga directamente una columna CSV indicada con ordinal desde 1 como vector numérico; falla ante un valor no numérico.

```jps
xs = data.loadNumber("medidas.csv", 2, true);
```

**Resultado:** `xs = [2,4] (si medidas.csv contiene «x,y\n1,2\n3,4»).`

### `data.loadTimes`

**data.loadTimes(nombreCsv, columnaDesde1, formato, omitirCabecera?)**

carga la columna CSV indicada con ordinal desde 1, la interpreta como fechas y devuelve cadenas ISO 8601 UTC; usa "timestamp" para convertir segundos Unix enteros.

```jps
fechas = data.loadTimes("fechas.csv", 1, "Y-m-d\\TH:i:s.v\\Z", true);
```

**Resultado:** `fechas = ["2026-10-18T22:00:00.000Z"]`

### `data.loadAttribute`

**data.loadAttribute(nombreJson, ruta)**

carga un array JSON y extrae directamente el atributo indicado de cada objeto.

```jps
nombres = data.loadAttribute("personas.json", "nombre");
```

**Resultado:** `nombres = ["Ana","Luis"] (si personas.json contiene [{"nombre":"Ana"},{"nombre":"Luis"}])`

### `data.parseTimes`

**data.parseTimes(textos, formato, zonaHoraria?)**

interpreta fechas con tokens de formato PHP y devuelve cadenas ISO 8601 en UTC. Si formato es "timestamp", convierte segundos Unix enteros a cadenas ISO 8601 UTC.

```jps
fechas = data.parseTimes(["2026-10-18T22:00:00.000Z"], "Y-m-d\\TH:i:s.v\\Z", "UTC");
```

**Resultado:** `fechas = ["2026-10-18T22:00:00.000Z"] (la zona horaria solo se usa para interpretar la fecha de entrada)`

## Matemáticas complejas

### `intdiv`

**intdiv(a, b)**

cociente de dos enteros reales; argumentos fraccionarios o división por cero producen error.

```jps
q = intdiv(7, 2);
```

**Resultado:** `q = 3`

### `abs`

**abs(z)**

módulo de un número complejo.

```jps
m = abs(3+4i);
```

**Resultado:** `m = 5`

### `abs2`

**abs2(z)**

cuadrado del módulo.

```jps
m2 = abs2(3+4i);
```

**Resultado:** `m2 = 25`

### `arg`

**arg(z)**

argumento o ángulo de `z`, en radianes.

```jps
a = arg(1+1i);
```

**Resultado:** `a ≈ 0.785398`

### `real`

**real(z)**

componente real.

```jps
r = real(3+4i);
```

**Resultado:** `r = 3`

### `imag`

**imag(z)**

componente imaginaria.

```jps
iPart = imag(3+4i);
```

**Resultado:** `iPart = 4`

### `conj`

**conj(z)**

conjugado complejo.

```jps
c = conj(3+4i);
```

**Resultado:** `c = 3-4i`

### `floor`

**floor(x)**

entero inferior mediante `floor` de PHP; requiere valor real.

```jps
n = floor(2.9);
```

**Resultado:** `n = 2`

### `ceil`

**ceil(x)**

entero superior mediante `ceil` de PHP; requiere valor real.

```jps
n = ceil(2.1);
```

**Resultado:** `n = 3`

### `sin`

**sin(z)**

seno complejo.

```jps
s = sin(1);
```

**Resultado:** `s ≈ 0.841471`

### `cos`

**cos(z)**

coseno complejo.

```jps
c = cos(1);
```

**Resultado:** `c ≈ 0.540302`

### `tan`

**tan(z)**

tangente compleja.

```jps
t = tan(1);
```

**Resultado:** `t ≈ 1.557408`

### `asin`

**asin(z)**

arco seno complejo.

```jps
a = asin(0.5);
```

**Resultado:** `a ≈ 0.523599 (puede aparecer un residuo imaginario numérico).`

### `acos`

**acos(z)**

arco coseno complejo.

```jps
a = acos(0.5);
```

**Resultado:** `a ≈ 1.047198 (puede aparecer un residuo imaginario numérico).`

### `atan`

**atan(z)**

arco tangente compleja.

```jps
a = atan(1);
```

**Resultado:** `a ≈ 0.785398`

### `sqrt`

**sqrt(z)**

raíz cuadrada compleja principal.

```jps
r = sqrt(-1);
```

**Resultado:** `r = -0+1i (equivale a i).`

### `sinh`

**sinh(z)**

seno hiperbólico complejo.

```jps
s = sinh(1);
```

**Resultado:** `s ≈ 1.175201`

### `cosh`

**cosh(z)**

coseno hiperbólico complejo.

```jps
c = cosh(1);
```

**Resultado:** `c ≈ 1.543081`

### `tanh`

**tanh(z)**

tangente hiperbólica compleja.

```jps
t = tanh(1);
```

**Resultado:** `t ≈ 0.761594`

### `pow`

**pow(base, exponente)**

potencia real o compleja, equivalente al operador ^; 0^0 y cero con exponente negativo o complejo producen error.

```jps
p = pow(2, 3);
```

**Resultado:** `p = 8`

### `log`

**log(z)**

logaritmo complejo en base 10.

```jps
l = log(100);
```

**Resultado:** `l ≈ 2`

### `ln`

**ln(z)**

logaritmo complejo natural.

```jps
l = ln(e);
```

**Resultado:** `l = 1`

### `logbase`

**logbase(z, base)**

logaritmo complejo de `z` en la base indicada.

```jps
l = logbase(8, 2);
```

**Resultado:** `l ≈ 3`

### `exp`

**exp(z)**

exponencial compleja.

```jps
v = exp(1);
```

**Resultado:** `v ≈ 2.718282`

### `random`

**random(mínimo?, máximo?)**

entero aleatorio; con ambos límites, el intervalo es inclusivo.

```jps
seedRandom(userid + attemptid);
test_var = random();
```

**Resultado:** `seedRandom(userid + attemptid) = null; test_var = valor aleatorio reproducible para este usuario e intento.`

### `seedRandom`

**seedRandom(semilla?, modo?)**

inicializa el generador de `random`; devuelve `null`.

```jps
seedRandom(userid + attemptid);
```

**Resultado:** `null; generador inicializado con una semilla reproducible para este usuario e intento.`

## Lógica de bits

### `bit.and`

**bit.and(a, b)**

AND bit a bit de dos enteros con signo. Los argumentos y el resultado deben ser enteros seguros.

```jps
valor = bit.and(12, 10);
```

**Resultado:** `valor = 8`

### `bit.or`

**bit.or(a, b)**

OR bit a bit de dos enteros con signo. Los argumentos y el resultado deben ser enteros seguros.

```jps
valor = bit.or(12, 10);
```

**Resultado:** `valor = 14`

### `bit.xor`

**bit.xor(a, b)**

OR exclusivo bit a bit de dos enteros con signo. Los argumentos y el resultado deben ser enteros seguros.

```jps
valor = bit.xor(12, 10);
```

**Resultado:** `valor = 6`

### `bit.not`

**bit.not(valor)**

Complemento bit a bit de un entero con signo, igual a -valor - 1. El argumento y el resultado deben ser enteros seguros.

```jps
valor = bit.not(12);
```

**Resultado:** `valor = -13`

## Cadenas

### `str.len`

**str.len(texto)**

longitud en bytes.

```jps
n = str.len("hola");
```

**Resultado:** `n = 4`

### `str.strpos`

**str.strpos(texto, buscado, desde?)**

posición de la primera coincidencia, o `false`.

```jps
p = str.strpos("casa", "sa");
```

**Resultado:** `p = 2`

### `str.stripos`

**str.stripos(texto, buscado, desde?)**

primera coincidencia sin distinguir mayúsculas, o `false`.

```jps
p = str.stripos("Casa", "ca");
```

**Resultado:** `p = 0`

### `str.strrpos`

**str.strrpos(texto, buscado, desde?)**

posición de la última coincidencia, o `false`.

```jps
p = str.strrpos("banana", "an");
```

**Resultado:** `p = 3`

### `str.substr`

**str.substr(texto, desde, longitud?)**

extrae un tramo por posición y longitud en bytes.

```jps
s = str.substr("abcdef", 2, 3);
```

**Resultado:** `s = "cde"`

### `str.lower`

**str.lower(texto)**

convierte letras ASCII a minúsculas.

```jps
s = str.lower("HOLA");
```

**Resultado:** `s = "hola"`

### `str.upper`

**str.upper(texto)**

convierte letras ASCII a mayúsculas.

```jps
s = str.upper("hola");
```

**Resultado:** `s = "HOLA"`

### `str.trim`

**str.trim(texto, caracteres?)**

quita espacios, o los caracteres indicados, de ambos extremos.

```jps
s = str.trim(" hola ");
```

**Resultado:** `s = "hola"`

### `str.ltrim`

**str.ltrim(texto, caracteres?)**

quita caracteres del extremo izquierdo.

```jps
s = str.ltrim("---hola", "-");
```

**Resultado:** `s = "hola"`

### `str.rtrim`

**str.rtrim(texto, caracteres?)**

quita caracteres del extremo derecho.

```jps
s = str.rtrim("hola---", "-");
```

**Resultado:** `s = "hola"`

### `str.explode`

**str.explode(separador, texto, límite?)**

divide el texto en un array.

```jps
partes = str.explode(",", "a,b,c");
```

**Resultado:** `partes = ["a","b","c"]`

### `str.implode`

**str.implode(separador, array)**

une elementos con el separador.

```jps
s = str.implode("-", ["a", "b"]);
```

**Resultado:** `s = "a-b"`

### `str.join`

**str.join(separador, array)**

une elementos con el separador.

```jps
s = str.join("-", ["a", "b"]);
```

**Resultado:** `s = "a-b"`

### `str.replace`

**str.replace(buscado, reemplazo, texto)**

sustituye todas las apariciones; buscado y reemplazo también pueden ser arrays.

```jps
s = str.replace("a", "o", "casa");
```

**Resultado:** `s = "coso"`

### `str.repeat`

**str.repeat(texto, veces)**

repite una cadena.

```jps
s = str.repeat("ab", 3);
```

**Resultado:** `s = "ababab"`

### `str.split`

**str.split(texto, longitud?)**

divide en fragmentos de esa longitud en bytes; por defecto, uno.

```jps
v = str.split("abcd", 2);
```

**Resultado:** `v = ["ab","cd"]`

### `str.strcmp`

**str.strcmp(a, b)**

comparación lexicográfica sensible a mayúsculas; resultado negativo, cero o positivo.

```jps
c = str.strcmp("a", "b");
```

**Resultado:** `c = -1`

### `str.strncmp`

**str.strncmp(a, b, longitud)**

compara solo los primeros bytes indicados.

```jps
c = str.strncmp("abc", "abd", 2);
```

**Resultado:** `c = 0`

### `str.strcasecmp`

**str.strcasecmp(a, b)**

compara sin distinguir mayúsculas.

```jps
c = str.strcasecmp("Casa", "casa");
```

**Resultado:** `c = 0`

### `str.substr_count`

**str.substr_count(texto, buscado, desde?, longitud?)**

cuenta apariciones en el tramo indicado.

```jps
n = str.substr_count("banana", "an");
```

**Resultado:** `n = 2`

### `str.chunk_split`

**str.chunk_split(texto, longitud?, separador?)**

inserta un separador tras cada fragmento, incluido el último.

```jps
s = str.chunk_split("abcd", 2, "-");
```

**Resultado:** `s = "ab-cd-"`

### `str.printf`

**str.printf(formato, ...valores)**

devuelve una cadena formateada; `str.printf` es alias de `sprintf` y no imprime.

```jps
s = str.printf("Hola %s", "Ana");
```

**Resultado:** `s = "Hola Ana"`

### `str.intval`

**str.intval(valor, base?)**

convierte a entero según PHP; para elegir base, pase una cadena.

```jps
n = str.intval("ff", 16);
```

**Resultado:** `n = 255`

### `str.floatval`

**str.floatval(valor)**

convierte a número real según PHP.

```jps
x = str.floatval("1.5");
```

**Resultado:** `x = 1.5`

### `str.val`

**str.val(valor)**

convierte a cadena mediante PHP.

```jps
s = str.val("texto");
```

**Resultado:** `s = "texto"`

### `str.is_numeric`

**str.is_numeric(valor)**

indica si el valor es numérico o una cadena numérica.

```jps
ok = str.is_numeric("1.5");
```

**Resultado:** `ok = true`

### `str.number_format`

**str.number_format(número, decimales?, separadorDecimal?, separadorMiles?)**

devuelve texto con el formato numérico indicado.

```jps
s = str.number_format(1234.5, 2, ",", ".");
```

**Resultado:** `s = "1.234,50"`

## Fechas

### `date.date`

**date.date(formato, timestamp?)**

formatea una fecha; sin timestamp usa la hora actual.

```jps
s = date.date("Y-m-d", 0);
```

**Resultado:** `s = "1970-01-01" en UTC; depende de la zona horaria.`

### `date.time`

**date.time()**

timestamp actual en segundos.

```jps
ahora = date.time();
```

**Resultado:** `ahora = timestamp Unix actual (segundos).`

### `date.timestamp`

**date.timestamp()**

timestamp actual en segundos.

```jps
ahora = date.timestamp();
```

**Resultado:** `ahora = timestamp Unix actual (segundos).`

### `date.getdate`

**date.getdate(timestamp?)**

devuelve un array con las partes de la fecha.

```jps
partes = date.getdate(0);
```

**Resultado:** `partes = {"seconds":0,"minutes":0,"hours":0,"mday":1,"wday":4,"mon":1,"year":1970,"yday":0,"weekday":"Thursday","month":"January","0":0} (en UTC; depende de la zona horaria).`

### `date.strtotime`

**date.strtotime(texto, timestampBase?)**

interpreta una fecha o expresión temporal y devuelve timestamp, o `false`.

```jps
t = date.strtotime("2026-01-15");
```

**Resultado:** `t = 1768435200 en UTC; depende de la zona horaria.`

## Matemáticas reales de PHP

### `math.intdiv`

**math.intdiv(a, b)**

cociente de dos enteros reales; rechaza argumentos fraccionarios y la división por cero.

```jps
q = math.intdiv(7, 2);
```

**Resultado:** `q = 3`

### `math.sin`

**math.sin(x)**

seno real, en radianes.

```jps
s = math.sin(1);
```

**Resultado:** `s ≈ 0.841471`

### `math.cos`

**math.cos(x)**

coseno real, en radianes.

```jps
c = math.cos(1);
```

**Resultado:** `c ≈ 0.540302`

### `math.tan`

**math.tan(x)**

tangente real, en radianes.

```jps
t = math.tan(1);
```

**Resultado:** `t ≈ 1.557408`

### `math.asin`

**math.asin(x)**

arco seno real.

```jps
a = math.asin(0.5);
```

**Resultado:** `a ≈ 0.523599`

### `math.acos`

**math.acos(x)**

arco coseno real.

```jps
a = math.acos(0.5);
```

**Resultado:** `a ≈ 1.047198`

### `math.atan`

**math.atan(x)**

arco tangente real.

```jps
a = math.atan(1);
```

**Resultado:** `a ≈ 0.785398`

### `math.sqrt`

**math.sqrt(x)**

raíz cuadrada real; un argumento negativo no da un número complejo.

```jps
r = math.sqrt(9);
```

**Resultado:** `r = 3`

### `math.pow`

**math.pow(base, exponente)**

potencia real; rechaza resultados complejos, 0^0 y cero con exponente negativo.

```jps
p = math.pow(2, 3);
```

**Resultado:** `p = 8`

### `math.log`

**math.log(x, base?)**

logaritmo natural o de la base indicada.

```jps
l = math.log(8, 2);
```

**Resultado:** `l = 3`

### `math.exp`

**math.exp(x)**

exponencial real.

```jps
v = math.exp(1);
```

**Resultado:** `v ≈ 2.718282`

### `math.abs`

**math.abs(x)**

valor absoluto real.

```jps
v = math.abs(-3);
```

**Resultado:** `v = 3`

### `math.toBaseString`

**math.toBaseString(valor, base, ancho?)**

Representa un entero en base 2..36. El ancho opcional rellena con ceros a la izquierda; el signo menos no cuenta en el ancho.

```jps
binario = math.toBaseString(13, 2, 8);
hex = math.toBaseString(255, 16);
```

**Resultado:** `binario = "00001101"; hex = "ff"`

### `math.parseBaseInt`

**math.parseBaseInt(texto, base)**

Analiza una cadena de entero con signo en base 2..36. Los dígitos inválidos y los valores fuera del rango de enteros de PHP producen un error.

```jps
decimal = math.parseBaseInt("ff", 16);
binario = math.parseBaseInt("-101", 2);
```

**Resultado:** `decimal = 255; binario = -5`

### `math.random`

**math.random(mínimo?, máximo?)**

entero aleatorio de PHP, con límites inclusivos.

```jps
math.seedRandom(userid + attemptid);
test_var = math.random();
```

**Resultado:** `math.seedRandom(userid + attemptid) = null; test_var = valor aleatorio reproducible para este usuario e intento.`

### `math.seedRandom`

**math.seedRandom(semilla?, modo?)**

inicializa el generador compartido con `random`.

```jps
math.seedRandom(userid + attemptid);
```

**Resultado:** `null; generador inicializado con una semilla reproducible para este usuario e intento.`
