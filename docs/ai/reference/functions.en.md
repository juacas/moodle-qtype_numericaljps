# JPScript built-in function catalogue

> Generado con `python3 docs/ai/generate_reference.py`. Los catálogos de ayuda de los paquetes son la fuente de verdad.

This catalogue is generated from the installed packages' `help.en.json` files. Signatures, descriptions, examples and outputs come from those catalogs; check the installed plugin version.

## Execution, conversion and arrays

### `print`

**print(...values)**

Writes each value to the console as text.

```jps
print("Área", 12);
```

**Output:** `Console:
Área
12`

### `info`

**info(section?)**

Without an argument, returns version and counts; "functions" lists functions, "functionHelp" returns signatures and help, and "extensions" lists packages.

```jps
version = info().version;
```

**Output:** `version = "1.0.0"`

### `sample`

**sample(array, functionName)**

Calls the named function for every item; an array item is spread into arguments.

```jps
raices = sample([1, 4], "sqrt");
```

**Output:** `raices = [1,2]`

### `halt`

**halt(message?)**

Stops execution immediately with an optional reason.

```jps
halt("fin");
```

**Output:** `Execution stopped with reason “fin”.`

### `bp`

**bp(minimumSteps?)**

Stops execution if the step count exceeds the minimum; used by the debugger.

```jps
bp(20);
```

**Output:** `null; execution continues until the step count exceeds 20.`

### `str`

**str(value)**

Converts a value to text; arrays are encoded as JSON.

```jps
texto = str([1, 2]);
```

**Output:** `texto = "[1,2]"`

### `toString`

**toString(value)**

Converts a value to text; arrays are encoded as JSON.

```jps
texto = toString([1, 2]);
```

**Output:** `texto = "[1,2]"`

### `toNumber`

**toNumber(value)**

Converts numbers, booleans and numeric strings; converts arrays recursively. A nonnumeric string becomes zero.

```jps
valores = toNumber(["1.5", "2"]);
```

**Output:** `valores = [1.5,2]`

### `array`

**array(...values)**

Builds an array from the arguments.

```jps
v = array(2, 4, 6);
```

**Output:** `v = [2,4,6]`

### `len`

**len(array, mode?)**

Counts elements; the optional mode uses PHP count constants.

```jps
n = len([4, 5, 6]);
```

**Output:** `n = 3`

### `range`

**range(start, end?, step?)**

Returns a numeric progression, including the end when reached. One argument starts at zero. Arguments must be numbers.

```jps
v = range(1, 5, 2);
```

**Output:** `v = [1,3,5]`

### `min`

**min(...values)**

Returns the smallest value after numeric conversion; accepts the arguments supported by PHP min.

```jps
m = min(3, 8, 2);
```

**Output:** `m = 2`

### `max`

**max(...values)**

Returns the largest value after numeric conversion.

```jps
m = max(3, 8, 2);
```

**Output:** `m = 8`

### `round`

**round(numberOrArray, decimals?)**

Rounds a complex number or each array element; decimals must be an integer and defaults to zero.

```jps
r = round(3.14159, 2);
```

**Output:** `r = 3.14`

### `toPoints`

**toPoints(xs, ys)**

Pairs values up to the shorter array length into {x, y} objects.

```jps
p = toPoints([1, 2], [3, 4]);
```

**Output:** `p = [{"x":1,"y":3},{"x":2,"y":4}]`

### `fromPoints`

**fromPoints(points)**

Extracts x_data and y_data from an array of objects with x and y properties.

```jps
s = fromPoints([{x: 1, y: 3}]);
```

**Output:** `s = {"x_data":[1],"y_data":[3]}`

## Vectors and matrices

### `vec.sum`

**vec.sum(vectorOrMatrix)**

Adds all numeric elements, including rows of a matrix.

```jps
s = vec.sum([[1, 2], [3, 4]]);
```

**Output:** `s = 10`

### `vec.mean`

**vec.mean(series)**

Arithmetic mean of a nonempty series of real values.

```jps
m = vec.mean([1, 2, 6]);
```

