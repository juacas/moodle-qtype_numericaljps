#!/usr/bin/env python3
"""Build the static, bilingual Numerical JPScript project site."""
import json
import re
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PACKAGE_ROOT = ROOT.parent / "JPScript" / "FunctionPackages"
PACKAGES = json.loads((PACKAGE_ROOT / "manifest.json").read_text(encoding="utf-8"))


def inline_help(value):
    """Escape help prose and render its inline backtick code spans."""
    return re.sub(r"`([^`]+)`", lambda match: f"<code>{match.group(1)}</code>", escape(value))


def function_catalog(lang):
    """Render package-owned function documentation in the requested language."""
    spanish = lang == "es"
    output_label = "Resultado" if spanish else "Output"
    headings = ("Función", "Firma y descripción", "Ejemplo y resultado") if spanish else (
        "Function", "Signature and description", "Example and output")
    sections = []
    for package_info in PACKAGES:
        package = package_info["id"]
        catalog = json.loads((PACKAGE_ROOT / package / f"help.{lang}.json").read_text(encoding="utf-8"))
        rows = []
        for name, help_entry in catalog.items():
            example = escape(help_entry["example"])
            result = escape(help_entry["output"])
            rows.append(
                f'<tr><td data-label="{headings[0]}"><code>{escape(name)}</code></td>'
                f'<td data-label="{headings[1]}"><code>{escape(help_entry["signature"])}</code>'
                f'<p>{inline_help(help_entry["description"])}</p></td>'
                f'<td data-label="{headings[2]}"><pre class="catalog-example"><code>{example}</code></pre>'
                f'<span class="example-output">{output_label}: <code>{result}</code></span></td></tr>'
            )
        title = package_info["title"][lang]
        sections.append(
            f'<h3>{escape(title)}</h3><div class="table-scroll string-reference"><table class="reference-table">'
            f'<thead><tr><th>{headings[0]}</th><th>{headings[1]}</th><th>{headings[2]}</th></tr></thead>'
            f'<tbody>{"".join(rows)}</tbody></table></div>'
        )
    return "\n".join(sections)


REFERENCE_EN = (ROOT / "language-reference-en.html").read_text(encoding="utf-8")
REFERENCE_ES = (ROOT / "language-reference-es.html").read_text(encoding="utf-8")
REFERENCE_EN = REFERENCE_EN.replace("<!-- FUNCTION_CATALOG -->", function_catalog("en"))
REFERENCE_ES = REFERENCE_ES.replace("<!-- FUNCTION_CATALOG -->", function_catalog("es"))

NAV = {
    "en": [
        ("home", "Presentation"), ("teachers", "For teachers"), ("cases", "Use cases"),
        ("contexts", "Context manager"), ("ide", "JPScript IDE"), ("plots", "Plot system"),
        ("language", "Language reference"), ("telecom", "Telecom examples"),
        ("students", "For students"), ("admins", "For administrators"),
    ],
    "es": [
        ("home", "Presentación"), ("teachers", "Para profesores"), ("cases", "Casos de uso"),
        ("contexts", "Gestor de contextos"), ("ide", "IDE de JPScript"), ("plots", "Sistema de plots"),
        ("language", "Referencia del lenguaje"), ("telecom", "Ejemplos de telecomunicación"),
        ("students", "Para estudiantes"), ("admins", "Para administradores"),
    ],
}


def quiz_attempt_workflows(lang):
    """Show where JPScript runs in normal and pre-created Quiz attempts."""
    spanish = lang == "es"
    diagram_title = (
        ("Inicio síncrono: antes de Moodle 5.0 o sin precreación", "Precreación: Moodle 5.0 o posterior", "Flujo del inicio síncrono", "Flujo de precreación"),
        ("Synchronous start: before Moodle 5.0 or without pre-creation", "Pre-creation: Moodle 5.0 or later", "Synchronous start flow", "Pre-creation flow"),
    )[0 if spanish else 1]
    diagrams = []
    for index, name in enumerate(("quiz-sync", "quiz-precreate")):
        source = (ROOT / "diagrams" / f"{name}.{lang}.mmd").read_text(encoding="utf-8")
        diagrams.append(
            f'<h3>{escape(diagram_title[index])}</h3>'
            f'<figure class="sequence-diagram"><pre class="mermaid" role="img" '
            f'aria-label="{escape(diagram_title[index + 2])}">{escape(source)}</pre>'
            f'<figcaption>{escape(diagram_title[index + 2])}</figcaption></figure>'
        )
    if spanish:
        introduction = (
            '<h2>Cuándo se ejecuta JPScript en Quiz</h2>'
            '<p>Al preparar un intento nuevo, Quiz inicia las preguntas y el método '
            '<code>start_attempt()</code> de numericaljps ejecuta JPScript en PHP. El '
            'resultado se guarda en el estado del intento. El servidor prepara el HTML y '
            'los datos de los gráficos; el navegador dibuja MathPlot, Plotly y los recursos '
            'externos. Al abrir una página del intento ya iniciado se reutiliza el estado '
            'guardado, sin repetir esta ejecución inicial.</p>'
        )
        between = (
            '<p class="note">La precreación está disponible desde Moodle 5.0. '
            'El flujo síncrono sigue vigente en 5.0 y versiones posteriores cuando la '
            'precreación está desactivada o no hay un intento precreado. '
            '<a href="https://docs.moodle.org/500/en/Adding/editing_a_quiz#Pre-create_quiz_attempts">'
            'Documentación de Moodle 5.0</a>.</p>'
        )
        conclusion = (
            '<h3>Impacto en el servidor Moodle</h3>'
            '<p>La precreación desplaza la carga de JPScript de la petición «Iniciar intento» '
            'a la tarea programada de Quiz. No elimina ese trabajo: cron lo ejecuta en el '
            'mismo servidor Moodle para cada pregunta JPScript de los primeros intentos '
            'precreados. Como orientación, N alumnos con Q preguntas JPScript implican '
            'hasta N × Q ejecuciones iniciales. El dibujo de los gráficos ocurre después '
            'en el navegador y no consume CPU de PHP. Si falta un intento precreado, Quiz vuelve a crearlo '
            'durante la petición del estudiante.</p>'
            '<p>Para exámenes con muchos alumnos, planifica la ventana de precreación y la '
            'capacidad de cron, supervisa la duración de esa tarea y ajusta el límite de '
            'pasos o tiempo de JPScript. La precreación requiere una hora de apertura y '
            'solo prepara el primer intento de cada alumno elegible. '
            '<a href="https://docs.moodle.org/500/en/Adding/editing_a_quiz#Pre-create_quiz_attempts">'
            'Configuración de Quiz</a>.</p>'
        )
    else:
        introduction = (
            '<h2>When Quiz runs JPScript</h2>'
            '<p>When Quiz prepares a new attempt, it starts each question and numericaljps '
            '<code>start_attempt()</code> runs JPScript in PHP. The result is saved in the '
            'attempt state. The server prepares the HTML and plot data; the browser draws '
            'MathPlot, Plotly and external resources. Opening an already-started attempt '
            'page reuses the saved state without repeating this initial execution.</p>'
        )
        between = (
            '<p class="note">Pre-creation has been available since Moodle 5.0. The synchronous '
            'path still applies in Moodle 5.0 and later when pre-creation is disabled or '
            'no pre-created attempt is available. '
            '<a href="https://docs.moodle.org/500/en/Adding/editing_a_quiz#Pre-create_quiz_attempts">'
            'Moodle 5.0 documentation</a>.</p>'
        )
        conclusion = (
            '<h3>Load on the Moodle server</h3>'
            '<p>Pre-creation moves JPScript execution from the student’s “Start attempt” '
            'web request to the scheduled Quiz task. It does not remove the work: cron '
            'runs it on the Moodle server for each JPScript question in eligible first '
            'attempts. As a guide, N students with Q JPScript questions mean up to '
            'N × Q initial executions. The browser draws the plots later without using PHP CPU. If a '
            'pre-created attempt is unavailable, Quiz creates it during the student’s '
            'request instead.</p>'
            '<p>For large exams, schedule the pre-creation window and cron capacity, '
            'monitor the task’s duration, and set JPScript step or time limits. '
            'Pre-creation requires a quiz opening time and prepares only each eligible '
            'student’s first attempt. '
            '<a href="https://docs.moodle.org/500/en/Adding/editing_a_quiz#Pre-create_quiz_attempts">'
            'Quiz settings</a>.</p>'
        )
    return introduction + diagrams[0] + between + diagrams[1] + conclusion


