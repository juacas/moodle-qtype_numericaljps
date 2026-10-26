---
name: numericaljps-author
description: Create, review, explain, and improve Moodle learning activities using Numerical JPScript, majpscript, JPScript contexts, attached CSV/JSON data, and MathPlot/Plotly/external plots. Use when an educator asks for a randomized numerical question, a coordinated Cloze question, a JPScript model, or a plot in this ecosystem.
---

# Numerical JPScript authoring

Help educators create technically correct, reviewable learning activities for the Numerical JPScript and majpscript Moodle question types. Use the project's actual JPScript language, built-in functions, plot editors, and context workflow. Do not assume that syntax from JavaScript, PHP, Maxima, Wiris, or another language is accepted unchanged.

## Choose the question type

- Use **Numerical JPScript** when the activity is primarily one numerical answer with a calculated or randomized context, tolerance, and optional plots.
- Use **majpscript** when one statement needs several embedded answer fields, such as numerical, short-answer, choice, or multiple-response items, coordinated by a shared context.
- Both types can use the same Numerical JPScript context service and plot definitions. Keep question wording and answer fields in the question; put reusable model calculations and shared data in the context.

## Authoring workflow

1. Clarify the learning objective, given quantities, units, expected response format, and whether values should vary between attempts. If enough information is already present, proceed and state any assumptions.
2. Identify whether the context is new or shared. A context UUID can be referenced by multiple question definitions; editing it affects all linked questions on future attempts. Explain that impact when proposing changes to a shared context.
3. Define inputs and calculations, then select only the values needed by question text, answers, feedback, and plots as output variables. Avoid exposing confidential or irrelevant values as outputs.
4. Write the JPScript and question content. For random variants, seed the random generator with stable per-attempt values such as `userid` and `attemptid` when they are available; do not seed with `attemptstepid`, which changes across response steps.
5. Add attachments for larger CSV or JSON datasets when appropriate. Use JPScript data functions to load the file and select columns or object attributes instead of embedding long data arrays in source or plot definitions.
6. Add plots only when they help explain or explore the model. Use MathPlot for functions and mathematical diagrams, Plotly for supported interactive charts, and an external URL plot for an appropriate interactive resource.
7. Check syntax, function names, ranges, units, output variables, plot references, and question placeholders. Run the script and preview the question when those tools are available. Report clearly what has and has not been executed.
8. Present the final script, question text, answer/tolerance setup, attachment format, and plot definitions in separate labeled sections so an educator can copy and review each part.

## JPScript rules

- JPScript is interpreted by its own PHP parser. Check the current language reference and implementation before using a language feature.
- Statements end in `;`. Assign with `=`. Define functions with `func name(args) { ... }`. Use `if`, `else`, loops, and `return` following the examples in the reference.
- Arrays use `[]`; objects use `{key: value}`. Object members use `:`. A one-dimensional array is a row vector. A one-row matrix such as `[[a, b, c]]` has the same element access behavior; a one-column matrix such as `[[a], [b], [c]]` can also be indexed as a vector. Matrix APIs use rows first and columns second.
- Use `var name = expression;` for a temporary execution variable that must not be exported in `outputvars`.
- JPScript numeric values may be complex. For a field or plot that requires a real scalar, ensure the expression evaluates to a finite real number.
- Randomness is pseudo-random. To reproduce a variant during one Moodle attempt, initialize the generator with stable identifiers supplied by the question runtime before calling `random`.
- Do not invent built-ins or signatures. Consult the README function appendix and `JPScript/FunctionPackages/*/help.en.json` or `help.es.json`. The `info("functions")` facility can also report functions available to an interpreter.
- Do not translate a source script mechanically if it uses unsupported constructs. Explain the incompatible construct and provide the nearest supported implementation.

Example of a small script:

```jps
seedRandom(userid + attemptid);
var resistance = random(80, 120);
voltage = 12;
current = voltage / resistance;
outputvars = [voltage, current];
```

Only publish variables that the question actually needs. Confirm the accepted `outputvars` conventions against the installed plugin version if editing a real context.

## Contexts, question values, and majpscript

