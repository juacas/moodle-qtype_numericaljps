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

PAGES = {
"en": {
"home": ("Numerical JPScript", "A Moodle question type for numerical problems with shared, executable contexts and interactive plots.", """
<section class="hero"><div><p class="eyebrow">Moodle question type · Open source</p><h1>Numerical problems that can think, adapt and explain.</h1><p class="lead">Numerical JPScript combines a programmable answer model, reusable question contexts, assisted authoring and interactive visualizations in Moodle.</p><div class="actions"><a class="button primary" href="teachers.html">Explore the teacher guide</a><a class="button" href="plots.html">Try live plot demos</a></div><p class="muted">Built for engineering and science teaching. Works with the companion <strong>majpscript</strong> question type.</p></div><img class="hero-logo" src="assets/images/JPScriptLogo.png" alt="JPScript logo"></section>
<section class="feature-grid"><article><span class="icon">ƒ</span><h2>Executable context</h2><p>Write JPScript once, calculate randomized values, derive results and expose selected variables to the question.</p></article><article><span class="icon">▦</span><h2>Reusable questions</h2><p>Share a UUID context across question definitions and coordinate a quiz around common data.</p></article><article><span class="icon">⌁</span><h2>Visual explanations</h2><p>Use MathPlot, Plotly and external interactive resources beside the question and answer flow.</p></article></section>
<section class="split"><div><p class="eyebrow">A complete authoring loop</p><h2>From script to student feedback</h2><p>Authors edit a context in the JPScript IDE, choose which results are available, attach CSV or JSON data, and create plots from the final outputs. Students see the generated values and visuals in the question, then submit numeric or symbolic responses.</p><a class="text-link" href="ide.html">See how the IDE works →</a></div><figure><img src="assets/images/ide-workspace.svg" alt="Illustrative JPScript IDE workspace with script, outputs and plots"><figcaption>Illustrative interface · English labels</figcaption></figure></section>
<section class="callout"><div><h2>Start with a working example</h2><p>Open the live plot demos, then use the language and authoring guides to adapt them to your course.</p></div><a class="button primary" href="plots.html">Open plot demos</a></section>
"""),
"teachers": ("For teachers", "Authoring workflow, question integration and classroom patterns.", """
<p class="lead">Numerical JPScript gives question authors a reusable calculation context and a standard Moodle response workflow.</p><h2>Typical workflow</h2><ol class="steps"><li><b>Create a context.</b> Open the context manager and start a JPScript context.</li><li><b>Write the model.</b> Define constants, randomized values, calculations and output variables in the IDE.</li><li><b>Add a question.</b> Reference the context from a Numerical JPScript question or from a majpscript Cloze question.</li><li><b>Preview variants.</b> Run the question repeatedly and inspect values, plots and grading behavior.</li><li><b>Reuse deliberately.</b> Reuse one context UUID across related questions when they should share the same model.</li></ol><h2>With majpscript</h2><p>majpscript extends Moodle’s Cloze editing flow with JPScript variables and plots. Cloze text can refer to context values, and numeric, short-answer and multiple-choice subquestions can be coordinated around the same generated scenario. See the <a href="https://github.com/juacas/moodle-qtype_majpscript">majpscript plugin</a> documentation for installation and supported question types.</p><div class="note"><b>Authoring tip</b><p>Put shared data and calculations in the context. Keep question wording, answer fields and per-question feedback in the question definition.</p></div><figure><img src="assets/images/question-preview.svg" alt="Illustrative Moodle question preview"><figcaption>Illustrative interface · English labels</figcaption></figure><p><a class="text-link" href="cases.html">Browse classroom use cases →</a></p>
"""),
"cases": ("Use cases", "Patterns for randomized, coordinated and visual engineering questions.", """
<div class="case-grid"><article><span class="tag">Randomization</span><h2>Generate a repeatable problem variant</h2><p>Random values are pseudo-random: running the script again can produce a different sequence. Moodle may rerun a question context as a learner edits and submits answers. If the expected answer is recalculated from a new random value at each step, the target can move while the learner is working.</p><p>Seed the generator once at the start of each run with <code>userid</code> and <code>attemptid</code>. Those identifiers stay the same when Moodle reruns the same attempt, so the same sequence is produced for that learner and attempt. A new attempt has a different <code>attemptid</code> and gets a different variant. Do not use <code>attemptstepid</code> in the seed: it changes on each response step and would make the values change during the attempt. Keep the order of random calls the same whenever you want to reproduce the same variant.</p><pre><code>seedRandom(userid + attemptid);
resistance = random(80, 120);
tolerance = random(-5, 5);
voltage = 12;
current = voltage / resistance;
outputvars = [resistance, tolerance, voltage, current];</code></pre><p>Both calls to <code>random</code> now return the same values when this attempt is run again. See the <a href="language.html">language reference</a> for the random functions and their signatures.</p></article><article><span class="tag">Shared context</span><h2>Use one context in several questions</h2><p>Reference the same context UUID from multiple question definitions. A change to the context is shared, while each question can ask a different step in the same model.</p><figure><img src="assets/images/context-cards.svg" alt="Context manager card list"><figcaption>Illustrative interface · English labels</figcaption></figure></article><article><span class="tag">Cloze</span><h2>Combine JPScript with majpscript</h2><p>Place generated variables and plots in a Cloze question, then mix numeric response fields with multiple choice or short answers. Variable placeholders can also appear in answer definitions where supported.</p></article><article><span class="tag">Coordinated quiz</span><h2>Build a sequence of related questions</h2><p>Use a shared scenario such as a communication link budget. Ask separate questions about received power, noise margin and system performance while keeping the underlying scenario consistent.</p></article></div>
"""),
"contexts": ("JPScript context manager", "Create, inspect, share and maintain reusable JPScript contexts.", """
<p class="lead">A context is a versioned JPScript document identified by a UUID. Questions reference that UUID so authors can reuse a model across a course or export it for colleagues.</p><figure><img src="assets/images/context-cards.svg" alt="Illustrative context manager with searchable cards"><figcaption>Illustrative interface · English labels</figcaption></figure><h2>What a context contains</h2><ul><li>JPScript source, optional description and version metadata.</li><li>Final output variables available to question text and plots.</li><li>Plot definitions and CSV or JSON attachments.</li><li>Usage information for question definitions and activity attempts.</li></ul><h2>Manage a collection</h2><p>Search by name or description, sort the collection, and switch between cards and table view. The detail actions open output variables, plot previews, question definitions and activity usages. Edit a context in the JPScript IDE; export its complete JSON to move it between installations.</p><h2>Sharing and changes</h2><p>Import can create a new context UUID or update an existing context while preserving its UUID. The manager shows the change summary before confirming an update. A shared context is designed to be reusable: editing it updates every question that references the UUID. Deletion is blocked while question definitions or active activity usages still reference it.</p><div class="note"><b>Stable links</b><p>Keep the UUID when a group of questions should follow the same model. Import under a new UUID when you need an independent copy.</p></div>
"""),
"ide": ("JPScript IDE", "An in-browser editor for scripts, data files, outputs and plots.", """
<p class="lead">The IDE brings script editing and context inspection together. It supports syntax-aware editing, execution feedback, autocomplete help, attachments and visual plot editors.</p><figure><img src="assets/images/ide-workspace.svg" alt="Illustrative JPScript IDE showing code and output panels"><figcaption>Illustrative interface · English labels</figcaption></figure><h2>Editor areas</h2><ul><li><b>Script:</b> edit the JPScript program and run it to inspect the result.</li><li><b>Console:</b> evaluate expressions and browse completion help.</li><li><b>Output variables:</b> inspect the values exposed to questions after execution.</li><li><b>Files:</b> create, paste or upload CSV and JSON data files; edit the table or source and save changes.</li><li><b>Plots:</b> create and edit MathPlot, Plotly or external URL plots from final output variables.</li></ul><h2>Saving and shared contexts</h2><p>Unsaved edits are marked in the toolbar. Save after changing code, files or plot definitions. The context card shows when a context is shared, because edits affect every question using its UUID.</p><h2>Plot authoring</h2><p>The visual editors compose plot definitions while retaining editable source. Select output variables as named series or enter inline series where supported. The preview updates as you change axes, data and style.</p>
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
<figure><img src="assets/images/mathplot-editor.svg" alt="Illustrative MathPlot editor"><figcaption>Illustrative interface · English labels</figcaption></figure>
<h2>Plotly Chart Editor</h2>
<p>Choose <b>Edit</b> on a Plotly visualization to open the Chart Editor. The left side organizes the figure into <b>Structure</b>, <b>Style</b> and <b>Annotate</b> sections. Structure manages traces, subplots and transforms; a trace’s type and X, Y or Z values can be selected there. The selectors list compatible output-variable series. Inline arrays already in the figure remain available as inline series and are not edited through the variable selector. Style controls the figure and axes, while Annotate adds labels and related visual details. The right side displays the interactive chart preview. Use <b>Apply</b> to update the plot or <b>Cancel</b> to leave the definition unchanged.</p>
<p>Chart Editor works on the Plotly figure’s data, layout and annotations. The IDE preserves the plot identifier and other context data when applying an edit. Run JPScript again if a plot’s source or output data has changed since it was rendered.</p>
<figure><img src="assets/images/plotly-editor.svg" alt="Illustrative Plotly chart editor"><figcaption>Illustrative interface · English labels</figcaption></figure>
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
<p class="lead">A Numerical JPScript question is answered through the familiar Moodle question page. The script runs behind the scenes to create the values for your attempt.</p><ol class="steps"><li><b>Read the scenario.</b> Check all values, units and rounding instructions.</li><li><b>Explore the plot.</b> Use zoom and pan controls where available. Reset the view if you lose the original scale.</li><li><b>Calculate your result.</b> Keep track of units and significant figures. Follow the requested answer format.</li><li><b>Enter and submit.</b> Use the response field and submit the attempt as instructed by your teacher.</li></ol><figure><img src="assets/images/question-preview.svg" alt="Illustrative question with generated data and plot"><figcaption>Illustrative interface · English labels</figcaption></figure><div class="note"><b>Plots are aids</b><p>Read axis labels and units carefully. A plotted curve may use rounded display values while grading uses the full calculated result.</p></div>
"""),
"admins": ("For administrators", "Install and operate the interpreter with controlled resource use.", """
<p class="lead">Numerical JPScript is a Moodle question type with an embedded PHP interpreter. The question stores a reference to a JPScript context; the context stores source, files and plot definitions.</p><h2>Execution and resource limits</h2><p>Administrators can configure a maximum number of interpreter steps or a maximum runtime. The default step limit is 10,000. Runtime measurement begins at the first execution step. A script that exceeds its configured limit stops with a runtime error so a question cannot consume unbounded server resources.</p><h2>Request flow</h2><figure><img src="assets/images/request-sequence.svg" alt="Sequence diagram from Moodle question to JPScript evaluation and plot rendering"><figcaption>Question attempt flow · English labels</figcaption></figure><ol class="steps"><li>Moodle loads the question definition and referenced context.</li><li>The interpreter evaluates the context with the attempt’s initial values and configured execution control.</li><li>Final variables, attachments and plot definitions are resolved for rendering.</li><li>Moodle displays the question; student responses are checked by the question behavior.</li></ol><h2>Deployment</h2><p>Install the plugin through the Moodle administration flow, run the database upgrade, and configure execution limits in the question type settings. The optional companion majpscript plugin has its own installation and version requirements. The project website is published separately with GitHub Pages; the website directory is excluded from the Moodle plugin archive.</p>
"""),
},
"es": {
"home": ("Numerical JPScript", "Un tipo de pregunta Moodle para problemas numéricos con contextos ejecutables reutilizables y gráficos interactivos.", """
<section class="hero"><div><p class="eyebrow">Tipo de pregunta Moodle · Código abierto</p><h1>Problemas numéricos que calculan, se adaptan y explican.</h1><p class="lead">Numerical JPScript combina un modelo de respuesta programable, contextos reutilizables, edición asistida y visualizaciones interactivas dentro de Moodle.</p><div class="actions"><a class="button primary" href="teachers.html">Guía para profesores</a><a class="button" href="plots.html">Probar demos en vivo</a></div><p class="muted">Diseñado para enseñar ciencias e ingeniería. Funciona con el tipo de pregunta complementario <strong>majpscript</strong>.</p></div><img class="hero-logo" src="../assets/images/JPScriptLogo.png" alt="Logotipo de JPScript"></section>
<section class="feature-grid"><article><span class="icon">ƒ</span><h2>Contexto ejecutable</h2><p>Escribe JPScript una vez, calcula valores aleatorios, deriva resultados y publica las variables elegidas en la pregunta.</p></article><article><span class="icon">▦</span><h2>Preguntas reutilizables</h2><p>Comparte un contexto UUID entre definiciones de preguntas y coordina un cuestionario con datos comunes.</p></article><article><span class="icon">⌁</span><h2>Explicaciones visuales</h2><p>Usa MathPlot, Plotly y recursos interactivos externos junto a la pregunta y al flujo de respuesta.</p></article></section>
<section class="split"><div><p class="eyebrow">Un flujo completo de autoría</p><h2>Del script a la respuesta del estudiante</h2><p>El autor edita el contexto en el IDE de JPScript, elige los resultados disponibles, adjunta datos CSV o JSON y crea gráficos a partir de las variables finales. El estudiante ve los valores y gráficos de su pregunta y envía una respuesta numérica o simbólica.</p><a class="text-link" href="ide.html">Cómo funciona el IDE →</a></div><figure><img src="../assets/images/ide-workspace.svg" alt="IDE JPScript ilustrativo con código, resultados y gráficos"><figcaption>Interfaz ilustrativa · Etiquetas en inglés</figcaption></figure></section><section class="callout"><div><h2>Empieza con un ejemplo funcional</h2><p>Prueba los gráficos interactivos y consulta las guías de lenguaje y autoría para adaptarlos a tu curso.</p></div><a class="button primary" href="plots.html">Ver demos de gráficos</a></section>
"""),
"teachers": ("Para profesores", "Flujo de autoría, integración en preguntas y patrones para el aula.", """
<p class="lead">Numerical JPScript ofrece a los autores un contexto de cálculo reutilizable y un flujo estándar de respuesta Moodle.</p><h2>Flujo habitual</h2><ol class="steps"><li><b>Crea un contexto.</b> Abre el gestor de contextos y crea un contexto JPScript.</li><li><b>Escribe el modelo.</b> Define constantes, valores aleatorios, cálculos y variables de salida en el IDE.</li><li><b>Añade una pregunta.</b> Referencia el UUID desde Numerical JPScript o desde una pregunta Cloze de majpscript.</li><li><b>Previsualiza variantes.</b> Ejecuta la pregunta varias veces y revisa valores, gráficos y calificación.</li><li><b>Reutiliza con intención.</b> Comparte un UUID entre preguntas relacionadas si deben usar el mismo modelo.</li></ol><h2>Con majpscript</h2><p>majpscript amplía la edición Cloze de Moodle con variables y gráficos JPScript. El texto Cloze puede referenciar valores del contexto y combinar subpreguntas numéricas, de respuesta corta y de opción múltiple en un mismo escenario. En los tipos compatibles también se pueden usar marcadores de variables en las respuestas. Consulta la <a href="https://github.com/juacas/moodle-qtype_majpscript">documentación del plugin majpscript</a>.</p><div class="note"><b>Consejo de autoría</b><p>Guarda los datos y cálculos compartidos en el contexto. Mantén el enunciado, los campos de respuesta y la retroalimentación específica en la pregunta.</p></div><figure><img src="../assets/images/question-preview.svg" alt="Previsualización ilustrativa de pregunta Moodle"><figcaption>Interfaz ilustrativa · Etiquetas en inglés</figcaption></figure><p><a class="text-link" href="cases.html">Ver casos de uso →</a></p>
"""),
"cases": ("Casos de uso", "Patrones para preguntas aleatorias, coordinadas y visuales de ingeniería.", """
<div class="case-grid"><article><span class="tag">Aleatorización</span><h2>Genera una variante repetible</h2><p>Los valores aleatorios son pseudoaleatorios: al ejecutar de nuevo el script puede salir otra secuencia. Moodle puede volver a ejecutar el contexto de una pregunta cuando el estudiante modifica y envía respuestas. Si la respuesta esperada se recalcula con un nuevo valor aleatorio en cada paso, el objetivo puede cambiar mientras el estudiante trabaja.</p><p>Inicializa el generador una vez al principio de cada ejecución con <code>userid</code> y <code>attemptid</code>. Esos identificadores se mantienen cuando Moodle vuelve a ejecutar el mismo intento, por lo que se repite la misma secuencia para ese estudiante e intento. Un intento nuevo tiene otro <code>attemptid</code> y obtiene una variante distinta. No uses <code>attemptstepid</code> en la semilla: cambia en cada paso de respuesta y haría que los valores cambiasen durante el intento. Mantén el mismo orden de llamadas aleatorias para reproducir la misma variante.</p><pre><code>seedRandom(userid + attemptid);
resistencia = random(80, 120);
tolerancia = random(-5, 5);
voltaje = 12;
corriente = voltaje / resistencia;
outputvars = [resistencia, tolerancia, voltaje, corriente];</code></pre><p>Las dos llamadas a <code>random</code> devuelven los mismos valores al volver a ejecutar este intento. Consulta la <a href="language.html">referencia del lenguaje</a> para ver las funciones aleatorias y sus firmas.</p></article><article><span class="tag">Contexto compartido</span><h2>Usa un contexto en varias preguntas</h2><p>Referencia el mismo UUID desde distintas definiciones. Los cambios del contexto se comparten y cada pregunta puede evaluar un paso diferente del modelo.</p><figure><img src="../assets/images/context-cards.svg" alt="Tarjetas ilustrativas del gestor de contextos"><figcaption>Interfaz ilustrativa · Etiquetas en inglés</figcaption></figure></article><article><span class="tag">Cloze</span><h2>Combina JPScript y majpscript</h2><p>Incluye variables generadas y gráficos en una pregunta Cloze, y mezcla respuestas numéricas con opción múltiple o respuesta corta.</p></article><article><span class="tag">Cuestionario coordinado</span><h2>Secuencia de preguntas relacionadas</h2><p>Comparte un escenario como un balance de enlace. Pregunta por potencia recibida, margen de ruido y rendimiento manteniendo coherente el escenario.</p></article></div>
"""),
"contexts": ("Gestor de contextos JPScript", "Crea, inspecciona, comparte y mantiene contextos reutilizables.", """
<p class="lead">Un contexto es un documento JPScript versionado e identificado por un UUID. Las preguntas referencian ese UUID para reutilizar un modelo en un curso o exportarlo a otros docentes.</p><figure><img src="../assets/images/context-cards.svg" alt="Gestor de contextos ilustrativo con tarjetas y búsqueda"><figcaption>Interfaz ilustrativa · Etiquetas en inglés</figcaption></figure><h2>Contenido del contexto</h2><ul><li>Código JPScript, descripción opcional y versión.</li><li>Variables finales disponibles para los enunciados y gráficos.</li><li>Definiciones de gráficos y adjuntos CSV o JSON.</li><li>Información de definiciones de preguntas e intentos activos.</li></ul><h2>Gestiona la colección</h2><p>Busca por nombre o descripción, ordena y cambia entre tarjetas y tabla. Las acciones de detalle abren variables de salida, previsualización de gráficos, definiciones y usos en actividades. Edita el contexto en el IDE y exporta el JSON completo para trasladarlo a otra instalación.</p><h2>Compartir y modificar</h2><p>La importación puede crear un UUID nuevo o actualizar un contexto conservando su UUID. Antes de aplicar una actualización, el gestor muestra un resumen de cambios. Un contexto compartido está pensado para reutilizarse: al editarlo se actualizan todas las preguntas que lo referencian. No se puede borrar mientras existan definiciones o usos activos que lo referencien.</p><div class="note"><b>UUID estable</b><p>Conserva el UUID si varias preguntas deben compartir el modelo. Importa con un UUID nuevo para crear una copia independiente.</p></div>
"""),
"ide": ("IDE de JPScript", "Editor web para scripts, ficheros de datos, salidas y gráficos.", """
<p class="lead">El IDE reúne la edición del script y la inspección del contexto. Incluye editor con ayuda, ejecución, adjuntos y editores visuales de gráficos.</p><figure><img src="../assets/images/ide-workspace.svg" alt="IDE JPScript ilustrativo con código y paneles de salida"><figcaption>Interfaz ilustrativa · Etiquetas en inglés</figcaption></figure><h2>Áreas del editor</h2><ul><li><b>Script:</b> edita y ejecuta el programa para revisar el resultado.</li><li><b>Consola:</b> evalúa expresiones y consulta sugerencias con ayuda.</li><li><b>Variables de salida:</b> inspecciona los valores que se exponen a las preguntas.</li><li><b>Ficheros:</b> crea, pega o carga datos CSV y JSON; edita la tabla o el código y guarda los cambios.</li><li><b>Plots:</b> crea y edita gráficos MathPlot, Plotly o URL externa a partir de variables finales.</li></ul><h2>Guardado y contextos compartidos</h2><p>La barra de herramientas indica cambios sin guardar. Guarda tras modificar código, ficheros o gráficos. La ficha informa cuando un contexto se comparte, ya que las modificaciones afectan a todas las preguntas que usan su UUID.</p><h2>Autoría de gráficos</h2><p>Los editores visuales componen las definiciones y conservan su código. Selecciona variables de salida como series o introduce series inline cuando esté disponible. La previsualización refleja los cambios de datos, ejes y estilo.</p>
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
<figure><img src="../assets/images/mathplot-editor.svg" alt="Editor MathPlot ilustrativo"><figcaption>Interfaz ilustrativa · Etiquetas en inglés</figcaption></figure>
<h2>Chart Editor de Plotly</h2>
<p>Pulsa <b>Editar</b> en un gráfico Plotly para abrir Chart Editor. En el panel izquierdo, las pestañas <b>Structure</b>, <b>Style</b> y <b>Annotate</b> organizan la figura. Structure permite gestionar trazas, subplots y transforms; en cada traza se selecciona el tipo y los valores X, Y o Z. Los selectores ofrecen las series compatibles de las variables de salida. Las series inline ya presentes en la figura se conservan como inline; no se editan desde el selector de variables. Style configura la apariencia de la figura y sus ejes, y Annotate añade etiquetas y elementos relacionados. El panel derecho muestra la previsualización interactiva. Pulsa <b>Apply</b> para actualizar el plot o <b>Cancel</b> para descartar los cambios.</p>
<p>Chart Editor modifica los datos, la presentación y las anotaciones de la figura Plotly. El IDE conserva el identificador y el resto del contexto al aplicar los cambios. Vuelve a ejecutar JPScript si cambió el código fuente o los datos desde la última ejecución.</p>
<figure><img src="../assets/images/plotly-editor.svg" alt="Editor Chart Plotly ilustrativo"><figcaption>Interfaz ilustrativa · Etiquetas en inglés</figcaption></figure>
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
<p class="lead">Una pregunta Numerical JPScript se responde en la página habitual de Moodle. El script se ejecuta en segundo plano para generar los valores de tu intento.</p><ol class="steps"><li><b>Lee el escenario.</b> Comprueba los valores, unidades e instrucciones de redondeo.</li><li><b>Explora el gráfico.</b> Usa zoom y desplazamiento si están disponibles. Restablece la vista si pierdes la escala.</li><li><b>Calcula el resultado.</b> Controla las unidades y cifras significativas. Sigue el formato pedido.</li><li><b>Introduce y envía.</b> Completa el campo de respuesta y entrega el intento según las instrucciones docentes.</li></ol><figure><img src="../assets/images/question-preview.svg" alt="Pregunta ilustrativa con datos generados y gráfico"><figcaption>Interfaz ilustrativa · Etiquetas en inglés</figcaption></figure><div class="note"><b>Los plots son una ayuda</b><p>Lee con atención los nombres de ejes y unidades. El gráfico puede mostrar valores redondeados y la calificación usar el resultado completo.</p></div>
"""),
"admins": ("Para administradores", "Instalación e intérprete con control de recursos.", """
<p class="lead">Numerical JPScript es un tipo de pregunta Moodle con intérprete PHP integrado. La pregunta referencia un contexto JPScript, que almacena código, ficheros y definiciones de gráficos.</p><h2>Límites de ejecución</h2><p>El administrador puede configurar un máximo de pasos de interpretación o un tiempo máximo. El límite predeterminado es de 10 000 pasos. La medición del tiempo empieza en el primer paso. Si el script excede el límite configurado, se detiene con un error de ejecución para evitar consumo ilimitado de recursos del servidor.</p><h2>Flujo de una respuesta</h2><figure><img src="../assets/images/request-sequence.svg" alt="Diagrama de secuencia de pregunta Moodle, intérprete y render de plots"><figcaption>Flujo del intento · Etiquetas en inglés</figcaption></figure><ol class="steps"><li>Moodle carga la definición y el contexto referenciado.</li><li>El intérprete evalúa el contexto con los datos iniciales del intento y el control de ejecución configurado.</li><li>Resuelve las variables finales, adjuntos y definiciones de plots.</li><li>Moodle presenta la pregunta y el comportamiento de pregunta evalúa las respuestas.</li></ol><h2>Despliegue</h2><p>Instala el plugin desde la administración de Moodle y ejecuta la actualización de la base de datos. Configura los límites en los ajustes del tipo de pregunta. El plugin complementario majpscript tiene sus propios requisitos. La web del proyecto se publica por separado con GitHub Pages y se excluye del archivo del plugin Moodle.</p>
"""),
}}