PAGES = {
"en": {
"home": ("Numerical JPScript", "A Moodle question type for numerical problems with shared, executable contexts and interactive plots.", """
<section class="hero"><div><p class="eyebrow">Moodle question type · Open source</p><h1>Numerical problems that can think, adapt and explain.</h1><p class="lead">Numerical JPScript combines a programmable answer model, reusable question contexts, assisted authoring and interactive visualizations in Moodle.</p><div class="actions"><a class="button primary" href="teachers.html">Explore the teacher guide</a><a class="button" href="plots.html">Try live plot demos</a></div><p class="muted">Built for engineering and science teaching. Works with the companion <strong>majpscript</strong> question type.</p></div><img class="hero-logo" src="assets/images/JPScriptLogo.png" alt="JPScript logo"></section>
<section class="feature-grid"><article><span class="icon">ƒ</span><h2>Executable context</h2><p>Write JPScript once, calculate randomized values, derive results and expose selected variables to the question.</p></article><article><span class="icon">▦</span><h2>Reusable questions</h2><p>Share a UUID context across question definitions and coordinate a quiz around common data.</p></article><article><span class="icon">⌁</span><h2>Visual explanations</h2><p>Use MathPlot, Plotly and external interactive resources beside the question and answer flow.</p></article></section>
<section class="split"><div><p class="eyebrow">A complete authoring loop</p><h2>From script to student feedback</h2><p>Authors edit a context in the JPScript IDE, choose which results are available, attach CSV or JSON data, and create plots from the final outputs. Students see the generated values and visuals in the question, then submit numeric or symbolic responses.</p><a class="text-link" href="ide.html">See how the IDE works →</a></div><figure><img src="assets/images/screenshots/jpscript-ide.png" alt="Actual JPScript IDE with source code, output variables and a plot"><figcaption>Real Moodle interface · labels reflect the installed version</figcaption></figure></section>
<section class="callout"><div><h2>Start with a working example</h2><p>Open the live plot demos, then use the language and authoring guides to adapt them to your course.</p></div><a class="button primary" href="plots.html">Open plot demos</a></section>
"""),
"teachers": ("For teachers", "Authoring workflow, question integration and classroom patterns.", """
<p class="lead">Numerical JPScript gives question authors a reusable calculation context and a standard Moodle response workflow.</p><h2>Typical workflow</h2><ol class="steps"><li><b>Create a context.</b> Open the context manager and start a JPScript context.</li><li><b>Write the model.</b> Define constants, randomized values, calculations and output variables in the IDE.</li><li><b>Add a question.</b> Reference the context from a Numerical JPScript question or from a majpscript Cloze question.</li><li><b>Preview variants.</b> Run the question repeatedly and inspect values, plots and grading behavior.</li><li><b>Reuse deliberately.</b> Reuse one context UUID across related questions when they should share the same model.</li></ol><h2>With majpscript</h2><p>majpscript extends Moodle’s Cloze editing flow with JPScript variables and plots. Cloze text can refer to context values, and numeric, short-answer and multiple-choice subquestions can be coordinated around the same generated scenario. See the <a href="https://github.com/juacas/moodle-qtype_majpscript">majpscript plugin</a> documentation for installation and supported question types.</p><div class="note"><b>Authoring tip</b><p>Put shared data and calculations in the context. Keep question wording, answer fields and per-question feedback in the question definition.</p></div><p>The captured example combines a JPScript constellation and signal plot with numerical Cloze answers. In the Cloze editor, <code>[Rb]</code> references an output variable and <code>5%</code> sets percentage tolerance.</p><figure><img src="assets/images/screenshots/majpscript-cloze.png" alt="Actual numerical Cloze editor selecting the Rb output variable and a five percent tolerance"><figcaption>Real majpscript Cloze editor · output variable and tolerance</figcaption></figure><figure><img src="assets/images/screenshots/majpscript-preview-plots.png" alt="Actual majpscript question preview with generated plots"><figcaption>Real Moodle interface · labels reflect the installed version</figcaption></figure><p><a class="text-link" href="cases.html">Browse classroom use cases →</a></p>
"""),
"cases": ("Use cases", "Patterns for randomized, coordinated and visual engineering questions.", """
<div class="case-grid"><article><span class="tag">Randomization</span><h2>Generate a repeatable problem variant</h2><p>Random values are pseudo-random: running the script again can produce a different sequence. Moodle may rerun a question context as a learner edits and submits answers. If the expected answer is recalculated from a new random value at each step, the target can move while the learner is working.</p><p>Seed the generator once at the start of each run with <code>userid</code> and <code>attemptid</code>. Those identifiers stay the same when Moodle reruns the same attempt, so the same sequence is produced for that learner and attempt. A new attempt has a different <code>attemptid</code> and gets a different variant. Do not use <code>attemptstepid</code> in the seed: it changes on each response step and would make the values change during the attempt. Keep the order of random calls the same whenever you want to reproduce the same variant.</p><pre><code>seedRandom(userid + attemptid);
resistance = random(80, 120);
tolerance = random(-5, 5);
voltage = 12;
current = voltage / resistance;
outputvars = [resistance, tolerance, voltage, current];</code></pre><p>Both calls to <code>random</code> now return the same values when this attempt is run again. See the <a href="language.html">language reference</a> for the random functions and their signatures.</p></article><article><span class="tag">Shared context</span><h2>Use one context in several questions</h2><p>Reference the same context UUID from multiple question definitions. A change to the context is shared, while each question can ask a different step in the same model.</p><figure><img src="assets/images/screenshots/context-manager.png" alt="Context manager card list"><figcaption>Real Moodle interface · labels reflect the installed version</figcaption></figure></article><article><span class="tag">Cloze</span><h2>Combine JPScript with majpscript</h2><p>Place generated variables and plots in a Cloze question, then mix numeric response fields with multiple choice or short answers. Variable placeholders can also appear in answer definitions where supported.</p><figure><img src="assets/images/screenshots/majpscript-cloze.png" alt="Actual majpscript Cloze editor with an output variable in a numerical answer"><figcaption>Real majpscript Cloze editor · variable placeholder</figcaption></figure></article><article><span class="tag">Coordinated quiz</span><h2>Build a sequence of related questions</h2><p>Use a shared scenario such as a communication link budget. Ask separate questions about received power, noise margin and system performance while keeping the underlying scenario consistent.</p></article></div>
"""),
"contexts": ("JPScript context manager", "Create, inspect, share and maintain reusable JPScript contexts.", """
<p class="lead">A context is a versioned JPScript document identified by a UUID. Questions reference that UUID so authors can reuse a model across a course or export it for colleagues.</p><figure><img src="assets/images/screenshots/context-manager.png" alt="Actual JPScript context manager with searchable cards"><figcaption>Real Moodle interface · labels reflect the installed version</figcaption></figure><h2>What a context contains</h2><ul><li>JPScript source, optional description and version metadata.</li><li>Final output variables available to question text and plots.</li><li>Plot definitions and CSV or JSON attachments.</li><li>Usage information for question definitions and activity attempts.</li></ul><h2>Manage a collection</h2><p>Search by name or description, sort the collection, and switch between cards and table view. The detail actions open output variables, plot previews, question definitions and activity usages. Edit a context in the JPScript IDE; export its complete JSON to move it between installations.</p><h2>Sharing and changes</h2><p>Import can create a new context UUID or update an existing context while preserving its UUID. The manager shows the change summary before confirming an update. A shared context is designed to be reusable: editing it updates every question that references the UUID. Deletion is blocked while question definitions or active activity usages still reference it.</p><div class="note"><b>Stable links</b><p>Keep the UUID when a group of questions should follow the same model. Import under a new UUID when you need an independent copy.</p></div>
"""),
"ide": ("JPScript IDE", "An in-browser editor for scripts, data files, outputs and plots.", """
<p class="lead">The IDE brings script editing and context inspection together. It supports syntax-aware editing, execution feedback, autocomplete help, attachments and visual plot editors.</p><figure><img src="assets/images/screenshots/jpscript-ide.png" alt="Actual JPScript IDE with code and output panels"><figcaption>Real Moodle interface · labels reflect the installed version</figcaption></figure><h2>Editor areas</h2><ul><li><b>Script:</b> edit the JPScript program and run it to inspect the result.</li><li><b>Console:</b> evaluate expressions and browse completion help.</li><li><b>Output variables:</b> inspect the values exposed to questions after execution.</li><li><b>Files:</b> create, paste or upload CSV and JSON data files; edit the table or source and save changes.</li><li><b>Plots:</b> create and edit MathPlot, Plotly or external URL plots from final output variables.</li></ul><h2>Saving and shared contexts</h2><p>Unsaved edits are marked in the toolbar. Save after changing code, files or plot definitions. The context card shows when a context is shared, because edits affect every question using its UUID.</p><h2>Plot authoring</h2><p>The visual editors compose plot definitions while retaining editable source. Select output variables as named series or enter inline series where supported. The preview updates as you change axes, data and style.</p>
"""),
"plots": ("Plot system", "Live MathPlot and Plotly demonstrations, plus external interactive resources.", """
<p class="lead">Plots are stored in a dedicated context section and render from the final output variables. Try the controls below; the demos load the same MathPlot, D3, Math.js and Plotly bundles distributed with the plugin.</p>
<section class="demo-grid"><article class="demo-card"><div class="demo-heading"><div><span class="tag">MathPlot · D3 + Math.js</span><h2>Function and data series</h2></div><button class="button small" id="math-reset">Reset view</button></div><div id="math-demo" class="plot-host" aria-label="Interactive MathPlot demo"></div><div class="demo-controls"><label>Amplitude <input id="math-amplitude" type="range" min="0.5" max="3" step="0.1" value="1.5"><output id="math-amplitude-value">1.5</output></label><label>Frequency <input id="math-frequency" type="range" min="0.5" max="3" step="0.1" value="1"><output id="math-frequency-value">1</output></label></div><p class="muted">Drag to pan; use the mouse wheel or trackpad to zoom.</p></article><article class="demo-card"><div class="demo-heading"><div><span class="tag">Plotly · 2D interactive</span><h2>Signal comparison</h2></div><button class="button small" id="plotly-update">Regenerate data</button></div><div id="plotly-demo" class="plot-host plotly-host" aria-label="Interactive Plotly demo"></div><div class="demo-controls"><label>Series <select id="plotly-series"><option value="sine">Sine and cosine</option><option value="damped">Damped signal</option><option value="scatter">Scatter samples</option></select></label></div><p class="muted">Use the Plotly toolbar to zoom, pan, reset or save an image.</p></article><article class="demo-card demo-card-wide"><div class="demo-heading"><div><span class="tag">Plotly · 3D scatter</span><h2>Explore a three-dimensional helix</h2></div></div><div id="plotly-3d-demo" class="plot-host plotly-host plotly-3d-host" aria-label="Interactive Plotly 3D scatter of a helix"></div><p class="muted">Drag to rotate the X, Y and Z axes. Scroll to zoom; double-click to reset the camera.</p></article></section>
<h2>Working with plots in the IDE</h2>
<p>Open the <b>Plots</b> panel in the JPScript IDE to manage a context’s visualizations. Choose <b>Add plot</b> to open the type dialog: <b>Add MathPlot</b>, <b>Add Plotly</b> or <b>Add external URL</b>. The IDE inserts a starter definition with a unique identifier. Each plot card shows its preview and has actions to edit the plot, edit its identifier or remove it. The source remains available in the plot panel. A legacy <code>plotdefs</code> migration action appears when the IDE detects inline plot definitions in the script.</p>
<p>Each visual editor opens with a live preview. Make changes in the controls and check their effect immediately; choose <b>Apply</b> to write the changes back to the context, or <b>Cancel</b> to discard them. Help icons beside form controls explain the setting. Editing a plot marks the context as changed, so save the context in the IDE when finished.</p>
<h2>MathPlot editor</h2>
<p>MathPlot draws functions, point sets, lines, segments and filled areas. Its editor has three tabs:</p>
<ul><li><b>Series</b> adds data series. Set a label and choose a source from the output-variable selector or use inline data. Point series can be entered as <b>Points X/Y</b> objects (with coordinates and optional attributes such as labels) or as separate <b>Arrays X/Y</b>. The two representations are exclusive: when changing format, the editor asks whether to transform the current data, ignore it or cancel.</li><li><b>Functions</b> adds expressions to sample and draw. Choose the function expression, X range, sampling step or maximum sample count, color, line width and line style. The <b>Definitions</b> button opens the JPScript functions available to call from a plot expression. Numeric fields accept context scalar variables and arithmetic expressions. The preview updates as the expression or settings change.</li><li><b>Style and axes</b> controls the plot size, background, grid and legend position. Set automatic scaling independently for X and Y, or specify the initial frame. Interactive X and Y limits are separate from that initial frame. Configure axis style, zoom and pan, square proportions, cursor coordinates, point labels and highlighted axes.</li></ul>
<p>Series and functions share the plot’s legend. Select no legend, a footer, a header or the upper-right corner. Color controls include transparency. Use <b>Apply</b> to keep the previewed definition.</p>
<figure><img src="assets/images/screenshots/mathplot-editor.png" alt="Actual MathPlot editor with a constellation preview"><figcaption>Real Moodle interface · labels reflect the installed version</figcaption></figure>
<h2>Plotly Chart Editor</h2>
<p>Choose <b>Edit</b> on a Plotly visualization to open the Chart Editor. The left side organizes the figure into <b>Structure</b>, <b>Style</b> and <b>Annotate</b> sections. Structure manages traces, subplots and transforms; a trace’s type and X, Y or Z values can be selected there. The selectors list compatible output-variable series. Inline arrays already in the figure remain available as inline series and are not edited through the variable selector. Style controls the figure and axes, while Annotate adds labels and related visual details. The right side displays the interactive chart preview. Use <b>Apply</b> to update the plot or <b>Cancel</b> to leave the definition unchanged.</p>
<p>Chart Editor works on the Plotly figure’s data, layout and annotations. The IDE preserves the plot identifier and other context data when applying an edit. Run JPScript again if a plot’s source or output data has changed since it was rendered.</p>
<figure><img src="assets/images/screenshots/plotly-editor.png" alt="Actual Plotly Chart Editor with a 3D scatter preview"><figcaption>Real Moodle interface · labels reflect the installed version</figcaption></figure>
<h2>External URL editor</h2>
<p>An external plot displays an interactive resource in an iframe. In its editor, enter a URL or select a string variable from the JPScript outputs. If the URL contains a query string, the editor parses its parameters so they can be adjusted individually. Parameters can come from an object variable or be entered as key/value pairs; individual values can also reference output variables. Set a title and aspect ratio (16:9 by default), then check the preview. A floating control in the rendered plot maximizes or restores its size.</p>
<h2>Using expressions and context data</h2>
<p>MathPlot numeric fields accept literal numbers or expressions that use scalar values produced by the JPScript context. For example, a function can use an amplitude and frequency variable, while its frame and sample step can use the same context values. The editor offers variable suggestions, including scalar attributes of objects such as <code>param.m</code>. At render time, only scalar values needed by the plot are supplied to its expression evaluator.</p>
<h2>Plots in the question</h2>
<p>Plots render from the final context outputs in the question text. MathPlot supports interactive zoom and pan according to its settings; Plotly provides its navigation toolbar; external resources use a sandboxed iframe. Each plot also has a maximize/restore control in the question view.</p>
<div class="note"><b>Live demo bundles</b><p>The site ships local copies of the plugin’s visualization bundles, so these examples do not depend on a third-party CDN.</p></div>
<h2>Technical appendix</h2>
<p>This section describes the serialized definitions for context authors and integrations. The visual editors create and update these structures.</p>
<h3>Context plot collection</h3>
<p>Persistent plots are stored in the context’s <code>plots</code> object. Each property name is a unique plot identifier; its record selects an engine and contains that engine’s definition.</p>
<pre><code>plots = {
  "signal": {
    "engine": "mathplot",
    "definition": { "width": "auto", "height": 300 }
  },
  "scatter": {
    "engine": "plotly",
    "definition": { "figure": { "data": [], "layout": {} } }
  }
};</code></pre>
<p>Older scripts may declare plots inline in <code>plotdefs</code>. The IDE can migrate detected legacy definitions to the context collection.</p>
<h3>MathPlot definition</h3>
<p>A MathPlot definition contains widget options such as dimensions, axis settings, initial frame and data. <code>samples</code> holds data series; <code>piecewiseFunctions</code> holds sampled function expressions. A source reference can be represented by an object with a <code>ref</code> path. Inline point objects and X/Y arrays remain part of the definition.</p>
<pre><code>{
  "width": "auto",
  "height": 300,
  "initialFrame": { "xDomain": [-5, 5], "yDomain": [-2, 2] },
  "samples": [{
    "label": "Measurements",
    "points": { "ref": "measurements" },
    "style": { "shape": "circle", "color": "#2176bd" }
  }],
  "piecewiseFunctions": [{
    "expr": "Ac * cos(2 * fc * pi * x)",
    "domain": [-5, 5], "samples": 1000, "label": "Carrier"
  }],
  "legendPosition": "top-right"
}</code></pre>
<p>Scalar MathPlot settings can use numeric expressions as strings. The expression <code>"5 * Ts"</code> is evaluated from the context; a direct reference object such as <code>{"ref":"plot_xmax"}</code> binds a setting to a context value.</p>
<h3>Plotly definition</h3>
<p>A Plotly definition wraps a standard Plotly figure. The <code>figure</code> object contains trace data, layout and optional configuration or animation frames. A selected output-variable series is stored as a reference; inline arrays stay in the figure.</p>
<pre><code>{
  "engine": "plotly",
  "definition": {
    "figure": {
      "data": [{
        "type": "scatter", "mode": "lines",
        "x": { "ref": "time" }, "y": { "ref": "signal" }
      }],
      "layout": { "title": { "text": "Signal" } },
      "config": { "responsive": true, "displaylogo": false }
    }
  }
}</code></pre>
<p>For a 3D scatter, add a <code>scatter3d</code> trace with X, Y and Z output series. The live helix above uses generated inline coordinates; this context definition binds the same axes to JPScript outputs:</p>
<pre><code>{
  "engine": "plotly",
  "definition": {
    "figure": {
      "data": [{
        "type": "scatter3d", "mode": "lines+markers",
        "name": "3D trajectory",
        "x": { "ref": "scatterx" },
        "y": { "ref": "scattery" },
        "z": { "ref": "scatterz" }
      }],
      "layout": { "title": { "text": "3D scatter" } },
      "config": { "responsive": true, "displaylogo": false }
    }
  }
}</code></pre>
<h3>External URL definition</h3>
<p>An external plot definition stores a URL, query parameters, title, height and optional aspect ratio. The URL and parameter values can use references to context outputs. A parameter object may itself reference an output object.</p>
<pre><code>{
  "engine": "iframe",
  "definition": {
    "url": { "ref": "simulatorUrl" },
    "params": { "ref": "simulatorParams" },
    "title": "Interactive simulator",
    "height": 400,
    "aspectRatio": "16:9"
  }
}</code></pre>
<p>See the <a href="https://github.com/juacas/moodle-qtype_numericaljps/blob/main/docs/mathplotWidget.md">MathPlot reference</a> and <a href="https://github.com/juacas/moodle-qtype_numericaljps/blob/main/docs/plotly.md">Plotly notes</a> for the complete renderer options.</p>
"""),
"language": ("JPScript language reference", "Syntax, types, complete function catalogue, matrices and attached datasets.", REFERENCE_EN),
"telecom": ("Telecom engineering examples", "Ready-to-adapt problem patterns for communication systems and signal processing.", """
<p class="lead">These examples show how a shared JPScript context can turn a model into a family of question variants.</p><div class="case-grid"><article><span class="tag">Link budget</span><h2>Received power</h2><pre><code>var txdbm = 20;
var distanceKm = 0.8;
var frequencyMHz = 2400;
pathLoss = 32.44 + 20*log10(frequencyMHz) + 20*log10(distanceKm);
receivedDbm = txdbm - pathLoss;
outputvars = [txdbm, distanceKm, frequencyMHz, pathLoss, receivedDbm];</code></pre><p>Ask students to calculate path loss, received power, or the maximum distance for a threshold.</p></article><article><span class="tag">Digital modulation</span><h2>Noise and BER exploration</h2><p>Generate a bit energy and noise level, derive an approximate signal-to-noise ratio, and use MathPlot or Plotly to visualize how the response changes as the parameter varies.</p></article><article><span class="tag">Coordinate questions</span><h2>One scenario, several questions</h2><p>Reuse a context for a channel model, then ask in sequence about attenuation, received signal, margin and the effect of changing a component. Use majpscript when the sequence belongs in one Cloze question.</p></article></div><p><a href="plots.html">Open the live plot demonstrations →</a></p>
"""),
"students": ("For students", "Read generated values, explore plots and submit an answer in Moodle.", """
<p class="lead">Numerical JPScript and majpscript questions are answered through the familiar Moodle question page. The script runs behind the scenes to create the values for your attempt.</p><ol class="steps"><li><b>Read the scenario.</b> Check all values, units and rounding instructions.</li><li><b>Explore the plot.</b> Use zoom and pan controls where available. Reset the view if you lose the original scale.</li><li><b>Calculate your result.</b> Keep track of units and significant figures. Follow the requested answer format.</li><li><b>Enter and submit.</b> Use the response field and submit the attempt as instructed by your teacher.</li></ol><figure><img src="assets/images/screenshots/majpscript-preview-answers.png" alt="Actual majpscript question showing the signal plot and numeric response fields"><figcaption>Real majpscript preview · signal plot and response fields</figcaption></figure><div class="note"><b>Plots are aids</b><p>Read axis labels and units carefully. A plotted curve may use rounded display values while grading uses the full calculated result.</p></div>
"""),
"admins": ("For administrators", "Install and operate the interpreter with controlled resource use.", """
<p class="lead">Numerical JPScript is a Moodle question type with an embedded PHP interpreter. The question stores a reference to a JPScript context; the context stores source, files and plot definitions.</p><h2>Execution and resource limits</h2><p>Administrators can configure a maximum number of interpreter steps or a maximum runtime. The default step limit is 10,000. Runtime measurement begins at the first execution step. A script that exceeds its configured limit stops with a runtime error so a question cannot consume unbounded server resources.</p><!-- QUIZ_ATTEMPT_WORKFLOWS --><h2>Deployment</h2><p>Install the plugin through the Moodle administration flow, run the database upgrade, and configure execution limits in the question type settings. The optional companion majpscript plugin has its own installation and version requirements. The project website is published separately with GitHub Pages; the website directory is excluded from the Moodle plugin archive.</p>
"""),
},
"es": {
"home": ("Numerical JPScript", "Un tipo de pregunta Moodle para problemas numéricos con contextos ejecutables reutilizables y gráficos interactivos.", """
<section class="hero"><div><p class="eyebrow">Tipo de pregunta Moodle · Código abierto</p><h1>Problemas numéricos que calculan, se adaptan y explican.</h1><p class="lead">Numerical JPScript combina un modelo de respuesta programable, contextos reutilizables, edición asistida y visualizaciones interactivas dentro de Moodle.</p><div class="actions"><a class="button primary" href="teachers.html">Guía para profesores</a><a class="button" href="plots.html">Probar demos en vivo</a></div><p class="muted">Diseñado para enseñar ciencias e ingeniería. Funciona con el tipo de pregunta complementario <strong>majpscript</strong>.</p></div><img class="hero-logo" src="../assets/images/JPScriptLogo.png" alt="Logotipo de JPScript"></section>
<section class="feature-grid"><article><span class="icon">ƒ</span><h2>Contexto ejecutable</h2><p>Escribe JPScript una vez, calcula valores aleatorios, deriva resultados y publica las variables elegidas en la pregunta.</p></article><article><span class="icon">▦</span><h2>Preguntas reutilizables</h2><p>Comparte un contexto UUID entre definiciones de preguntas y coordina un cuestionario con datos comunes.</p></article><article><span class="icon">⌁</span><h2>Explicaciones visuales</h2><p>Usa MathPlot, Plotly y recursos interactivos externos junto a la pregunta y al flujo de respuesta.</p></article></section>
<section class="split"><div><p class="eyebrow">Un flujo completo de autoría</p><h2>Del script a la respuesta del estudiante</h2><p>El autor edita el contexto en el IDE de JPScript, elige los resultados disponibles, adjunta datos CSV o JSON y crea gráficos a partir de las variables finales. El estudiante ve los valores y gráficos de su pregunta y envía una respuesta numérica o simbólica.</p><a class="text-link" href="ide.html">Cómo funciona el IDE →</a></div><figure><img src="../assets/images/screenshots/jpscript-ide.png" alt="IDE real de JPScript con código, variables y gráficos"><figcaption>Captura real de Moodle · etiquetas de la instalación</figcaption></figure></section><section class="callout"><div><h2>Empieza con un ejemplo funcional</h2><p>Prueba los gráficos interactivos y consulta las guías de lenguaje y autoría para adaptarlos a tu curso.</p></div><a class="button primary" href="plots.html">Ver demos de gráficos</a></section>
"""),
"teachers": ("Para profesores", "Flujo de autoría, integración en preguntas y patrones para el aula.", """
<p class="lead">Numerical JPScript ofrece a los autores un contexto de cálculo reutilizable y un flujo estándar de respuesta Moodle.</p><h2>Flujo habitual</h2><ol class="steps"><li><b>Crea un contexto.</b> Abre el gestor de contextos y crea un contexto JPScript.</li><li><b>Escribe el modelo.</b> Define constantes, valores aleatorios, cálculos y variables de salida en el IDE.</li><li><b>Añade una pregunta.</b> Referencia el UUID desde Numerical JPScript o desde una pregunta Cloze de majpscript.</li><li><b>Previsualiza variantes.</b> Ejecuta la pregunta varias veces y revisa valores, gráficos y calificación.</li><li><b>Reutiliza con intención.</b> Comparte un UUID entre preguntas relacionadas si deben usar el mismo modelo.</li></ol><h2>Con majpscript</h2><p>majpscript amplía la edición Cloze de Moodle con variables y gráficos JPScript. El texto Cloze puede referenciar valores del contexto y combinar subpreguntas numéricas, de respuesta corta y de opción múltiple en un mismo escenario. En los tipos compatibles también se pueden usar marcadores de variables en las respuestas. Consulta la <a href="https://github.com/juacas/moodle-qtype_majpscript">documentación del plugin majpscript</a>.</p><div class="note"><b>Consejo de autoría</b><p>Guarda los datos y cálculos compartidos en el contexto. Mantén el enunciado, los campos de respuesta y la retroalimentación específica en la pregunta.</p></div><p>El ejemplo capturado combina gráficos de constelación y señal de JPScript con respuestas Cloze numéricas. En el editor Cloze, <code>[Rb]</code> referencia una variable de salida y <code>5%</code> fija una tolerancia porcentual.</p><figure><img src="../assets/images/screenshots/majpscript-cloze.png" alt="Editor Cloze numérico real con la variable Rb y tolerancia del cinco por ciento"><figcaption>Editor Cloze real de majpscript · variable de salida y tolerancia</figcaption></figure><figure><img src="../assets/images/screenshots/majpscript-preview-plots.png" alt="Previsualización real de una pregunta majpscript con gráficos"><figcaption>Captura real de Moodle · etiquetas de la instalación</figcaption></figure><p><a class="text-link" href="cases.html">Ver casos de uso →</a></p>
"""),
"cases": ("Casos de uso", "Patrones para preguntas aleatorias, coordinadas y visuales de ingeniería.", """
<div class="case-grid"><article><span class="tag">Aleatorización</span><h2>Genera una variante repetible</h2><p>Los valores aleatorios son pseudoaleatorios: al ejecutar de nuevo el script puede salir otra secuencia. Moodle puede volver a ejecutar el contexto de una pregunta cuando el estudiante modifica y envía respuestas. Si la respuesta esperada se recalcula con un nuevo valor aleatorio en cada paso, el objetivo puede cambiar mientras el estudiante trabaja.</p><p>Inicializa el generador una vez al principio de cada ejecución con <code>userid</code> y <code>attemptid</code>. Esos identificadores se mantienen cuando Moodle vuelve a ejecutar el mismo intento, por lo que se repite la misma secuencia para ese estudiante e intento. Un intento nuevo tiene otro <code>attemptid</code> y obtiene una variante distinta. No uses <code>attemptstepid</code> en la semilla: cambia en cada paso de respuesta y haría que los valores cambiasen durante el intento. Mantén el mismo orden de llamadas aleatorias para reproducir la misma variante.</p><pre><code>seedRandom(userid + attemptid);
resistencia = random(80, 120);
tolerancia = random(-5, 5);
voltaje = 12;
corriente = voltaje / resistencia;
outputvars = [resistencia, tolerancia, voltaje, corriente];</code></pre><p>Las dos llamadas a <code>random</code> devuelven los mismos valores al volver a ejecutar este intento. Consulta la <a href="language.html">referencia del lenguaje</a> para ver las funciones aleatorias y sus firmas.</p></article><article><span class="tag">Contexto compartido</span><h2>Usa un contexto en varias preguntas</h2><p>Referencia el mismo UUID desde distintas definiciones. Los cambios del contexto se comparten y cada pregunta puede evaluar un paso diferente del modelo.</p><figure><img src="../assets/images/screenshots/context-manager.png" alt="Tarjetas reales del gestor de contextos"><figcaption>Captura real de Moodle · etiquetas de la instalación</figcaption></figure></article><article><span class="tag">Cloze</span><h2>Combina JPScript y majpscript</h2><p>Incluye variables generadas y gráficos en una pregunta Cloze, y mezcla respuestas numéricas con opción múltiple o respuesta corta.</p><figure><img src="../assets/images/screenshots/majpscript-cloze.png" alt="Editor Cloze real de majpscript con una variable de salida en la respuesta numérica"><figcaption>Editor Cloze real de majpscript · marcador de variable</figcaption></figure></article><article><span class="tag">Cuestionario coordinado</span><h2>Secuencia de preguntas relacionadas</h2><p>Comparte un escenario como un balance de enlace. Pregunta por potencia recibida, margen de ruido y rendimiento manteniendo coherente el escenario.</p></article></div>
"""),
"contexts": ("Gestor de contextos JPScript", "Crea, inspecciona, comparte y mantiene contextos reutilizables.", """
<p class="lead">Un contexto es un documento JPScript versionado e identificado por un UUID. Las preguntas referencian ese UUID para reutilizar un modelo en un curso o exportarlo a otros docentes.</p><figure><img src="../assets/images/screenshots/context-manager.png" alt="Gestor de contextos real con tarjetas y búsqueda"><figcaption>Captura real de Moodle · etiquetas de la instalación</figcaption></figure><h2>Contenido del contexto</h2><ul><li>Código JPScript, descripción opcional y versión.</li><li>Variables finales disponibles para los enunciados y gráficos.</li><li>Definiciones de gráficos y adjuntos CSV o JSON.</li><li>Información de definiciones de preguntas e intentos activos.</li></ul><h2>Gestiona la colección</h2><p>Busca por nombre o descripción, ordena y cambia entre tarjetas y tabla. Las acciones de detalle abren variables de salida, previsualización de gráficos, definiciones y usos en actividades. Edita el contexto en el IDE y exporta el JSON completo para trasladarlo a otra instalación.</p><h2>Compartir y modificar</h2><p>La importación puede crear un UUID nuevo o actualizar un contexto conservando su UUID. Antes de aplicar una actualización, el gestor muestra un resumen de cambios. Un contexto compartido está pensado para reutilizarse: al editarlo se actualizan todas las preguntas que lo referencian. No se puede borrar mientras existan definiciones o usos activos que lo referencien.</p><div class="note"><b>UUID estable</b><p>Conserva el UUID si varias preguntas deben compartir el modelo. Importa con un UUID nuevo para crear una copia independiente.</p></div>
"""),
"ide": ("IDE de JPScript", "Editor web para scripts, ficheros de datos, salidas y gráficos.", """
<p class="lead">El IDE reúne la edición del script y la inspección del contexto. Incluye editor con ayuda, ejecución, adjuntos y editores visuales de gráficos.</p><figure><img src="../assets/images/screenshots/jpscript-ide.png" alt="IDE real de JPScript con código y paneles de resultados"><figcaption>Captura real de Moodle · etiquetas de la instalación</figcaption></figure><h2>Áreas del editor</h2><ul><li><b>Script:</b> edita y ejecuta el programa para revisar el resultado.</li><li><b>Consola:</b> evalúa expresiones y consulta sugerencias con ayuda.</li><li><b>Variables de salida:</b> inspecciona los valores que se exponen a las preguntas.</li><li><b>Ficheros:</b> crea, pega o carga datos CSV y JSON; edita la tabla o el código y guarda los cambios.</li><li><b>Plots:</b> crea y edita gráficos MathPlot, Plotly o URL externa a partir de variables finales.</li></ul><h2>Guardado y contextos compartidos</h2><p>La barra de herramientas indica cambios sin guardar. Guarda tras modificar código, ficheros o gráficos. La ficha informa cuando un contexto se comparte, ya que las modificaciones afectan a todas las preguntas que usan su UUID.</p><h2>Autoría de gráficos</h2><p>Los editores visuales componen las definiciones y conservan su código. Selecciona variables de salida como series o introduce series inline cuando esté disponible. La previsualización refleja los cambios de datos, ejes y estilo.</p>
"""),
"plots": ("Sistema de plots", "Demos en vivo de MathPlot y Plotly y recursos interactivos externos.", """
<p class="lead">Los gráficos se guardan en una sección propia del contexto y se renderizan con las variables finales. Prueba los controles; las demos cargan los bundles MathPlot, D3, Math.js y Plotly que distribuye el plugin.</p>
<section class="demo-grid"><article class="demo-card"><div class="demo-heading"><div><span class="tag">MathPlot · D3 + Math.js</span><h2>Función y serie de datos</h2></div><button class="button small" id="math-reset">Restablecer vista</button></div><div id="math-demo" class="plot-host" aria-label="Demo interactiva de MathPlot"></div><div class="demo-controls"><label>Amplitud <input id="math-amplitude" type="range" min="0.5" max="3" step="0.1" value="1.5"><output id="math-amplitude-value">1.5</output></label><label>Frecuencia <input id="math-frequency" type="range" min="0.5" max="3" step="0.1" value="1"><output id="math-frequency-value">1</output></label></div><p class="muted">Arrastra para desplazar y usa la rueda o el trackpad para ampliar.</p></article><article class="demo-card"><div class="demo-heading"><div><span class="tag">Plotly · Interactivo 2D</span><h2>Comparación de señales</h2></div><button class="button small" id="plotly-update">Generar datos</button></div><div id="plotly-demo" class="plot-host plotly-host" aria-label="Demo interactiva de Plotly"></div><div class="demo-controls"><label>Series <select id="plotly-series"><option value="sine">Seno y coseno</option><option value="damped">Señal amortiguada</option><option value="scatter">Muestras dispersas</option></select></label></div><p class="muted">Usa la barra de Plotly para ampliar, desplazar, restablecer o guardar una imagen.</p></article><article class="demo-card demo-card-wide"><div class="demo-heading"><div><span class="tag">Plotly · Scatter 3D</span><h2>Explora una hélice tridimensional</h2></div></div><div id="plotly-3d-demo" class="plot-host plotly-host plotly-3d-host" aria-label="Scatter 3D interactivo de una hélice con Plotly"></div><p class="muted">Arrastra para girar los ejes X, Y y Z. Usa la rueda para ampliar y haz doble clic para restablecer la cámara.</p></article></section>
<h2>Trabajar con plots en el IDE</h2>
<p>Abre el panel <b>Plots</b> del IDE de JPScript para gestionar las visualizaciones del contexto. El botón <b>Añadir plot</b> abre un diálogo con tres opciones: <b>Añadir Mathplot</b>, <b>Añadir Plotly</b> y <b>Añadir URL externo</b>. El IDE inserta una definición inicial con un identificador único. Cada tarjeta muestra la previsualización y permite editar el gráfico, cambiar su identificador o borrarlo. El código fuente de los plots también se puede revisar en el panel. La acción para migrar aparece cuando se detectan definiciones antiguas inline en el script.</p>
<p>Los editores visuales muestran una previsualización en vivo. Modifica los controles y comprueba el resultado antes de pulsar <b>Aplicar</b>; <b>Cancelar</b> descarta los cambios. Los iconos de ayuda explican cada campo. Al editar un plot, el IDE marca el contexto como modificado; guarda el contexto al terminar.</p>
<h2>Editor MathPlot</h2>
<p>MathPlot dibuja funciones, puntos, líneas, segmentos y áreas. El editor se organiza en tres pestañas:</p>
<ul><li><b>Series</b> permite añadir series de datos. Se define una etiqueta y se elige la fuente con el selector de variables de salida o se introducen datos inline. Los puntos se pueden escribir como objetos en <b>Puntos X/Y</b> (coordenadas y atributos opcionales, como etiquetas) o como <b>Arrays X/Y</b> separados. Los formatos son excluyentes: al cambiar, el editor pregunta si se quieren transformar los datos, ignorarlos o cancelar.</li><li><b>Funciones</b> añade expresiones que se muestrean y dibujan. Configura la expresión, el rango X, el paso de muestreo o el máximo de muestras, el color, grosor y estilo de línea. El botón <b>Definiciones</b> muestra las funciones JPScript que pueden usarse en una expresión del gráfico. Los campos numéricos admiten variables escalares del contexto y expresiones aritméticas. La previsualización refleja cada cambio.</li><li><b>Estilo y ejes</b> reúne tamaño, fondo, cuadrícula y posición de leyenda. La escala automática se configura por separado para X e Y; también se puede definir el encuadre inicial. Los límites interactivos de X e Y son independientes del encuadre inicial. Configura el estilo de los ejes, el zoom y desplazamiento, la proporción 1:1, las coordenadas del cursor, las etiquetas de puntos y el resaltado de ejes.</li></ul>
<p>Las series y las funciones comparten una leyenda. Puede ocultarse o colocarse en el pie, la cabecera o la esquina superior derecha. Los selectores de color permiten ajustar transparencia. Pulsa <b>Aplicar</b> para conservar la definición previsualizada.</p>
<figure><img src="../assets/images/screenshots/mathplot-editor.png" alt="Editor MathPlot real con previsualización de constelación"><figcaption>Captura real de Moodle · etiquetas de la instalación</figcaption></figure>
<h2>Chart Editor de Plotly</h2>
<p>Pulsa <b>Editar</b> en un gráfico Plotly para abrir Chart Editor. En el panel izquierdo, las pestañas <b>Structure</b>, <b>Style</b> y <b>Annotate</b> organizan la figura. Structure permite gestionar trazas, subplots y transforms; en cada traza se selecciona el tipo y los valores X, Y o Z. Los selectores ofrecen las series compatibles de las variables de salida. Las series inline ya presentes en la figura se conservan como inline; no se editan desde el selector de variables. Style configura la apariencia de la figura y sus ejes, y Annotate añade etiquetas y elementos relacionados. El panel derecho muestra la previsualización interactiva. Pulsa <b>Apply</b> para actualizar el plot o <b>Cancel</b> para descartar los cambios.</p>
<p>Chart Editor modifica los datos, la presentación y las anotaciones de la figura Plotly. El IDE conserva el identificador y el resto del contexto al aplicar los cambios. Vuelve a ejecutar JPScript si cambió el código fuente o los datos desde la última ejecución.</p>
<figure><img src="../assets/images/screenshots/plotly-editor.png" alt="Editor Chart de Plotly real con scatter 3D"><figcaption>Captura real de Moodle · etiquetas de la instalación</figcaption></figure>
<h2>Editor de URL externo</h2>
<p>Un plot externo muestra un recurso interactivo en un iframe. El editor permite escribir el URL o seleccionar una variable de texto de las salidas JPScript. Si el URL tiene una query string, el editor separa sus parámetros para editarlos individualmente. Los parámetros pueden proceder de una variable objeto o introducirse como pares clave/valor; cada valor también puede referenciar variables de salida. Configura el título y la proporción (16:9 por defecto) y comprueba la previsualización. El gráfico renderizado incluye un botón flotante para maximizar y restaurar su tamaño.</p>
<h2>Expresiones y datos del contexto</h2>
<p>Los campos numéricos de MathPlot aceptan valores literales o expresiones con variables escalares generadas por el contexto JPScript. Una función puede combinar, por ejemplo, una amplitud y frecuencia del contexto, y reutilizar esas variables en el encuadre o el paso de muestreo. El editor sugiere variables disponibles, incluidos atributos escalares de objetos como <code>param.m</code>. Al renderizar, el gráfico recibe solo las variables escalares que necesita.</p>
<h2>Plots en la pregunta</h2>
<p>Los gráficos se insertan en el enunciado y se representan con los valores finales del contexto. MathPlot ofrece zoom y desplazamiento según su configuración; Plotly muestra su barra de navegación y los recursos externos se cargan en un iframe aislado. Todos los gráficos tienen un control para maximizar y restaurar la visualización.</p>
<div class="note"><b>Bundles de las demos</b><p>El sitio incluye copias locales de las librerías de visualización del plugin y no depende de un CDN externo.</p></div>
<h2>Anexo técnico</h2>
<p>Esta sección describe la serialización de las definiciones para autores de contextos e integraciones. Los editores visuales crean y actualizan estas estructuras.</p>
<h3>Colección de plots del contexto</h3>
<p>Los plots persistentes se guardan en el objeto <code>plots</code> del contexto. Cada propiedad es un identificador único; su registro indica el motor y contiene la definición correspondiente.</p>
<pre><code>plots = {
  "signal": {
    "engine": "mathplot",
    "definition": { "width": "auto", "height": 300 }
  },
  "scatter": {
    "engine": "plotly",
    "definition": { "figure": { "data": [], "layout": {} } }
  }
};</code></pre>
<p>Los scripts antiguos pueden declarar plots inline en <code>plotdefs</code>. El IDE puede migrar las definiciones detectadas a la colección del contexto.</p>
<h3>Definición MathPlot</h3>
<p>La definición MathPlot contiene opciones del widget como dimensiones, ejes, encuadre inicial y datos. <code>samples</code> almacena series de datos y <code>piecewiseFunctions</code> expresiones de funciones. Las referencias a variables se representan como un objeto con una ruta <code>ref</code>. Los objetos punto inline y los arrays X/Y permanecen dentro de la definición.</p>
<pre><code>{
  "width": "auto",
  "height": 300,
  "initialFrame": { "xDomain": [-5, 5], "yDomain": [-2, 2] },
  "samples": [{
    "label": "Medidas",
    "points": { "ref": "measurements" },
    "style": { "shape": "circle", "color": "#2176bd" }
  }],
  "piecewiseFunctions": [{
    "expr": "Ac * cos(2 * fc * pi * x)",
    "domain": [-5, 5], "samples": 1000, "label": "Portadora"
  }],
  "legendPosition": "top-right"
}</code></pre>
<p>Los parámetros escalares de MathPlot pueden expresarse como cadenas numéricas. La expresión <code>"5 * Ts"</code> se evalúa con el contexto; una referencia directa como <code>{"ref":"plot_xmax"}</code> enlaza el ajuste a una variable.</p>
<h3>Definición Plotly</h3>
<p>Una definición Plotly contiene una figura estándar de Plotly. El objeto <code>figure</code> puede incluir datos de trazas, layout y configuración o frames opcionales. Las series seleccionadas desde variables de salida se guardan como referencias; los arrays inline se mantienen en la figura.</p>
<pre><code>{
  "engine": "plotly",
  "definition": {
    "figure": {
      "data": [{
        "type": "scatter", "mode": "lines",
        "x": { "ref": "time" }, "y": { "ref": "signal" }
      }],
      "layout": { "title": { "text": "Señal" } },
      "config": { "responsive": true, "displaylogo": false }
    }
  }
}</code></pre>
<p>Para un scatter 3D, añade una traza <code>scatter3d</code> con series X, Y y Z. La hélice interactiva anterior genera las coordenadas inline; esta definición enlaza los tres ejes con salidas de JPScript:</p>
<pre><code>{
  "engine": "plotly",
  "definition": {
    "figure": {
      "data": [{
        "type": "scatter3d", "mode": "lines+markers",
        "name": "Trayectoria 3D",
        "x": { "ref": "scatterx" },
        "y": { "ref": "scattery" },
        "z": { "ref": "scatterz" }
      }],
      "layout": { "title": { "text": "Scatter 3D" } },
      "config": { "responsive": true, "displaylogo": false }
    }
  }
}</code></pre>
<h3>Definición de URL externo</h3>
<p>Una definición externa guarda un URL, parámetros de consulta, título, altura y proporción opcional. El URL y los valores de parámetros pueden referenciar variables del contexto. También se puede referenciar un objeto entero para los parámetros.</p>
<pre><code>{
  "engine": "iframe",
  "definition": {
    "url": { "ref": "simulatorUrl" },
    "params": { "ref": "simulatorParams" },
    "title": "Simulador interactivo",
    "height": 400,
    "aspectRatio": "16:9"
  }
}</code></pre>
<p>Consulta las <a href="https://github.com/juacas/moodle-qtype_numericaljps/blob/main/docs/mathplotWidget.md">opciones completas de MathPlot</a> y la <a href="https://github.com/juacas/moodle-qtype_numericaljps/blob/main/docs/plotly.md">documentación de Plotly</a>.</p>
"""),
"language": ("Referencia del lenguaje JPScript", "Sintaxis, tipos, catálogo de funciones, matrices y datos adjuntos.", REFERENCE_ES),
"telecom": ("Ejemplos para ingeniería de telecomunicación", "Patrones para problemas de comunicaciones y procesado de señal.", """
<p class="lead">Estos ejemplos muestran cómo un contexto JPScript compartido puede generar una familia de variantes de una pregunta.</p><div class="case-grid"><article><span class="tag">Balance de enlace</span><h2>Potencia recibida</h2><pre><code>var txdbm = 20;
var distanciaKm = 0.8;
var frecuenciaMHz = 2400;
perdida = 32.44 + 20*log10(frecuenciaMHz) + 20*log10(distanciaKm);
recibidaDbm = txdbm - perdida;
outputvars = [txdbm, distanciaKm, frecuenciaMHz, perdida, recibidaDbm];</code></pre><p>Pregunta por la pérdida, la potencia recibida o la distancia máxima para un umbral.</p></article><article><span class="tag">Modulación digital</span><h2>Ruido y BER</h2><p>Genera energía de bit y nivel de ruido, calcula una relación señal a ruido aproximada y representa cómo varía la respuesta con un parámetro usando MathPlot o Plotly.</p></article><article><span class="tag">Preguntas coordinadas</span><h2>Un escenario, varias preguntas</h2><p>Reutiliza el contexto de un canal y pregunta en secuencia sobre atenuación, señal recibida, margen y efecto de cambiar un componente. Usa majpscript si la secuencia se presenta en una sola pregunta Cloze.</p></article></div><p><a href="plots.html">Abrir demos interactivas →</a></p>
"""),
"students": ("Para estudiantes", "Consulta valores, explora gráficos y responde en Moodle.", """
<p class="lead">Las preguntas Numerical JPScript y majpscript se responden en la página habitual de Moodle. El script se ejecuta en segundo plano para generar los valores de tu intento.</p><ol class="steps"><li><b>Lee el escenario.</b> Comprueba los valores, unidades e instrucciones de redondeo.</li><li><b>Explora el gráfico.</b> Usa zoom y desplazamiento si están disponibles. Restablece la vista si pierdes la escala.</li><li><b>Calcula el resultado.</b> Controla las unidades y cifras significativas. Sigue el formato pedido.</li><li><b>Introduce y envía.</b> Completa el campo de respuesta y entrega el intento según las instrucciones docentes.</li></ol><figure><img src="../assets/images/screenshots/majpscript-preview-answers.png" alt="Pregunta majpscript real con gráfico de señal y campos numéricos"><figcaption>Previsualización real de majpscript · señal y respuestas</figcaption></figure><div class="note"><b>Los plots son una ayuda</b><p>Lee con atención los nombres de ejes y unidades. El gráfico puede mostrar valores redondeados y la calificación usar el resultado completo.</p></div>
"""),
"admins": ("Para administradores", "Instalación e intérprete con control de recursos.", """
<p class="lead">Numerical JPScript es un tipo de pregunta Moodle con intérprete PHP integrado. La pregunta referencia un contexto JPScript, que almacena código, ficheros y definiciones de gráficos.</p><h2>Límites de ejecución</h2><p>El administrador puede configurar un máximo de pasos de interpretación o un tiempo máximo. El límite predeterminado es de 10 000 pasos. La medición del tiempo empieza en el primer paso. Si el script excede el límite configurado, se detiene con un error de ejecución para evitar consumo ilimitado de recursos del servidor.</p><!-- QUIZ_ATTEMPT_WORKFLOWS --><h2>Despliegue</h2><p>Instala el plugin desde la administración de Moodle y ejecuta la actualización de la base de datos. Configura los límites en los ajustes del tipo de pregunta. El plugin complementario majpscript tiene sus propios requisitos. La web del proyecto se publica por separado con GitHub Pages y se excluye del archivo del plugin Moodle.</p>
"""),
}}

