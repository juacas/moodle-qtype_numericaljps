# Numerical JPS (`qtype_numericaljps`)

**Languages:** English · [Español](README.es.md)

**JPScript — JavaScript for Problem Scripting.** A JavaScript-like scripting language interpreted securely in PHP for generating parametric Moodle questions.


Numerical JPS is a Moodle numerical question type that runs a **JPScript** program when an attempt starts. The program receives input variables and produces values that can be inserted into the question text, answers, feedback, and hints. It can also define interactive plots. Grading follows Moodle's numerical question model: answer fractions, tolerances, and optional units.

A pretty visual presentation of the project capabilities and examples is available on the project website.
The project website is [https://juacas.github.io/moodle-qtype_numericaljps](https://juacas.github.io/moodle-qtype_numericaljps).

This README describes the current plugin. The [older JPScripter README](https://github.com/juacas/JPScripter) belongs to the standalone interpreter and describes syntax and functions that have since changed.

### Use for other modules

Other Moodle components should integrate JPScript contexts through the [shared context API](docs/context-api.md), without accessing its tables or persistence classes directly. The [attempt snapshot architecture](docs/attempt-snapshot-architecture.md) explains the structural change in commit `e479200`, its majpscript integration, and the remaining dependencies.

## Installation and use in Moodle

Install the plugin at `question/type/numericaljps`. It requires the Moodle version declared in [`version.php`](version.php) or newer and the `qtype_numerical` question type. Complete Moodle's database upgrade after installing or updating it.

To create a question:

1. Add a **Numerical JPS** question to the question bank.
2. In **JPScript context**, the card shows the selected context, its statistics, and links to usages and plots. **Edit** opens the IDE. **Manage contexts** opens the user's collection, where you can create contexts, search by name or description, sort, switch between cards and a table, inspect usages and plots, edit the description, and select a context. The current context is highlighted. Each context has a reusable UUID and a version number. A context referenced by a question cannot be deleted. The IDE can also save a copy. After deploying updated plugin files, run the Moodle upgrade so the context manager's AJAX services are registered.
3. Open the IDE, write the script, configure input variables, run it, and save the context.
4. Write the question text and numerical answers. Insert an output variable with `[name]`. Set each answer's grade and tolerance; configure units if needed.
5. Preview the question to check both value substitution and grading.

The script runs on the server at the start of an attempt. Its output variables and plot definitions are saved in the attempt state and restored when the question is shown again. Values can be substituted in the question text, general feedback, answers, answer feedback, and hints. An array inserted through `[name]` is displayed as a table. Paths such as `[object.property]` are also supported.

Saving a shared context preserves its UUID and increments its version. All linked questions use the update for new attempts. If more than one question definition or activity usage refers to the context, the IDE displays a warning while still allowing the save. Attempts that already started keep their saved variables and plots. Reference counts block deletion, but do not block edits to the script, plots, name, or description.

The **Download** icon on a context card or row exports its complete JSON: UUID, name, description, version, dates, script, input and output variables, attachments, plots, and data from the latest execution. **Upload** in the context manager imports that JSON using `jpscontext` validation without running the script. A new UUID creates a local context at version 1. If the UUID already belongs to the user, the manager requests confirmation and saves a new version of that context. If it belongs to another user, the manager offers to import a copy with a new UUID. The file's local database ID is ignored.

**Upload** on an individual context, including its card in the question form, replaces its content after confirmation, even when the JSON came from another person. It preserves the target UUID and linked questions. The API manages the local ID, version, and dates: the version increases and the original creation time remains. A user cannot replace someone else's context.

Before replacement, a review dialog explains the operation and warns about shared questions. Monaco compares the existing and imported JPScript on the right; the left side lists added, removed, and modified attachments and plots, including legacy `output_vars.plotdefs`. The replacement is saved only after confirmation.

In **Numerical JPS** settings, administrators can limit execution by steps (`10000` by default) and/or time (`500ms`, `2s`). The timer starts at the first script step. Exceeding a limit produces an execution error.

Minimal example:

```jps
base = 6;
height = 4;
area = base * height;
```

Question text: `Calculate the area of a rectangle with base [base] and height [height].` Correct answer: `[area]`. Moodle substitutes these markers with the values calculated for the attempt. The answer is graded using the question's tolerance and unit rules.

Answer tolerance can be nominal (`0.1`), relative (`5%`), or geometric (`5g`). Units are optional. Depending on the question settings, students can enter a unit beside the number or select it separately; penalties can apply to an incorrect unit.

### Expressions in student answers

The question setting **Allow expressions in answers** lets students prefix an answer with `=`. For example, `=2*pi` is evaluated before numerical grading. MAJPScript applies the same option to its numerical and short-text fields. Answers without `=` keep their existing meaning, including Moodle's unit and multiplier processing.

Answer expressions cannot access context variables and cannot contain assignments, control statements, arrays, or objects. They are limited to one scalar expression, 250 characters, 100 interpreter steps, and 250 generated characters. Functions that access context data, change execution, depend on time or randomness, or return collections are unavailable.

### Automatic attempt variables

The question adds `attemptstepid`, `questionid`, and `attemptid` as input variables. When the user is known, it also adds `userid`, `firstname`, and `lastname`. In the IDE, question and attempt identifiers are `0` when no attempt exists. Scripts may use these inputs to calculate further values.

For reproducible random values per user and attempt, seed the generator with `userid` and `attemptid` before calling `random`. Do not seed with `attemptstepid`: it changes on each response step.

```jps
seedRandom(userid + attemptid);
test_var = random();
```

## JPScript IDE

The IDE opens from the question's context selector and contains:

| Area | Purpose |
| --- | --- |
| Top toolbar | Context name and UUID, save, save as copy, exit, load the example, and switch theme. |
| Script | Monaco editor with syntax highlighting, completion, syntax checks, and an error list. `▶` runs the script. |
| Input Variables | Add, edit, and remove values passed to the script. A row without a name prevents execution. |
| Output Variables | Inspect the most recent run's values, including arrays and objects. |
| Plots | Create MathPlot or Plotly charts, rename a plot by double-clicking its identifier, and edit its visual settings or JSON definition. Each plot has a delete button. |
| Console (print) | Read `print()` output, errors, and the run summary; execute a short command and recall history with ↑/↓. |

Clicking `▶` validates the code and sends it to the server-side PHP interpreter. The summary reports steps, position, and execution result. Output variables and plots update after a run. The console can retain or clear its content between runs. Its command line suggests functions and variables as you type: `↑` and `↓` move through suggestions, `Tab` or `Enter` inserts the selected suggestion, and `Esc` closes the list. With the list closed, `Enter` runs the command. New output scrolls to the bottom when the console was already at the bottom; scrolling upward preserves the reader's position. Console commands use the available variables as context for exploration and do not replace the saved script.

Breakpoints can be set in the editor gutter. `⏭` continues to the next breakpoint and `⏹` ends the debugging session. **Running and saving are separate actions:** inspect the result, then save the context before closing the IDE.

## AI reference pack

The [AI skill and self-contained Markdown references](docs/ai/README.md) include a language guide generated from the Spanish README, built-in function catalogs generated from the installed packages, and complete JPScript, plot, attachment, and majpscript question examples.

## JPScript language reference

JPScript means **JavaScript for Problem Scripting**. It is JavaScript-like, but has its own secure PHP parser and interpreter. Simple statements end in `;`; functions and control blocks use `{ ... }`. Variable names start with a letter or `_` and may contain digits.

### Values, comments, and expressions

```jps
// Single-line comment; # also comments to the end of a line.
text = "hello";      // Single quotes are also supported.
active = true;
inactive = false;
integer = 12;
decimal = 1.2E-3;
imaginary = 2.5i;
complex = 2+3i;
circumference = pi * 2; // Also: π. The constant e is available.
```

JPScript values include real and complex numbers, strings, booleans, arrays, and objects. `+` adds numbers or concatenates strings. Operators include `+`, `-`, `*`, `/`, `==`, `!=`, `<`, `<=`, `>`, `>=`, `!`, `&&`, and `||`. Parentheses set precedence. Assignments and updates to variables, properties, or array elements can use `=`, `+=`, `-=`, `++`, and `--`.

Arrays use `[]`; objects use `{key: value}`. The `:` belongs to object properties; ordinary assignment uses `=`. Property and index access can be chained.

```jps
numbers = [2, 4, 6];
person = {name: "Ana", grades: [7, 8]};
first = numbers[0];
last = person.grades[1];
person.grades[0] = 9;
```

Array indices start at zero. Flat vectors and one-row or one-column matrices allow direct element access with one index:

```jps
row = [[3, 45, "e"]];
column = [[3], [45], ["e"]];
a = row[1];       // 45
b = column[1];    // 45
c = row[0][1];    // 45; explicit matrix indexing also works
```

In a matrix with several rows and columns, `matrix[i]` returns row `i`, and `matrix[i][j]` returns the cell. An out-of-range index causes a runtime error. An existing cell containing `null` retains that value.

### Control flow and user functions

```jps
if (first > 0) {
    print("positive");
} else {
    print("zero or negative");
}

for (j = 0; j < 3; j++) {
    print(j);
}

foreach (numbers as value) {
    print(value);
}

while (first < 5) {
    first++;
}

func twice(x) {
    return x * 2;
}
result = twice(4);
```

`func` and `function` are equivalent. Functions have local variables; within a function, `global name;` allows changes to a global variable. `unset name;` removes a global variable. Loops are subject to an execution-step limit to stop unbounded runs.

`var temporary = expression;` declares a value available during execution that is omitted from final `outputvars`. `var temporary;` is also accepted and initializes it to `null` for later assignment. For example, `var base = 10 - 5; result = base * 2;` exports `result = 10` but not `base`. Temporary `var` values are discarded even when execution ends through `halt` or an error. Inside a function, `var` is local, just like other assignments there.

### Available functions

JPScript numbers are represented as `Complex` values. The interpreter automatically normalizes `int` and `float` values from inputs and PHP function results, including nested arrays. Keys, numeric strings, booleans, and `null` are preserved. Before calling a PHP function with an `int` or `float` parameter, a real JPScript number is converted back to the required type; a number with a nonzero imaginary part cannot be converted to a real value. `JPScripter::normalizeNumbers()` and the PHP-call adapter centralize these rules.

Integer arguments, including those of `intdiv`, `random`, `round`'s decimal count and string lengths, must be finite real integers in the supported range. Fractional values cause an error instead of being truncated; explicitly apply `floor`, `ceil` or `round` when conversion is intended. `^` and `pow` share real and complex power semantics, with integer exponents evaluated by repeated squaring. Both reject `0^0` and zero raised to a negative or non-real exponent. `math.pow` accepts real inputs and requires a real result.

The function names below come from the registry in [`JPScript/JPScripter.php`](JPScript/JPScripter.php). Prefixed functions use dot notation, for example `str.upper("hello")`. The appendix gives each registered function's signature, description, example, and output.

| Group | Functions |
| --- | --- |
| Output and control | `print(...)` writes to the console; `halt(message)` ends execution; `info()` reports metadata, `info("functions")` lists available names, and `bp(steps)` helps IDE breakpoints. |
| Conversion and arrays | `str(x)`, `toString(x)`, `toNumber(x)`, `array(...)`, `len(array)`, `range(start, end, step)`, `sample(array, functionName)`. |
| Mathematics | `min(...)`, `max(...)`, `round(x, decimals)`, `intdiv(a,b)`, `floor(x)`, `ceil(x)`, `abs(x)`, `abs2(x)`, `arg(x)`, `real(x)`, `imag(x)`, `conj(x)`, `sin(x)`, `cos(x)`, `tan(x)`, `asin(x)`, `acos(x)`, `atan(x)`, `sqrt(x)`, `sinh(x)`, `cosh(x)`, `tanh(x)`, `pow(a,b)`, `log(x)`, `ln(x)`, `logbase(x,base)`, `exp(x)`, `random(...)`, `seedRandom(seed)`. |
| Bitwise logic | `bit.and(a,b)`, `bit.or(a,b)`, `bit.xor(a,b)`, `bit.not(value)`. |
| Vectors and matrices | `vec.sum(v)`, `vec.mean(v)`, `vec.median(v)`, `vec.variance(v, sample)`, `vec.stddev(v, sample)`, `vec.min(v)`, `vec.max(v)`, `vec.size(data)`, `vec.det(matrix)`, `vec.dot(a,b)`, `vec.cross(x,y)`, `vec.flip(v)`, `vec.transpose(v)`, `vec.select(data,rows,cols)`, `toPoints(xs,ys)`, `fromPoints(points)`. |
| Attachments (`data.`) | `load(name, skipHeader)`, `column(matrix, index)` (**Deprecated**), `attribute(array, path)`, `loadNumber(name, column, skipHeader)`, `loadTimes(csvName, column, format, skipHeader)`, `loadAttribute(name, path)`, `parseTimes(texts, format, timezone)`. |
| Strings (`str.`) | `len`, `strpos`, `stripos`, `strrpos`, `substr`, `lower`, `upper`, `trim`, `ltrim`, `rtrim`, `explode`, `implode`, `join`, `replace`, `repeat`, `split`, `strcmp`, `strncmp`, `strcasecmp`, `substr_count`, `chunk_split`, `printf`, `intval`, `floatval`, `val`, `is_numeric`, `number_format`. |
| Dates (`date.`) | `date`, `time`, `getdate`, `strtotime`, `timestamp`. |
| PHP mathematics (`math.`) | `intdiv`, `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `sqrt`, `pow`, `log`, `exp`, `abs`, `random`, `seedRandom`. |

`range()` includes the end value when the progression reaches it. `str.explode(separator, text)` and `str.implode(separator, array)` use PHP's argument order. Unprefixed complex-number functions operate on JPScript's numeric type; `math.` exposes PHP math functions. `sample(values, "twice")` calls the named function for each value. Run `print(info("functions"));` to see the installed catalog. `info("functionHelp")` returns signatures, descriptions, examples, and outputs; the IDE uses them for completion help. Results that depend on randomness or the clock are shown as ranges or variable values. Attachment examples state the assumed file content.

`vec.mean`, `vec.median`, `vec.variance`, `vec.stddev`, `vec.min`, and `vec.max` accept nonempty vectors of real numbers. Variance and standard deviation use the population formula by default; a second argument of `true` requests the sample formula. `data.parseTimes(texts, format, timezone?)` parses PHP date-format tokens, rejects invalid dates, and returns UTC ISO 8601 strings, such as `2026-10-18T22:00:00.000Z`. With format `"timestamp"`, it converts integer Unix seconds. `data.loadTimes(csvName, column, format, skipHeader?)` applies the format to a CSV column selected by 1-based ordinal. MathPlot recognizes ISO 8601 X values; set `axes.xType = "date"` to treat numeric values as Unix seconds. Plotly recognizes ISO 8601 strings; set `layout.xaxis.type = "date"` for numbers. Set `axes.xDateFormat` to customize MathPlot date labels using D3 formatting (default `%Y-%m-%d`).

`info("functions")` returns the full list of registered names.

### Complex numbers, vectors, and matrices

A number can have an imaginary part with the `i` suffix. Expressions and arrays can mix real and complex numbers. Unprefixed math functions handle complex numbers; `real` and `imag` extract components, `conj` returns the conjugate, `abs` the magnitude, and `arg` the angle in radians.

```jps
z = 3+4i;
sum = z + (1-2i); // 4+2i
magnitude = abs(z); // 5
realPart = real(z); // 3
imaginaryPart = imag(z); // 4
conjugate = conj(z); // 3-4i
```

For all `vec.*` functions, `[a, b, c, d]` is a 1×4 row vector, equivalent to `[[a, b, c, d]]`. A 4×1 column is written `[[a], [b], [c], [d]]` or created with `vec.transpose([a, b, c, d])`. Transpose swaps rows and columns. `vec.dot` performs matrix multiplication and requires matching inner dimensions; a 1×1 result is returned as a scalar.

```jps
row = [1, 2, 3];
column = vec.transpose(row); // [[1], [2], [3]]
product = vec.dot(row, column); // 14
matrix = [[1, 2], [3, 4]];
transposed = vec.transpose(matrix); // [[1, 3], [2, 4]]
```

`vec.size(data)` returns `[rows, columns]`: both `vec.size([1, 2, 3])` and `vec.size([[1, 2, 3]])` return `[1, 3]`, while `vec.size([[1], [2], [3]])` returns `[3, 1]`. `[]` returns `[0, 0]`; `[[]]` returns `[1, 0]`. A matrix with uneven row lengths is an error.

`vec.select(data, rows, cols)` selects indexed rows and columns in the requested order. Its second argument is `rows`, its third `cols`; each takes a list of zero-based indices or `"*"` for all. Both default to `"*"`, and indices may repeat. Selecting one row returns a flat vector. Selecting multiple rows returns a matrix, even when only one column was selected, preserving column orientation. `vec.select([a, b])` and `vec.select([[a, b]])` return the same form.

```jps
matrix = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
a = vec.select(matrix, [2, 0], [1, 2]); // [[8, 9], [2, 3]]
b = vec.select(matrix, "*", [1]);       // [[2], [5], [8]]
v = vec.select([10, 20, 30], [0], [2, 0]); // [30, 10]
v2 = vec.select([[10, 20, 30]], [0], [2, 0]); // [30, 10]
```

Indices must be valid integers. Ragged matrices are rejected.

### Plots

Plots live in the context's `plots` section, separate from the script. **＋** in the **Plots** panel offers MathPlot, Plotly, and external URL. A plot identifier is unique and can be changed by double-clicking its name. **Edit** opens its visual editor, **</>** opens the definition's JSON, and **✖** deletes the plot. Save the context to retain changes. Put `[plot-parabola]` in the question text to show the plot named `parabola`.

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

The script calculates final variables such as `xs` and `ys`. Each `{"ref":"xs"}` resolves to `output_vars.xs` at render time. Inline series remain in the definition. If a reference is missing, the chart displays the absent variable's name. Full MathPlot options are documented in [`docs/mathplotWidget.md`](docs/mathplotWidget.md).

In the visual MathPlot editor, each series can be entered as **XY Points** (coordinate pairs with labels and attributes) or **X/Y Arrays** (inline vectors or output variables). Color and Fill controls include an **Alpha** slider.

#### Expressions in MathPlot configuration

MathPlot numeric fields accept numbers and expressions. They can combine operators, parentheses, constants such as `pi`, and scalar values produced by the script. Type an expression in the editor's numeric field; the variable selector helps locate available values. Scalar object attributes such as `param.m` are supported.

For example, if the script calculates `Ac`, `fc`, and `plot_xmax`, configure a function and its limits as follows:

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

The same expression form works in other numeric values, such as plot height, point size, line width, domains, zoom limits, and grid spacing: `Ac / 2`, `2 * fc`, or `param.m + 1`. Text fields, colors, and other nonnumeric options continue to expect their normal values.

### External URL

Choose **Add external URL** to open its dedicated editor. Enter a literal HTTP(S) URL or select a string from `outputvars`. When you open or paste a literal URL with query arguments, the editor separates them into **URL parameters** for individual editing. Parameters can be edited as **Key/value**, including a separate variable selector for each value, or as an **Object**, using an `outputvars` object or inline JSON. The selectors also show nested attributes such as `params.pulse`. In the saved definition, an entire object can be referenced with `"params": {"ref": "urlparams"}`. The editor shows current variable values read-only and previews the resulting URL. References resolve again when the question draws the plot. The floating button maximizes the iframe and restores it. Cancelling creation does not add a plot.

```json
{
  "plots": {
    "external-view": {
      "engine": "iframe",
      "definition": {
        "url": {"ref": "page"},
        "params": {"points": {"ref": "xs"}, "mode": "detail"},
        "aspect-ratio": "16:9",
        "title": "External view"
      }
    }
  }
}
```

`page` must contain a URL. Compound parameter values are serialized as JSON. The destination page must allow iframe embedding. The iframe uses the available width; its height follows `aspect-ratio`, which defaults to `16:9` and also accepts ratios such as `4:3`. All MathPlot, Plotly, and external URL plots have a floating maximize/restore button. Escape also exits full-screen mode.

Legacy contexts using `plotdefs = [...]` or `plotdefs = {identifier: {...}}` still render. Both forms show **Migrate** in the **Plots** panel. After running the script, the action can move those definitions into the context and remove the assignment from the script. Object keys are preserved as plot identifiers even when `name` is missing or different. Automatic conversion handles literals, arithmetic on constant numbers, and direct references to final variables. For plot expressions that depend on functions or other variables, create a final JPScript variable first. If a definition cannot be converted, the message identifies the field and expression to review. Attempts already in progress retain the plot definition saved with that attempt.

Plotly rendering enforces `responsive: true` and `displaylogo: false`.

## CSV and JSON data attachments

The 📎 button in the IDE toolbar opens the attachment manager. File names appear on the left and can be renamed with a double-click. **Upload** opens a file; **Create new** prepares an empty, untyped one. The right panel has **Formatted view** and **Source code** tabs. Formatted view uses Monaco for JSON editing with line numbers, folding, and validation, or an editable CSV table with controls to add and delete rows and columns. Source code allows pasting or editing raw text. Both tabs keep the same content synchronized. Pasted content is identified as JSON if it starts with `{` or `[`, or CSV if it has comma- or semicolon-separated columns. **Empty** clears the editor and **Save** applies the name and content to the attachment; then save the JPScript context as well. The limits are 20 UTF-8 files, 256 KiB per file, and 1 MiB total. Older contexts have `files: {}`.

```jps
rows = data.load("measurements.csv", true); // true skips the header row.
firstColumns = vec.select(rows, "*", [0, 1]); // Matrix with two columns.
xs = data.loadNumber("measurements.csv", 1, true); // Numeric vector.
ys = data.loadNumber("measurements.csv", 2, true);
times = data.loadTimes("measurements.csv", 1, "Y-m-d\\TH:i:s.v\\Z", true); // ISO 8601 UTC.
unixTimes = data.parseTimes([1792360800], "timestamp");

people = data.load("people.json");
names = data.attribute(people, "name");
cities = data.attribute(people, "address.city");

// Extract directly, without an intermediate variable:
xs = data.loadNumber("measurements.csv", 1, true);
cities = data.loadAttribute("people.json", "address.city");
```

`data.load(name)` returns a string matrix for CSV and decoded values for JSON. CSV parsing handles quotes, separators, and embedded newlines; all rows must have the same width. The first row is included unless the second argument is `true`. **`data.column` is deprecated**: use `vec.select(matrix, "*", [index])` to retain a one-column matrix; `data.column` returned a flat vector. `data.attribute(array, path)` returns a vector of attribute values. These functions read only attachments in the context; they cannot access filesystem paths or URLs.

`data.loadNumber(csvName, column, skipHeader?)` directly extracts a CSV column and converts it to numbers, rejecting nonnumeric values. The column number is 1-based. `data.loadTimes(csvName, column, format, skipHeader?)` parses the 1-based CSV column into UTC ISO 8601 strings; `"timestamp"` interprets integer Unix seconds, and other formats follow PHP date-format tokens. `data.loadAttribute(jsonName, path)` extracts an attribute from every object in a JSON array. `data.column` and matrix indices remain zero-based. The optional `skipHeader` defaults to `false`.

## Command-line interpreter

You can run the interpreter outside Moodle to test the language. From the plugin directory:

```bash
printf '%s\n' '{"script":"a = 3; print(a);","context":{"vars":{}}}' \
    | php JPScript/jpscriptercli.php
```

The JSON input accepts `script` or `scriptFile`, and optionally `context.vars` and `context.files` in the IDE attachment format. `scriptFile` takes precedence over `script`. Optional `executionLimit` sets a CLI step or time limit; the default is 10,000 steps. The response includes `terminated`, `vars`, `output`, and `steps`; `halt()` adds `reason`. Errors appear in `error`. The CLI neither saves Moodle contexts nor substitutes question markers.

## Relevant code

- [`questiontype.php`](questiontype.php) and [`question.php`](question.php): configuration, substitution, and grading.
- [`classes/jpscontext.php`](classes/jpscontext.php) and [`classes/jpscontextmanager.php`](classes/jpscontextmanager.php): context data and persistence.
- [`JPScript/Lexer.php`](JPScript/Lexer.php), [`JPScript/Parser.php`](JPScript/Parser.php), and [`JPScript/JPScripter.php`](JPScript/JPScripter.php): language and execution.
- [`amd/src/jps/jpscriptIDE.js`](amd/src/jps/jpscriptIDE.js): IDE interface.

### AMD formatting and lint

The AMD sources in `amd/src` use the pinned Prettier configuration in `.prettierrc.json` and Moodle's ESLint rules. From this plugin checkout inside a Moodle source tree, run `tools/format-amd.sh` before committing JavaScript changes. The script applies safe ESLint fixes, formats the sources with Prettier 3.10.1, and checks for zero ESLint warnings. It uses Moodle's root `node_modules`, so install Moodle's Node dependencies first.

CI checks the same format with `npx --yes prettier@3.10.1 --check "plugin/amd/src/**/*.js" --config plugin/.prettierrc.json` and runs Moodle Grunt with `--max-lint-warnings 0`. The plugin's `.eslintrc` keeps Moodle's formatting rules while limiting exceptions for existing non-formatting patterns to the affected files.

## Appendix: JPScript built-in function catalog

This catalog documents the names returned by `info("functions")` in this release. Each entry includes the signature, description, example, and output supplied by its function package's `help.en.json`. An optional argument has `?`; `...` accepts multiple values. Array indices start at zero. Attachment examples assume the named file content. `str.*`, `date.*`, and `math.*` delegate to corresponding PHP functions and may report the same errors for invalid arguments.

### Execution, conversion and arrays

#### `print`

**print(...values)**

Writes each value to the console as text.

```jps
print("Area", 12);
```

**Output:** `Console:
Area
12`

#### `info`

**info(section?)**

Without an argument, returns version and counts; "functions" lists functions, "functionHelp" returns signatures and help, and "extensions" lists packages.

```jps
version = info().version;
```

**Output:** `version = "1.0.0"`

#### `sample`

**sample(array, functionName)**

Calls the named function for every item; an array item is spread into arguments.

```jps
roots = sample([1, 4], "sqrt");
```

**Output:** `roots = [1,2]`

#### `halt`

**halt(message?)**

Stops execution immediately with an optional reason.

```jps
halt("end");
```

**Output:** `Execution stopped with reason “end”.`

#### `bp`

**bp(minimumSteps?)**

Stops execution if the step count exceeds the minimum; used by the debugger.

```jps
bp(20);
```

**Output:** `null; execution continues until the step count exceeds 20.`

#### `str`

**str(value)**

Converts a value to text; arrays are encoded as JSON.

```jps
text = str([1, 2]);
```

**Output:** `text = "[1,2]"`

#### `toString`

**toString(value)**

Converts a value to text; arrays are encoded as JSON.

```jps
text = toString([1, 2]);
```

**Output:** `text = "[1,2]"`

#### `toNumber`

**toNumber(value)**

Converts numbers, booleans and numeric strings; converts arrays recursively. A nonnumeric string becomes zero.

```jps
valores = toNumber(["1.5", "2"]);
```

**Output:** `valores = [1.5,2]`

#### `array`

**array(...values)**

Builds an array from the arguments.

```jps
v = array(2, 4, 6);
```

**Output:** `v = [2,4,6]`

#### `len`

**len(array, mode?)**

Counts elements; the optional mode uses PHP count constants.

```jps
n = len([4, 5, 6]);
```

**Output:** `n = 3`

#### `range`

**range(start, end?, step?)**

Returns a numeric progression, including the end when reached. One argument starts at zero. Arguments must be numbers.

```jps
v = range(1, 5, 2);
```

**Output:** `v = [1,3,5]`

#### `min`

**min(...values)**

Returns the smallest value after numeric conversion; accepts the arguments supported by PHP min.

```jps
m = min(3, 8, 2);
```

**Output:** `m = 2`

#### `max`

**max(...values)**

Returns the largest value after numeric conversion.

```jps
m = max(3, 8, 2);
```

**Output:** `m = 8`

#### `round`

**round(numberOrArray, decimals?)**

Rounds a complex number or each array element; defaults to zero decimal places.

```jps
r = round(3.14159, 2);
```

**Output:** `r = 3.14`

#### `toPoints`

**toPoints(xs, ys)**

Pairs values up to the shorter array length into {x, y} objects.

```jps
p = toPoints([1, 2], [3, 4]);
```

**Output:** `p = [{"x":1,"y":3},{"x":2,"y":4}]`

#### `fromPoints`

**fromPoints(points)**

Extracts x_data and y_data from an array of objects with x and y properties.

```jps
s = fromPoints([{x: 1, y: 3}]);
```

**Output:** `s = {"x_data":[1],"y_data":[3]}`

### Vectors and matrices

#### `vec.sum`

**vec.sum(vectorOrMatrix)**

Adds all numeric elements, including rows of a matrix.

```jps
s = vec.sum([[1, 2], [3, 4]]);
```

**Output:** `s = 10`

#### `vec.mean`

**vec.mean(series)**

Arithmetic mean of a nonempty series of real values.

```jps
m = vec.mean([1, 2, 6]);
```

**Output:** `m = 3`

#### `vec.median`

**vec.median(series)**

Median of a nonempty series of real values.

```jps
m = vec.median([1, 6, 2]);
```

**Output:** `m = 2`

#### `vec.variance`

**vec.variance(series, sample?)**

Population variance; when sample is true, uses n - 1 for sample variance.

```jps
v = vec.variance([1, 2, 3]);
```

**Output:** `v = 0.666667`

#### `vec.stddev`

**vec.stddev(series, sample?)**

Population standard deviation; when sample is true, uses sample deviation.

```jps
d = vec.stddev([1, 2, 3]);
```

**Output:** `d ≈ 0.816497`

#### `vec.min`

**vec.min(series)**

Smallest value in a nonempty series of real values.

```jps
m = vec.min([3, 1, 2]);
```

**Output:** `m = 1`

#### `vec.max`

**vec.max(series)**

Largest value in a nonempty series of real values.

```jps
m = vec.max([3, 1, 2]);
```

**Output:** `m = 3`

#### `vec.size`

**vec.size(data)**

Returns [rows, columns] for a row vector or rectangular matrix. An empty array has size [0, 0].

```jps
dimensiones = vec.size([[1, 2], [3, 4]]);
```

**Output:** `dimensiones = [2,2]`

#### `vec.det`

**vec.det(matrix)**

Returns the determinant of a nonempty square matrix of finite real or complex numbers. A flat vector is a row, so only a one-element vector is square.

```jps
d = vec.det([[1, 2], [3, 4]]); // -2
```

#### `vec.dot`

**vec.dot(a, b)**

Matrix product; vectors are treated as single-row matrices. Requires compatible dimensions.

```jps
p = vec.dot([[1, 2]], [[3], [4]]);
```

**Output:** `p = 11`

#### `vec.cross`

**vec.cross(x, y)**

Returns the cross product of two three-component vectors as a flat row vector. Inputs may be flat vectors, one-row matrices or one-column matrices, containing finite real or complex numbers.

```jps
v = vec.cross([1, 0, 0], [0, 1, 0]); // [0, 0, 1]
```

#### `vec.flip`

**vec.flip(vectorOrMatrix)**

Transposes rows and columns; a vector is treated as one row.

```jps
t = vec.flip([[1, 2], [3, 4]]);
```

**Output:** `t = [[1,3],[2,4]]`

#### `vec.transpose`

**vec.transpose(vectorOrMatrix)**

Transposes rows and columns; a vector is treated as one row.

```jps
t = vec.transpose([[1, 2], [3, 4]]);
```

**Output:** `t = [[1,3],[2,4]]`

#### `vec.select`

**vec.select(data, rows?, cols?)**

Selects rows and columns; "*" or an omitted axis selects all indices. A flat vector is treated as one row.

```jps
s = vec.select([[1, 2], [3, 4]], "*", [1]);
```

**Output:** `s = [[2],[4]]`

### Attached data and date series

#### `data.load`

**data.load(name, skipHeader?)**

Loads CSV as a string matrix or JSON as decoded values. The optional true argument skips a CSV header.

```jps
filas = data.load("measurements.csv", true);
```

**Output:** `filas = [["1","2"],["3","4"]] (if measurements.csv contains "x,y
1,2
3,4")`

#### `data.column`

**data.column(matrix, index)**

Extracts a column as a flat vector. Use vec.select(matrix, "*", [index]) to keep it as a column matrix.

```jps
column = vec.select([["x", "y"], ["1", "2"]], "*", [0]);
```

**Output:** `column = [["x"],["1"]]`

#### `data.attribute`

**data.attribute(objects, path)**

Returns one attribute per object; a dotted path accesses nested objects.

```jps
names = data.attribute([{name: "Ana"}, {name: "Luis"}], "name");
```

**Output:** `names = ["Ana","Luis"]`

#### `data.loadNumber`

**data.loadNumber(csvName, columnFrom1, skipHeader?)**

Loads a CSV column using a one-based ordinal as a numeric vector; invalid numeric cells cause an error.

```jps
xs = data.loadNumber("measurements.csv", 2, true);
```

**Output:** `xs = [2,4] (if measurements.csv contains "x,y
1,2
3,4").`

#### `data.loadTimes`

**data.loadTimes(csvName, columnFrom1, format, skipHeader?)**

Loads a CSV column using a one-based ordinal and returns ISO 8601 UTC strings. Use "timestamp" for Unix seconds.

```jps
dates = data.loadTimes("dates.csv", 1, "Y-m-d\\TH:i:s.v\\Z", true);
```

**Output:** `dates = ["2026-10-18T22:00:00.000Z"]`

#### `data.loadAttribute`

**data.loadAttribute(jsonName, path)**

Loads a JSON array and extracts the specified attribute from each object.

```jps
names = data.loadAttribute("people.json", "name");
```

**Output:** `names = ["Ana","Luis"] (if people.json contains [{"name":"Ana"},{"name":"Luis"}])`

#### `data.parseTimes`

**data.parseTimes(values, format, timezone?)**

Parses dates using PHP format tokens and returns ISO 8601 UTC strings. Use "timestamp" to convert Unix seconds.

```jps
dates = data.parseTimes(["2026-10-18T22:00:00.000Z"], "Y-m-d\\TH:i:s.v\\Z", "UTC");
```

**Output:** `dates = ["2026-10-18T22:00:00.000Z"] (timezone is used only to parse the input date)`

### Bitwise logic

These functions operate on signed integers using two's complement. Arguments and results must be within `-(2^53-1)` to `2^53-1`, as well as the PHP integer range, to remain representable by JPScript numbers. Fractions, non-real values and results outside the range raise an error. To complement a fixed-width unsigned value, mask the result, for example `bit.and(bit.not(12), 255)` returns `243`.

#### `bit.and`

**bit.and(a, b)** performs bitwise AND. Example: `value = bit.and(12, 10);` → `value = 8`.

#### `bit.or`

**bit.or(a, b)** performs bitwise OR. Example: `value = bit.or(12, 10);` → `value = 14`.

#### `bit.xor`

**bit.xor(a, b)** performs bitwise exclusive OR. Example: `value = bit.xor(12, 10);` → `value = 6`.

#### `bit.not`

**bit.not(value)** returns the bitwise complement, `-value - 1`. Example: `value = bit.not(12);` → `value = -13`.

### Complex mathematics

#### `intdiv`

**intdiv(a, b)**

Integer quotient; fractional arguments and division by zero raise an error.

```jps
q = intdiv(7, 2);
```

**Output:** `q = 3`

#### `abs`

**abs(z)**

Magnitude of a complex number.

```jps
m = abs(3+4i);
```

**Output:** `m = 5`

#### `abs2`

**abs2(z)**

Squared magnitude of a complex number.

```jps
m2 = abs2(3+4i);
```

**Output:** `m2 = 25`

#### `arg`

**arg(z)**

Argument or angle of a complex number in radians.

```jps
a = arg(1+1i);
```

**Output:** `a ≈ 0.785398`

#### `real`

**real(z)**

Real component.

```jps
r = real(3+4i);
```

**Output:** `r = 3`

#### `imag`

**imag(z)**

Imaginary component.

```jps
iPart = imag(3+4i);
```

**Output:** `iPart = 4`

#### `conj`

**conj(z)**

Complex conjugate.

```jps
c = conj(3+4i);
```

**Output:** `c = 3-4i`

#### `floor`

**floor(x)**

Lower integer using PHP floor; requires a real value.

```jps
n = floor(2.9);
```

**Output:** `n = 2`

#### `ceil`

**ceil(x)**

Upper integer using PHP ceil; requires a real value.

```jps
n = ceil(2.1);
```

**Output:** `n = 3`

#### `sin`

**sin(z)**

Complex sine.

```jps
s = sin(1);
```

**Output:** `s ≈ 0.841471`

#### `cos`

**cos(z)**

Complex cosine.

```jps
c = cos(1);
```

**Output:** `c ≈ 0.540302`

#### `tan`

**tan(z)**

Complex tangent.

```jps
t = tan(1);
```

**Output:** `t ≈ 1.557408`

#### `asin`

**asin(z)**

Complex inverse sine.

```jps
a = asin(0.5);
```

**Output:** `a ≈ 0.523599 (a numerical imaginary residue may appear).`

#### `acos`

**acos(z)**

Complex inverse cosine.

```jps
a = acos(0.5);
```

**Output:** `a ≈ 1.047198 (a numerical imaginary residue may appear).`

#### `atan`

**atan(z)**

Complex inverse tangent.

```jps
a = atan(1);
```

**Output:** `a ≈ 0.785398`

#### `sqrt`

**sqrt(z)**

Principal complex square root.

```jps
r = sqrt(-1);
```

**Output:** `r = -0+1i (equivalent to i).`

#### `sinh`

**sinh(z)**

Complex hyperbolic sine.

```jps
s = sinh(1);
```

**Output:** `s ≈ 1.175201`

#### `cosh`

**cosh(z)**

Complex hyperbolic cosine.

```jps
c = cosh(1);
```

**Output:** `c ≈ 1.543081`

#### `tanh`

**tanh(z)**

Complex hyperbolic tangent.

```jps
t = tanh(1);
```

**Output:** `t ≈ 0.761594`

#### `pow`

**pow(base, exponent)**

Real or complex power, equivalent to `^`. `0^0` and zero raised to a negative or non-real exponent raise an error.

```jps
p = pow(2, 3);
```

**Output:** `p = 8`

#### `log`

**log(z)**

Base-10 complex logarithm.

```jps
l = log(100);
```

**Output:** `l ≈ 2`

#### `ln`

**ln(z)**

Natural complex logarithm.

```jps
l = ln(e);
```

**Output:** `l = 1`

#### `logbase`

**logbase(z, base)**

Complex logarithm in the specified base.

```jps
l = logbase(8, 2);
```

**Output:** `l ≈ 3`

#### `exp`

**exp(z)**

Complex exponential.

```jps
v = exp(1);
```

**Output:** `v ≈ 2.718282`

#### `random`

**random(minimum?, maximum?)**

Random integer; when both bounds are supplied, they are inclusive.

```jps
seedRandom(userid + attemptid);
test_var = random();
```

**Output:** `seedRandom(userid + attemptid) = null; test_var = a random value reproducible for this user and attempt.`

#### `seedRandom`

**seedRandom(seed?, mode?)**

Initializes the random generator; returns null.

```jps
seedRandom(userid + attemptid);
```

**Output:** `null; generator initialized with a reproducible seed for this user and attempt.`

### Strings

#### `str.len`

**str.len(text)**

Length in bytes.

```jps
n = str.len("hola");
```

**Output:** `n = 4`

#### `str.strpos`

**str.strpos(text, search, offset?)**

Position of the first match, or false.

```jps
p = str.strpos("casa", "sa");
```

**Output:** `p = 2`

#### `str.stripos`

**str.stripos(text, search, offset?)**

First match without case sensitivity, or false.

```jps
p = str.stripos("Casa", "ca");
```

**Output:** `p = 0`

#### `str.strrpos`

**str.strrpos(text, search, offset?)**

Position of the last match, or false.

```jps
p = str.strrpos("banana", "an");
```

**Output:** `p = 3`

#### `str.substr`

**str.substr(text, offset, length?)**

Extracts a byte range by position and length.

```jps
s = str.substr("abcdef", 2, 3);
```

**Output:** `s = "cde"`

#### `str.lower`

**str.lower(text)**

Converts ASCII letters to lowercase.

```jps
s = str.lower("HOLA");
```

**Output:** `s = "hola"`

#### `str.upper`

**str.upper(text)**

Converts ASCII letters to uppercase.

```jps
s = str.upper("hola");
```

**Output:** `s = "HOLA"`

#### `str.trim`

**str.trim(text, characters?)**

Removes whitespace or specified characters from both ends.

```jps
s = str.trim(" hola ");
```

**Output:** `s = "hola"`

#### `str.ltrim`

**str.ltrim(text, characters?)**

Removes characters from the left end.

```jps
s = str.ltrim("---hola", "-");
```

**Output:** `s = "hola"`

#### `str.rtrim`

**str.rtrim(text, characters?)**

Removes characters from the right end.

```jps
s = str.rtrim("hola---", "-");
```

**Output:** `s = "hola"`

#### `str.explode`

**str.explode(separator, text, limit?)**

Splits text into an array.

```jps
partes = str.explode(",", "a,b,c");
```

**Output:** `partes = ["a","b","c"]`

#### `str.implode`

**str.implode(separator, array)**

Joins array elements with a separator.

```jps
s = str.implode("-", ["a", "b"]);
```

**Output:** `s = "a-b"`

#### `str.join`

**str.join(separator, array)**

Joins array elements with a separator.

```jps
s = str.join("-", ["a", "b"]);
```

**Output:** `s = "a-b"`

#### `str.replace`

**str.replace(search, replacement, text)**

Replaces all occurrences; search and replacement may also be arrays.

```jps
s = str.replace("a", "o", "casa");
```

**Output:** `s = "coso"`

#### `str.repeat`

**str.repeat(text, count)**

Repeats a string.

```jps
s = str.repeat("ab", 3);
```

**Output:** `s = "ababab"`

#### `str.split`

**str.split(text, length?)**

Splits into byte chunks of the specified length; defaults to one.

```jps
v = str.split("abcd", 2);
```

**Output:** `v = ["ab","cd"]`

#### `str.strcmp`

**str.strcmp(a, b)**

Case-sensitive lexical comparison; returns a negative value, zero or a positive value.

```jps
c = str.strcmp("a", "b");
```

**Output:** `c = -1`

#### `str.strncmp`

**str.strncmp(a, b, length)**

Compares only the specified initial bytes.

```jps
c = str.strncmp("abc", "abd", 2);
```

**Output:** `c = 0`

#### `str.strcasecmp`

**str.strcasecmp(a, b)**

Compares without case sensitivity.

```jps
c = str.strcasecmp("Casa", "casa");
```

**Output:** `c = 0`

#### `str.substr_count`

**str.substr_count(text, search, offset?, length?)**

Counts occurrences in the specified range.

```jps
n = str.substr_count("banana", "an");
```

**Output:** `n = 2`

#### `str.chunk_split`

**str.chunk_split(text, length?, separator?)**

Inserts a separator after every chunk, including the last one.

```jps
s = str.chunk_split("abcd", 2, "-");
```

**Output:** `s = "ab-cd-"`

#### `str.printf`

**str.printf(format, ...values)**

Returns formatted text; it is an alias of sprintf and does not write to the console.

```jps
s = str.printf("Hola %s", "Ana");
```

**Output:** `s = "Hola Ana"`

#### `str.intval`

**str.intval(value, base?)**

Converts to an integer using PHP rules; pass a string to select a base.

```jps
n = str.intval("ff", 16);
```

**Output:** `n = 255`

#### `str.floatval`

**str.floatval(value)**

Converts to a real number using PHP rules.

```jps
x = str.floatval("1.5");
```

**Output:** `x = 1.5`

#### `str.val`

**str.val(value)**

Converts to a string using PHP rules.

```jps
s = str.val("text");
```

**Output:** `s = "text"`

#### `str.is_numeric`

**str.is_numeric(value)**

Reports whether the value is numeric or a numeric string.

```jps
ok = str.is_numeric("1.5");
```

**Output:** `ok = true`

#### `str.number_format`

**str.number_format(number, decimals?, decimalSeparator?, thousandsSeparator?)**

Returns text with the specified numeric format.

```jps
s = str.number_format(1234.5, 2, ",", ".");
```

**Output:** `s = "1.234,50"`

### Dates

#### `date.date`

**date.date(format, timestamp?)**

Formats a date; uses the current time when no timestamp is given.

```jps
s = date.date("Y-m-d", 0);
```

**Output:** `s = "1970-01-01" in UTC; depends on the time zone.`

#### `date.time`

**date.time()**

Current Unix timestamp in seconds.

```jps
ahora = date.time();
```

**Output:** `ahora = current Unix timestamp (seconds).`

#### `date.timestamp`

**date.timestamp()**

Current Unix timestamp in seconds.

```jps
ahora = date.timestamp();
```

**Output:** `ahora = current Unix timestamp (seconds).`

#### `date.getdate`

**date.getdate(timestamp?)**

Returns an array with the parts of a date.

```jps
partes = date.getdate(0);
```

**Output:** `partes = {"seconds":0,"minutes":0,"hours":0,"mday":1,"wday":4,"mon":1,"year":1970,"yday":0,"weekday":"Thursday","month":"January","0":0} (in UTC; depends on the time zone).`

#### `date.strtotime`

**date.strtotime(text, baseTimestamp?)**

Parses a date or time expression and returns a timestamp or false.

```jps
t = date.strtotime("2026-01-15");
```

**Output:** `t = 1768435200 in UTC; depends on the time zone.`

### PHP real mathematics

#### `math.intdiv`

**math.intdiv(a, b)**

Integer quotient of two real integers; fractional arguments and division by zero raise an error.

```jps
q = math.intdiv(7, 2);
```

**Output:** `q = 3`

#### `math.sin`

**math.sin(x)**

Real sine in radians.

```jps
s = math.sin(1);
```

**Output:** `s ≈ 0.841471`

#### `math.cos`

**math.cos(x)**

Real cosine in radians.

```jps
c = math.cos(1);
```

**Output:** `c ≈ 0.540302`

#### `math.tan`

**math.tan(x)**

Real tangent in radians.

```jps
t = math.tan(1);
```

**Output:** `t ≈ 1.557408`

#### `math.asin`

**math.asin(x)**

Real inverse sine.

```jps
a = math.asin(0.5);
```

**Output:** `a ≈ 0.523599`

#### `math.acos`

**math.acos(x)**

Real inverse cosine.

```jps
a = math.acos(0.5);
```

**Output:** `a ≈ 1.047198`

#### `math.atan`

**math.atan(x)**

Real inverse tangent.

```jps
a = math.atan(1);
```

**Output:** `a ≈ 0.785398`

#### `math.sqrt`

**math.sqrt(x)**

Real square root; a negative argument does not produce a complex number.

```jps
r = math.sqrt(9);
```

**Output:** `r = 3`

#### `math.pow`

**math.pow(base, exponent)**

Real power. The inputs and result must be real; `0^0` and zero raised to a negative exponent raise an error.

```jps
p = math.pow(2, 3);
```

**Output:** `p = 8`

#### `math.log`

**math.log(x, base?)**

Natural logarithm or logarithm in the specified base.

```jps
l = math.log(8, 2);
```

**Output:** `l = 3`

#### `math.exp`

**math.exp(x)**

Real exponential.

```jps
v = math.exp(1);
```

**Output:** `v ≈ 2.718282`

#### `math.abs`

**math.abs(x)**

Real absolute value.

```jps
v = math.abs(-3);
```

**Output:** `v = 3`

#### `math.toBaseString`

**math.toBaseString(value, base, width?)**

Represent an integer in base 2..36. The optional width pads the digits with leading zeroes; a minus sign is not included in the width.

```jps
binary = math.toBaseString(13, 2, 8);
hex = math.toBaseString(255, 16);
```

**Output:** `binary = "00001101"; hex = "ff"`

#### `math.parseBaseInt`

**math.parseBaseInt(text, base)**

Parse a signed integer string in base 2..36. Invalid digits and values outside the PHP integer range raise an error.

```jps
decimal = math.parseBaseInt("ff", 16);
binary = math.parseBaseInt("-101", 2);
```

**Output:** `decimal = 255; binary = -5`

#### `math.random`

**math.random(minimum?, maximum?)**

PHP random integer with inclusive bounds.

```jps
math.seedRandom(userid + attemptid);
test_var = math.random();
```

**Output:** `math.seedRandom(userid + attemptid) = null; test_var = a random value reproducible for this user and attempt.`

#### `math.seedRandom`

**math.seedRandom(seed?, mode?)**

Initializes the generator shared with random.

```jps
math.seedRandom(userid + attemptid);
```

**Output:** `null; generator initialized with a reproducible seed for this user and attempt.`

License: GPL v3 or later, as for the rest of the Moodle plugin.