def screenshot_assets():
    images = ROOT / "assets" / "images"
    images.mkdir(parents=True, exist_ok=True)
    common = '<rect width="1200" height="680" rx="18" fill="#101a2a"/><rect x="10" y="10" width="1180" height="660" rx="12" fill="#f7f9fc"/><rect x="10" y="10" width="1180" height="54" rx="12" fill="#15263d"/><circle cx="38" cy="37" r="7" fill="#ff6b6b"/><circle cx="60" cy="37" r="7" fill="#ffd166"/><circle cx="82" cy="37" r="7" fill="#06d6a0"/>'
    def save(name, title, body):
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 680" role="img"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#e9f2ff"/><stop offset="1" stop-color="#f8faff"/></linearGradient></defs>{common}<text x="120" y="44" fill="#fff" font-family="Arial" font-size="18">{title}</text>{body}</svg>'
        (images / name).write_text(svg, encoding="utf-8")
    save("ide-workspace.svg", "JPScript IDE · Context: Link budget", '<rect x="28" y="84" width="750" height="550" rx="8" fill="#1e293b"/><rect x="796" y="84" width="366" height="250" rx="8" fill="#fff" stroke="#d6dfeb"/><rect x="796" y="348" width="366" height="286" rx="8" fill="#fff" stroke="#d6dfeb"/><text x="52" y="122" fill="#85c5ff" font-family="monospace" font-size="18">Script</text><text x="52" y="168" fill="#d6e5f5" font-family="monospace" font-size="16">var txPower = 20;</text><text x="52" y="202" fill="#d6e5f5" font-family="monospace" font-size="16">var distance = 0.8;</text><text x="52" y="236" fill="#d6e5f5" font-family="monospace" font-size="16">pathLoss = 32.44 + 20*log10(2400)</text><text x="52" y="270" fill="#d6e5f5" font-family="monospace" font-size="16">received = txPower - pathLoss;</text><text x="824" y="122" fill="#15263d" font-family="Arial" font-size="19" font-weight="bold">Output variables</text><text x="824" y="164" fill="#52647a" font-family="monospace" font-size="15">distanceKm    0.8</text><text x="824" y="197" fill="#52647a" font-family="monospace" font-size="15">pathLoss      98.1</text><text x="824" y="230" fill="#52647a" font-family="monospace" font-size="15">receivedDbm  -78.1</text><text x="824" y="387" fill="#15263d" font-family="Arial" font-size="19" font-weight="bold">Plots</text><path d="M830 580 C875 520 900 440 945 435 S1010 520 1065 414 S1120 420 1140 390" fill="none" stroke="#1976d2" stroke-width="5"/><path d="M830 590 H1140 M830 420 V590" stroke="#8596aa" stroke-width="2"/><text x="846" y="430" fill="#1976d2" font-family="Arial" font-size="14">Signal response</text>')
    save("context-cards.svg", "JPScript Contexts", '<rect x="28" y="84" width="1144" height="58" rx="8" fill="#fff" stroke="#d6dfeb"/><text x="54" y="121" fill="#52647a" font-family="Arial" font-size="18">Search by name or description</text><rect x="28" y="164" width="550" height="220" rx="10" fill="#e8f3ff" stroke="#1976d2" stroke-width="3"/><rect x="600" y="164" width="550" height="220" rx="10" fill="#fff" stroke="#d6dfeb"/><text x="54" y="206" fill="#15263d" font-family="Arial" font-size="23" font-weight="bold">Link budget · v4</text><text x="54" y="236" fill="#63758a" font-family="Arial" font-size="14">UUID: 3ab2…d114</text><rect x="54" y="256" width="86" height="28" rx="14" fill="#d5e9fb"/><text x="70" y="275" fill="#164e80" font-family="Arial" font-size="13">Selected</text><text x="54" y="320" fill="#52647a" font-family="Arial" font-size="16">Output variables: 12</text><text x="54" y="350" fill="#52647a" font-family="Arial" font-size="16">Definitions: 3 · Activity uses: 1 · Plots: 2</text><rect x="914" y="318" width="104" height="42" rx="6" fill="#1976d2"/><text x="937" y="345" fill="#fff" font-family="Arial" font-size="15">Select</text><text x="628" y="206" fill="#15263d" font-family="Arial" font-size="23" font-weight="bold">Modulation model · v2</text><text x="628" y="244" fill="#63758a" font-family="Arial" font-size="15">Reusable signal model for the quiz</text><text x="628" y="320" fill="#52647a" font-family="Arial" font-size="16">Output variables: 8</text><text x="628" y="350" fill="#52647a" font-family="Arial" font-size="16">Definitions: 1 · Activity uses: 0 · Plots: 1</text>')
    save("mathplot-editor.svg", "MathPlot Editor — response", '<rect x="28" y="84" width="360" height="548" rx="8" fill="#eaf1fa"/><text x="56" y="124" fill="#15263d" font-family="Arial" font-size="20" font-weight="bold">Series</text><rect x="52" y="148" width="310" height="186" rx="8" fill="#fff" stroke="#cad7e6"/><rect x="52" y="148" width="310" height="44" rx="8" fill="#4d6989"/><text x="72" y="177" fill="#fff" font-family="Arial" font-size="18">signal response</text><text x="72" y="224" fill="#52647a" font-family="Arial" font-size="16">Label       response</text><text x="72" y="267" fill="#52647a" font-family="Arial" font-size="16">X values    Inline series</text><text x="72" y="310" fill="#52647a" font-family="Arial" font-size="16">Color        ● blue</text><rect x="410" y="84" width="752" height="548" rx="8" fill="#fff" stroke="#d6dfeb"/><path d="M470 560 H1100 M500 584 V142" stroke="#8698ac" stroke-width="2"/><path d="M502 480 C590 450 610 260 700 300 S810 500 870 360 S970 178 1094 224" fill="none" stroke="#1976d2" stroke-width="4"/><path d="M502 520 C590 460 620 384 700 390 S810 460 870 420 S970 360 1094 350" fill="none" stroke="#ea6a47" stroke-width="4"/><g stroke="#e4eaf0"><path d="M500 220 H1100 M500 320 H1100 M500 420 H1100 M650 150 V560 M800 150 V560 M950 150 V560"/></g><text x="720" y="122" fill="#334155" font-family="Arial" font-size="20">Interactive preview</text>')
    save("plotly-editor.svg", "Plotly Chart Editor — scatter-3d", '<rect x="28" y="84" width="350" height="548" rx="8" fill="#eaf1fa"/><text x="54" y="124" fill="#15263d" font-family="Arial" font-size="20" font-weight="bold">Structure</text><rect x="48" y="148" width="302" height="45" rx="7" fill="#4d6989"/><text x="68" y="178" fill="#fff" font-family="Arial" font-size="17">Trace 0 · 3D Scatter</text><text x="68" y="235" fill="#52647a" font-family="Arial" font-size="16">X values    scatterx</text><text x="68" y="280" fill="#52647a" font-family="Arial" font-size="16">Y values    scattery</text><text x="68" y="325" fill="#52647a" font-family="Arial" font-size="16">Z values    scatterz</text><rect x="398" y="84" width="764" height="548" rx="8" fill="#fff" stroke="#d6dfeb"/><text x="690" y="126" fill="#334155" font-family="Arial" font-size="22">Scatter Plot 3D</text><path d="M565 490 L790 200 L1000 480 Z M565 490 L790 460 L790 200 M790 460 L1000 480" fill="none" stroke="#c8d2dc"/><path d="M650 420 L740 285 L820 390 L930 260" fill="none" stroke="#1976d2" stroke-width="4"/><g fill="#1976d2"><circle cx="650" cy="420" r="8"/><circle cx="740" cy="285" r="8"/><circle cx="820" cy="390" r="8"/><circle cx="930" cy="260" r="8"/></g>')
    save("question-preview.svg", "Question preview · Link budget", '<rect x="28" y="84" width="1144" height="548" rx="10" fill="#fff" stroke="#d6dfeb"/><text x="62" y="132" fill="#15263d" font-family="Arial" font-size="25" font-weight="bold">Estimate the received power</text><text x="62" y="178" fill="#52647a" font-family="Arial" font-size="18">Transmitter power: 20 dBm · Distance: 0.8 km · Frequency: 2.4 GHz</text><text x="62" y="220" fill="#52647a" font-family="Arial" font-size="18">Calculate the free-space path loss, then enter the received power.</text><rect x="62" y="250" width="560" height="280" rx="8" fill="#fbfdff" stroke="#d6dfeb"/><path d="M112 480 H580 M136 502 V292" stroke="#8698ac" stroke-width="2"/><path d="M138 345 C220 360 258 410 322 425 S450 462 580 478" fill="none" stroke="#1976d2" stroke-width="4"/><text x="168" y="284" fill="#334155" font-family="Arial" font-size="17">Received power vs distance</text><text x="674" y="300" fill="#15263d" font-family="Arial" font-size="18">Your answer</text><rect x="674" y="324" width="400" height="52" rx="6" fill="#fff" stroke="#9fb1c4"/><text x="696" y="357" fill="#9aa9b8" font-family="Arial" font-size="17">Enter a numeric value</text><rect x="674" y="404" width="150" height="46" rx="6" fill="#1976d2"/><text x="710" y="433" fill="#fff" font-family="Arial" font-size="16">Check answer</text>')
    save("request-sequence.svg", "Question attempt · execution sequence", '<rect x="55" y="100" width="205" height="70" rx="8" fill="#e5f1ff" stroke="#1976d2"/><rect x="365" y="100" width="205" height="70" rx="8" fill="#eef7f2" stroke="#27a36a"/><rect x="675" y="100" width="205" height="70" rx="8" fill="#fff4e5" stroke="#dc8b17"/><rect x="985" y="100" width="160" height="70" rx="8" fill="#f4edff" stroke="#7652b5"/><text x="104" y="142" fill="#15263d" font-family="Arial" font-size="18">Moodle</text><text x="413" y="142" fill="#15263d" font-family="Arial" font-size="18">Question type</text><text x="718" y="142" fill="#15263d" font-family="Arial" font-size="18">JPScript</text><text x="1030" y="142" fill="#15263d" font-family="Arial" font-size="18">Student</text><path d="M260 210 H365 M570 286 H675 M880 362 H985 M985 442 H880 M675 520 H570 M365 590 H260" fill="none" stroke="#62758a" stroke-width="3" marker-end="url(#arrow)"/><defs><marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0 0 L0 6 L9 3 z" fill="#62758a"/></marker></defs><text x="274" y="198" fill="#52647a" font-family="Arial" font-size="15">Load question + context</text><text x="590" y="274" fill="#52647a" font-family="Arial" font-size="15">Run with step/time limit</text><text x="895" y="350" fill="#52647a" font-family="Arial" font-size="15">Variables + plots</text><text x="888" y="430" fill="#52647a" font-family="Arial" font-size="15">Render attempt</text><text x="585" y="508" fill="#52647a" font-family="Arial" font-size="15">Submit response</text><text x="270" y="578" fill="#52647a" font-family="Arial" font-size="15">Grade + feedback</text>')