**Output:** `m = 3`

### `vec.median`

**vec.median(series)**

Median of a nonempty series of real values.

```jps
m = vec.median([1, 6, 2]);
```

**Output:** `m = 2`

### `vec.variance`

**vec.variance(series, sample?)**

Population variance; when sample is true, uses n - 1 for sample variance.

```jps
v = vec.variance([1, 2, 3]);
```

**Output:** `v = 0.666667`

### `vec.stddev`

**vec.stddev(series, sample?)**

Population standard deviation; when sample is true, uses sample deviation.

```jps
d = vec.stddev([1, 2, 3]);
```

**Output:** `d ≈ 0.816497`

### `vec.min`

**vec.min(series)**

Smallest value in a nonempty series of real values.

```jps
m = vec.min([3, 1, 2]);
```

**Output:** `m = 1`

### `vec.max`

**vec.max(series)**

Largest value in a nonempty series of real values.

```jps
m = vec.max([3, 1, 2]);
```

**Output:** `m = 3`

### `vec.size`

**vec.size(data)**

Returns [rows, columns] for a row vector or rectangular matrix. An empty array has size [0, 0].

```jps
dimensiones = vec.size([[1, 2], [3, 4]]);
```

**Output:** `dimensiones = [2,2]`

### `vec.det`

**vec.det(matrix)**

Determinant of a nonempty square matrix of finite real or complex numbers. A flat vector is a row; only a single-element vector is square.

```jps
d = vec.det([[1, 2], [3, 4]]);
```

**Output:** `d = -2`

### `vec.dot`

**vec.dot(a, b)**

Matrix product; vectors are treated as single-row matrices. Requires compatible dimensions.

```jps
p = vec.dot([[1, 2]], [[3], [4]]);
```

**Output:** `p = 11`

### `vec.cross`

**vec.cross(x, y)**

Cross product of two three-component vectors of finite real or complex numbers. Accepts flat vectors, one-row matrices and one-column matrices; returns a flat row vector.

```jps
v = vec.cross([1, 0, 0], [0, 1, 0]);
```

**Output:** `v = [0, 0, 1]`

### `vec.flip`

**vec.flip(vectorOrMatrix)**

Transposes rows and columns; a vector is treated as one row.

```jps
t = vec.flip([[1, 2], [3, 4]]);
```

**Output:** `t = [[1,3],[2,4]]`

### `vec.transpose`

**vec.transpose(vectorOrMatrix)**

Transposes rows and columns; a vector is treated as one row.

```jps
t = vec.transpose([[1, 2], [3, 4]]);
```

**Output:** `t = [[1,3],[2,4]]`

### `vec.select`

**vec.select(data, rows?, cols?)**

Selects rows and columns; "*" or an omitted axis selects all indices. A flat vector is treated as one row.

```jps
s = vec.select([[1, 2], [3, 4]], "*", [1]);
```

**Output:** `s = [[2],[4]]`

## Attached data and date series

### `data.load`

**data.load(name, skipHeader?)**

Loads CSV as a string matrix or JSON as decoded values. The optional true argument skips a CSV header.

```jps
filas = data.load("medidas.csv", true);
```

**Output:** `filas = [["1","2"],["3","4"]] (if medidas.csv contains «x,y
1,2
3,4»)`

### `data.column`

**data.column(matrix, index)**

Extracts a column as a flat vector. Use vec.select(matrix, "*", [index]) to keep it as a column matrix.

```jps
columna = vec.select([["x", "y"], ["1", "2"]], "*", [0]);
```

**Output:** `columna = [["x"],["1"]]`

### `data.attribute`

**data.attribute(objects, path)**

Returns one attribute per object; a dotted path accesses nested objects.

```jps
nombres = data.attribute([{nombre: "Ana"}, {nombre: "Luis"}], "nombre");
```

**Output:** `nombres = ["Ana","Luis"]`

### `data.loadNumber`

**data.loadNumber(csvName, columnFrom1, skipHeader?)**

Loads a CSV column using a one-based ordinal as a numeric vector; invalid numeric cells cause an error.