def html_page(lang, key, title, description, body):
    spanish = lang == "es"
    label = dict(en={"home":"Home","teachers":"For teachers","cases":"Use cases","contexts":"Contexts","ide":"IDE","plots":"Plots","language":"Language","telecom":"Telecom","students":"For students","admins":"For administrators"}, es={"home":"Inicio","teachers":"Profesores","cases":"Casos de uso","contexts":"Contextos","ide":"IDE","plots":"Plots","language":"Lenguaje","telecom":"Telecom","students":"Estudiantes","admins":"Administración"})[lang]
    base = "../" if spanish else ""
    screenshottitle = "Abrir captura a tamaño completo" if spanish else "Open full-size screenshot"
    body = body.replace("<!-- QUIZ_ATTEMPT_WORKFLOWS -->", quiz_attempt_workflows(lang)) if key == "admins" else body
    body = re.sub(r'<img src="([^"]*assets/images/screenshots/[^"]+)" alt="([^"]+)">',
        lambda match: f'<a href="{match.group(1)}" target="_blank" rel="noopener" title="{screenshottitle}"><img src="{match.group(1)}" alt="{match.group(2)}" loading="lazy"></a>', body)
    switch = ("../" if spanish else "es/") + ("index" if key == "home" else key) + ".html"
    switch_text = "English" if spanish else "Español"
    nav = "".join(f'<a class="{"active" if p == key else ""}" href="{"index" if p == "home" else p}.html">{escape(n)}</a>' for p, n in NAV[lang])
    # Keep the nav compact on small screens; CSS turns it into a horizontal scroller.
    mermaid_script = ('<script type="module">import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@12.0.0/dist/mermaid.esm.min.mjs"; mermaid.initialize({startOnLoad: true, securityLevel: "strict"});</script>' if key == "admins" else "")
    return f'''<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="{escape(description)}"><title>{escape(title)} · Numerical JPScript</title><link rel="icon" href="{base}assets/images/JPScriptLogo_small_notext.png"><link rel="stylesheet" href="{base}assets/css/site.css"></head><body><header class="site-header"><a class="brand" href="index.html"><img src="{base}assets/images/JPScriptLogo_small.png" alt=""><span>Numerical <b>JPScript</b></span></a><nav aria-label="{label}">{nav}</nav><a class="lang" href="{switch}" lang="{'en' if spanish else 'es'}">{switch_text}</a></header><main><div class="page-heading"><p class="eyebrow">Numerical JPScript · Moodle</p><h1>{escape(title)}</h1><p>{escape(description)}</p></div><div class="content">{body}</div></main><footer class="site-footer"><div><a href="index.html" class="footer-brand"><img src="{base}assets/images/JPScriptLogo_small.png" alt="Numerical JPScript"></a><p>{'Open source question type for Moodle' if not spanish else 'Tipo de pregunta de código abierto para Moodle'}</p></div><div class="institution-logos"><a href="https://www.uva.es"><img src="{base}assets/images/logo-cuatricromia-negativo.png" alt="Universidad de Valladolid"></a><a href="https://eduvalab.uva.es"><img src="{base}assets/images/eduvalab-logo.png" alt="EduvaLab"></a></div><p class="copyright">Numerical JPScript · <a href="https://github.com/juacas/moodle-qtype_numericaljps">GitHub</a> · <a href="{switch}">{switch_text}</a></p></footer>{f'<script src="{base}assets/vendor/require.min.js"></script><script src="{base}assets/js/plot-demos.js"></script>' if key == 'plots' else ''}{mermaid_script}</body></html>'''

def main():
    for lang, pages in PAGES.items():
        dest = ROOT / ("es" if lang == "es" else "")
        dest.mkdir(parents=True, exist_ok=True)
        for key, (title, description, body) in pages.items():
            (dest / (key + ".html")).write_text(html_page(lang, key, title, description, body), encoding="utf-8")
        (dest / "index.html").write_text((dest / "home.html").read_text(encoding="utf-8"), encoding="utf-8")

if __name__ == "__main__":
    main()