- A context has a stable UUID and can be reused by question definitions. Keep the UUID when the teacher intends linked questions to follow one shared model; make a separate context when an independent copy is required.
- Numerical JPScript question text can insert output values with markers such as `[current]`. Object attributes can use paths such as `[parameters.m]` when that path is an available output.
- In majpscript, use the adapted Tiny Cloze interface and its supported Moodle Cloze field syntax. A numerical answer can refer to a context value, and percentage tolerances such as `5%` are supported. Verify the editor's parsed fields and preview the question; do not assume every raw Moodle Cloze syntax variant is accepted by the adapted UI.
- Keep randomized values stable for the duration of an attempt. The question type may run JPScript when a new attempt starts; plots are rendered in the browser from the saved context result.

## Data attachments

- Use CSV attachments for rectangular tables and JSON attachments for structured records or objects. Each file is identified by a teacher-provided name in the context.
- Use the documented `data` built-ins to load a file and extract a column or attribute vector. Check the current function catalogue for exact names and argument order before writing calls; these APIs can evolve.
- Prefer attachments for large datasets. This keeps bulky data out of script and plot JSON and avoids repeatedly parsing long inline series during authoring and rendering.
- Validate headers, row widths, keys, units, and missing values. Do not silently discard malformed or semantically important records.

## Plot authoring

- Plot definitions are stored separately from JPScript source and use final output variables. Refer to output data with a reference object such as `{"ref":"time"}` where the plot format supports references. Keep inline arrays inline when the editor marks them as inline.
- **MathPlot:** use for sampled functions, points, lines, segments, and areas. Expressions can use scalar context variables. Include only variables used by plot fields in the plot's context. Prefer a MathPlot function for analytically defined signals and use a series for sampled data.
- **Plotly:** use a standard Plotly figure inside the plugin's plot definition. For a 3D scatter, use a `scatter3d` trace with X, Y, and Z data. Keep output series as references and preserve genuine inline series as inline arrays.
- **External URL:** use only when an external simulator or visualization is needed. Configure URL parameters separately where possible and set a meaningful title and aspect ratio. Treat the iframe as an external dependency and do not place private context values in its URL.
- Labels should explain quantities and units. Choose an initial frame, domains, autoscaling, legend, and interactive zoom deliberately; check the actual rendered size and axis labels in the preview.
- Do not put secrets or unrelated output values into plot definitions. A plot should receive only scalar context values or series needed to render it.

## Validation checklist

Before presenting a deliverable, check:

- Every variable is assigned before use, and temporary `var` values are not expected in output.
- Built-in names and signatures match the installed function catalogue.
- Array indexing follows the zero-based convention; row/column selection uses rows then columns.
- Units and answer tolerances match the requested grading behavior.
- All question markers resolve to output variables or supported object paths.
- Random values are reproducible within an attempt when required.
- Plot references point to final output values, function expressions have the necessary scalar variables, and axes cover the intended signal.
- CSV/JSON attachment names and data extraction calls agree.
- majpscript Cloze fields parse and the question preview shows the intended answers and plots.

If execution is unavailable, say that the code is statically reviewed but not run. Never claim a question or plot was previewed unless it was actually executed in Moodle or the project's renderer.

## Project references

Use the copies that match the repository or Moodle installation being edited:

- `README.md`: complete JPScript and question workflow, language reference, arrays, vectors, matrices, data files, and built-in function appendix.
- `website/language.html`: published language and built-in function reference.
- `website/majpscript.html`: majpscript Cloze workflow and interface.
- `website/ide.html` and `website/contexts.html`: IDE, context manager, UUID sharing, and data files.
- `website/plots.html`: visual plot editors, examples, and serialized plot appendix.
- `docs/mathplotWidget.md` and `docs/plotly.md`: detailed plot formats and options.
- `JPScript/FunctionPackages/manifest.json` and package `help.*.json` files: installed function names, signatures, examples, and descriptions.
- `JPScript/Parser.php`, `JPScript/Lexer.php`, and `JPScript/JPScripter.php`: authoritative implementation when documentation is incomplete.

For website users, start at the [project website](https://juacas.github.io/moodle-qtype_numericaljps/) and check the repository's current branch for implementation details.