```jps
xs = data.loadNumber("medidas.csv", 2, true);
```

**Output:** `xs = [2,4] (if medidas.csv contains «x,y
1,2
3,4»).`

### `data.loadTimes`

**data.loadTimes(csvName, columnFrom1, format, skipHeader?)**

Loads a CSV column using a one-based ordinal and returns ISO 8601 UTC strings. Use "timestamp" for Unix seconds.

```jps
fechas = data.loadTimes("fechas.csv", 1, "Y-m-d\\TH:i:s.v\\Z", true);
```

**Output:** `fechas = ["2026-10-18T22:00:00.000Z"]`

### `data.loadAttribute`

**data.loadAttribute(jsonName, path)**

Loads a JSON array and extracts the specified attribute from each object.

```jps
nombres = data.loadAttribute("personas.json", "nombre");
```

**Output:** `nombres = ["Ana","Luis"] (if personas.json contains [{"nombre":"Ana"},{"nombre":"Luis"}])`

### `data.parseTimes`

**data.parseTimes(values, format, timezone?)**

Parses dates using PHP format tokens and returns ISO 8601 UTC strings. Use "timestamp" to convert Unix seconds.

```jps
fechas = data.parseTimes(["2026-10-18T22:00:00.000Z"], "Y-m-d\\TH:i:s.v\\Z", "UTC");
```

**Output:** `fechas = ["2026-10-18T22:00:00.000Z"] (timezone is used only to parse the input date)`

## Complex mathematics

### `intdiv`

**intdiv(a, b)**

integer quotient of two real integers; fractional arguments or division by zero raise an error.

```jps
q = intdiv(7, 2);
```

**Output:** `q = 3`

### `abs`

**abs(z)**

Magnitude of a complex number.

```jps
m = abs(3+4i);
```

**Output:** `m = 5`

### `abs2`

**abs2(z)**

Squared magnitude of a complex number.

```jps
m2 = abs2(3+4i);
```

**Output:** `m2 = 25`

### `arg`

**arg(z)**

Argument or angle of a complex number in radians.

```jps
a = arg(1+1i);
```

**Output:** `a ≈ 0.785398`

### `real`

**real(z)**

Real component.

```jps
r = real(3+4i);
```

**Output:** `r = 3`

### `imag`

**imag(z)**

Imaginary component.

```jps
iPart = imag(3+4i);
```

**Output:** `iPart = 4`

### `conj`

**conj(z)**

Complex conjugate.

```jps
c = conj(3+4i);
```

**Output:** `c = 3-4i`

### `floor`

**floor(x)**

Lower integer using PHP floor; requires a real value.

```jps
n = floor(2.9);
```

**Output:** `n = 2`

### `ceil`

**ceil(x)**

Upper integer using PHP ceil; requires a real value.

```jps
n = ceil(2.1);
```

**Output:** `n = 3`

### `sin`

**sin(z)**

Complex sine.

```jps
s = sin(1);
```

**Output:** `s ≈ 0.841471`

### `cos`

**cos(z)**

Complex cosine.

```jps
c = cos(1);
```

**Output:** `c ≈ 0.540302`

### `tan`

**tan(z)**

Complex tangent.

```jps
t = tan(1);
```

**Output:** `t ≈ 1.557408`

### `asin`

**asin(z)**

Complex inverse sine.

```jps
a = asin(0.5);
```

**Output:** `a ≈ 0.523599 (a numerical imaginary residue may appear).`

### `acos`

**acos(z)**

Complex inverse cosine.

```jps
a = acos(0.5);
```

**Output:** `a ≈ 1.047198 (a numerical imaginary residue may appear).`

### `atan`

**atan(z)**

Complex inverse tangent.

```jps
a = atan(1);
```

**Output:** `a ≈ 0.785398`

### `sqrt`

**sqrt(z)**

Principal complex square root.

```jps
r = sqrt(-1);
```

**Output:** `r = -0+1i (equivalent to i).`

### `sinh`

**sinh(z)**

Complex hyperbolic sine.

```jps
s = sinh(1);
```