def html_page(lang, key, title, description, body):
    spanish = lang == "es"
    label = dict(en={"home":"Home","teachers":"For teachers","cases":"Use cases","contexts":"Contexts","ide":"IDE","plots":"Plots","language":"Language","telecom":"Telecom","students":"For students","admins":"For administrators"}, es={"home":"Inicio","teachers":"Profesores","cases":"Casos de uso","contexts":"Contextos","ide":"IDE","plots":"Plots","language":"Lenguaje","telecom":"Telecom","students":"Estudiantes","admins":"Administración"})[lang]
    base = "../" if spanish else ""
    switch = ("../" if spanish else "es/") + ("index" if key == "home" else key) + ".html"
    switch_text = "English" if spanish else "Español"
    nav = "".join(f'<a class="{"active" if p == key else ""}" href="{"index" if p == "home" else p}.html">{escape(n)}</a>' for p, n in NAV[lang])
    # Keep the nav compact on small screens; CSS turns it into a horizontal scroller.
    return f'''<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="{escape(description)}"><title>{escape(title)} · Numerical JPScript</title><link rel="icon" href="{base}assets/images/JPScriptLogo_small_notext.png"><link rel="stylesheet" href="{base}assets/css/site.css"></head><body><header class="site-header"><a class="brand" href="index.html"><img src="{base}assets/images/JPScriptLogo_small.png" alt=""><span>Numerical <b>JPScript</b></span></a><nav aria-label="{label}">{nav}</nav><a class="lang" href="{switch}" lang="{'en' if spanish else 'es'}">{switch_text}</a></header><main><div class="page-heading"><p class="eyebrow">Numerical JPScript · Moodle</p><h1>{escape(title)}</h1><p>{escape(description)}</p></div><div class="content">{body}</div></main><footer class="site-footer"><div><a href="index.html" class="footer-brand"><img src="{base}assets/images/JPScriptLogo_small.png" alt="Numerical JPScript"></a><p>{'Open source question type for Moodle' if not spanish else 'Tipo de pregunta de código abierto para Moodle'}</p></div><div class="institution-logos"><a href="https://www.uva.es"><img src="{base}assets/images/logo-cuatricromia-negativo.png" alt="Universidad de Valladolid"></a><a href="https://eduvalab.uva.es"><img src="{base}assets/images/eduvalab-logo.png" alt="EduvaLab"></a></div><p class="copyright">Numerical JPScript · <a href="https://github.com/juacas/moodle-qtype_numericaljps">GitHub</a> · <a href="{switch}">{switch_text}</a></p></footer>{f'<script src="{base}assets/vendor/require.min.js"></script><script src="{base}assets/js/plot-demos.js"></script>' if key == 'plots' else ''}</body></html>'''

def main():
    screenshot_assets()
    for lang, pages in PAGES.items():
        dest = ROOT / ("es" if lang == "es" else "")
        dest.mkdir(parents=True, exist_ok=True)
        for key, (title, description, body) in pages.items():
            (dest / (key + ".html")).write_text(html_page(lang, key, title, description, body), encoding="utf-8")
        (dest / "index.html").write_text((dest / "home.html").read_text(encoding="utf-8"), encoding="utf-8")

if __name__ == "__main__":
    main()