**Output:** `s ≈ 1.175201`

### `cosh`

**cosh(z)**

Complex hyperbolic cosine.

```jps
c = cosh(1);
```

**Output:** `c ≈ 1.543081`

### `tanh`

**tanh(z)**

Complex hyperbolic tangent.

```jps
t = tanh(1);
```

**Output:** `t ≈ 0.761594`

### `pow`

**pow(base, exponent)**

real or complex power, equivalent to the ^ operator; 0^0 and zero with a negative or complex exponent raise an error.

```jps
p = pow(2, 3);
```

**Output:** `p = 8`

### `log`

**log(z)**

Base-10 complex logarithm.

```jps
l = log(100);
```

**Output:** `l ≈ 2`

### `ln`

**ln(z)**

Natural complex logarithm.

```jps
l = ln(e);
```

**Output:** `l = 1`

### `logbase`

**logbase(z, base)**

Complex logarithm in the specified base.

```jps
l = logbase(8, 2);
```

**Output:** `l ≈ 3`

### `exp`

**exp(z)**

Complex exponential.

```jps
v = exp(1);
```

**Output:** `v ≈ 2.718282`

### `random`

**random(minimum?, maximum?)**

Random integer; when both bounds are supplied, they are inclusive.

```jps
seedRandom(userid + attemptid);
test_var = random();
```

**Output:** `seedRandom(userid + attemptid) = null; test_var = a random value reproducible for this user and attempt.`

### `seedRandom`

**seedRandom(seed?, mode?)**

Initializes the random generator; returns null.

```jps
seedRandom(userid + attemptid);
```

**Output:** `null; generator initialized with a reproducible seed for this user and attempt.`

## Bitwise logic

### `bit.and`

**bit.and(a, b)**

Bitwise AND of two signed integers. Inputs and result must be safe integers.

```jps
value = bit.and(12, 10);
```

**Output:** `value = 8`

### `bit.or`

**bit.or(a, b)**

Bitwise OR of two signed integers. Inputs and result must be safe integers.

```jps
value = bit.or(12, 10);
```

**Output:** `value = 14`

### `bit.xor`

**bit.xor(a, b)**

Bitwise exclusive OR of two signed integers. Inputs and result must be safe integers.

```jps
value = bit.xor(12, 10);
```

**Output:** `value = 6`

### `bit.not`

**bit.not(value)**

Bitwise complement of a signed integer, equal to -value - 1. Input and result must be safe integers.

```jps
value = bit.not(12);
```

**Output:** `value = -13`

## Strings

### `str.len`

**str.len(text)**

Length in bytes.

```jps
n = str.len("hola");
```

**Output:** `n = 4`

### `str.strpos`

**str.strpos(text, search, offset?)**

Position of the first match, or false.

```jps
p = str.strpos("casa", "sa");
```

**Output:** `p = 2`

### `str.stripos`

**str.stripos(text, search, offset?)**

First match without case sensitivity, or false.

```jps
p = str.stripos("Casa", "ca");
```

**Output:** `p = 0`

### `str.strrpos`

**str.strrpos(text, search, offset?)**

Position of the last match, or false.

```jps
p = str.strrpos("banana", "an");
```

**Output:** `p = 3`

### `str.substr`

**str.substr(text, offset, length?)**

Extracts a byte range by position and length.

```jps
s = str.substr("abcdef", 2, 3);
```

**Output:** `s = "cde"`

### `str.lower`

**str.lower(text)**

Converts ASCII letters to lowercase.

```jps
s = str.lower("HOLA");
```

**Output:** `s = "hola"`

### `str.upper`

**str.upper(text)**

Converts ASCII letters to uppercase.

```jps
s = str.upper("hola");
```

**Output:** `s = "HOLA"`

### `str.trim`

**str.trim(text, characters?)**

Removes whitespace or specified characters from both ends.

```jps
s = str.trim(" hola ");
```

**Output:** `s = "hola"`

### `str.ltrim`

**str.ltrim(text, characters?)**

Removes characters from the left end.

```jps
s = str.ltrim("---hola", "-");
```

**Output:** `s = "hola"`

### `str.rtrim`

**str.rtrim(text, characters?)**

Removes characters from the right end.

```jps
s = str.rtrim("hola---", "-");
```

**Output:** `s = "hola"`

### `str.explode`

**str.explode(separator, text, limit?)**

Splits text into an array.

```jps
partes = str.explode(",", "a,b,c");
```

**Output:** `partes = ["a","b","c"]`

### `str.implode`

**str.implode(separator, array)**

Joins array elements with a separator.

```jps
s = str.implode("-", ["a", "b"]);
```

**Output:** `s = "a-b"`

### `str.join`

**str.join(separator, array)**

Joins array elements with a separator.

```jps
s = str.join("-", ["a", "b"]);
```

**Output:** `s = "a-b"`

### `str.replace`

**str.replace(search, replacement, text)**

Replaces all occurrences; search and replacement may also be arrays.

```jps
s = str.replace("a", "o", "casa");
```

**Output:** `s = "coso"`

### `str.repeat`

**str.repeat(text, count)**

Repeats a string.

```jps
s = str.repeat("ab", 3);
```

**Output:** `s = "ababab"`

### `str.split`

**str.split(text, length?)**

Splits into byte chunks of the specified length; defaults to one.

```jps
v = str.split("abcd", 2);
```

**Output:** `v = ["ab","cd"]`

### `str.strcmp`

**str.strcmp(a, b)**

Case-sensitive lexical comparison; returns a negative value, zero or a positive value.

```jps
c = str.strcmp("a", "b");
```

**Output:** `c = -1`

### `str.strncmp`

**str.strncmp(a, b, length)**

Compares only the specified initial bytes.

```jps
c = str.strncmp("abc", "abd", 2);
```

**Output:** `c = 0`

### `str.strcasecmp`

**str.strcasecmp(a, b)**

Compares without case sensitivity.

```jps
c = str.strcasecmp("Casa", "casa");
```

**Output:** `c = 0`

### `str.substr_count`

**str.substr_count(text, search, offset?, length?)**

Counts occurrences in the specified range.

```jps
n = str.substr_count("banana", "an");
```

**Output:** `n = 2`

### `str.chunk_split`

**str.chunk_split(text, length?, separator?)**

Inserts a separator after every chunk, including the last one.

```jps
s = str.chunk_split("abcd", 2, "-");
```

**Output:** `s = "ab-cd-"`

### `str.printf`

**str.printf(format, ...values)**

Returns formatted text; it is an alias of sprintf and does not write to the console.

```jps
s = str.printf("Hola %s", "Ana");
```

**Output:** `s = "Hola Ana"`

### `str.intval`

**str.intval(value, base?)**

Converts to an integer using PHP rules; pass a string to select a base.

```jps
n = str.intval("ff", 16);
```

**Output:** `n = 255`

### `str.floatval`

**str.floatval(value)**

Converts to a real number using PHP rules.

```jps
x = str.floatval("1.5");
```

**Output:** `x = 1.5`

### `str.val`

**str.val(value)**

Converts to a string using PHP rules.

```jps
s = str.val("texto");
```

**Output:** `s = "texto"`

### `str.is_numeric`

**str.is_numeric(value)**

Reports whether the value is numeric or a numeric string.

```jps
ok = str.is_numeric("1.5");
```

**Output:** `ok = true`

### `str.number_format`

**str.number_format(number, decimals?, decimalSeparator?, thousandsSeparator?)**

Returns text with the specified numeric format.

```jps
s = str.number_format(1234.5, 2, ",", ".");
```

**Output:** `s = "1.234,50"`

## Dates

### `date.date`

**date.date(format, timestamp?)**

Formats a date; uses the current time when no timestamp is given.

```jps
s = date.date("Y-m-d", 0);
```

**Output:** `s = "1970-01-01" in UTC; depends on the time zone.`

### `date.time`

**date.time()**

Current Unix timestamp in seconds.

```jps
ahora = date.time();
```

**Output:** `ahora = current Unix timestamp (seconds).`

### `date.timestamp`

**date.timestamp()**

Current Unix timestamp in seconds.

```jps
ahora = date.timestamp();
```

**Output:** `ahora = current Unix timestamp (seconds).`

### `date.getdate`

**date.getdate(timestamp?)**

Returns an array with the parts of a date.

```jps
partes = date.getdate(0);
```

**Output:** `partes = {"seconds":0,"minutes":0,"hours":0,"mday":1,"wday":4,"mon":1,"year":1970,"yday":0,"weekday":"Thursday","month":"January","0":0} (in UTC; depends on the time zone).`

### `date.strtotime`

**date.strtotime(text, baseTimestamp?)**

Parses a date or time expression and returns a timestamp or false.

```jps
t = date.strtotime("2026-01-15");
```

**Output:** `t = 1768435200 in UTC; depends on the time zone.`

## PHP real mathematics

### `math.intdiv`

**math.intdiv(a, b)**

integer quotient of two real integers; rejects fractional arguments and division by zero.

```jps
q = math.intdiv(7, 2);
```

**Output:** `q = 3`

### `math.sin`

**math.sin(x)**

Real sine in radians.

```jps
s = math.sin(1);
```

**Output:** `s ≈ 0.841471`

### `math.cos`

**math.cos(x)**

Real cosine in radians.

```jps
c = math.cos(1);
```

**Output:** `c ≈ 0.540302`

### `math.tan`

**math.tan(x)**

Real tangent in radians.

```jps
t = math.tan(1);
```

**Output:** `t ≈ 1.557408`

### `math.asin`

**math.asin(x)**

Real inverse sine.

```jps
a = math.asin(0.5);
```

**Output:** `a ≈ 0.523599`

### `math.acos`

**math.acos(x)**

Real inverse cosine.

```jps
a = math.acos(0.5);
```

**Output:** `a ≈ 1.047198`

### `math.atan`

**math.atan(x)**

Real inverse tangent.

```jps
a = math.atan(1);
```

**Output:** `a ≈ 0.785398`

### `math.sqrt`

**math.sqrt(x)**

Real square root; a negative argument does not produce a complex number.

```jps
r = math.sqrt(9);
```

**Output:** `r = 3`

### `math.pow`

**math.pow(base, exponent)**

real power; rejects complex results, 0^0 and zero with a negative exponent.

```jps
p = math.pow(2, 3);
```

**Output:** `p = 8`

### `math.log`

**math.log(x, base?)**

Natural logarithm or logarithm in the specified base.

```jps
l = math.log(8, 2);
```

**Output:** `l = 3`

### `math.exp`

**math.exp(x)**

Real exponential.

```jps
v = math.exp(1);
```

**Output:** `v ≈ 2.718282`

### `math.abs`

**math.abs(x)**

Real absolute value.

```jps
v = math.abs(-3);
```

**Output:** `v = 3`

### `math.toBaseString`

**math.toBaseString(value, base, width?)**

Represent an integer in base 2..36. The optional width pads the digits with leading zeroes; a minus sign is not included in the width.

```jps
binary = math.toBaseString(13, 2, 8);
hex = math.toBaseString(255, 16);
```

**Output:** `binary = "00001101"; hex = "ff"`

### `math.parseBaseInt`

**math.parseBaseInt(text, base)**

Parse a signed integer string in base 2..36. Invalid digits and values outside the PHP integer range raise an error.

```jps
decimal = math.parseBaseInt("ff", 16);
binary = math.parseBaseInt("-101", 2);
```

**Output:** `decimal = 255; binary = -5`

### `math.random`

**math.random(minimum?, maximum?)**

PHP random integer with inclusive bounds.

```jps
math.seedRandom(userid + attemptid);
test_var = math.random();
```

**Output:** `math.seedRandom(userid + attemptid) = null; test_var = a random value reproducible for this user and attempt.`

### `math.seedRandom`

**math.seedRandom(seed?, mode?)**

Initializes the generator shared with random.

```jps
math.seedRandom(userid + attemptid);
```

**Output:** `null; generator initialized with a reproducible seed for this user and attempt.`
