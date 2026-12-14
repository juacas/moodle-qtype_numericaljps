#!/usr/bin/env python3
"""Build the static, bilingual Numerical JPScript project site."""
import json
import hashlib
import re
import shutil
from html import escape
from pathlib import Path
from examples import EXAMPLES, examples_page, build_enhanced_examples, numericaljps_demo_plots

ROOT = Path(__file__).resolve().parent
PACKAGE_ROOT = ROOT.parent / "JPScript" / "FunctionPackages"
PACKAGES = json.loads((PACKAGE_ROOT / "manifest.json").read_text(encoding="utf-8"))

# Change to "waves" and rebuild to restore the previous Vanta Waves background.
BACKGROUND = "math"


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
        ("home", "Presentation"), ("teachers", "For teachers"), ("majpscript", "MAJPScript"),
        ("ai-authoring", "AI-assisted authoring"),
        ("cases", "Use cases"),
        ("contexts", "Context manager"), ("ide", "JPScript IDE"), ("plots", "Plot system"),
        ("language", "Language reference"), ("examples", "Examples"),
        ("students", "For students"), ("admins", "For administrators"),
    ],
    "es": [
        ("home", "Presentación"), ("teachers", "Para profesores"), ("majpscript", "MAJPScript"),
        ("ai-authoring", "Autoría con IA"),
        ("cases", "Casos de uso"),
        ("contexts", "Gestor de contextos"), ("ide", "IDE de JPScript"), ("plots", "Sistema de plots"),
        ("language", "Referencia del lenguaje"), ("examples", "Ejemplos"),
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
            '<code>start_attempt()</code> del tipo de pregunta ejecuta JPScript en PHP mediante el servicio compartido de numericaljps. El '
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
            '<p>When Quiz prepares a new attempt, it starts each question and the selected question type’s '
            '<code>start_attempt()</code> runs JPScript in PHP through the shared numericaljps context service. The result is saved in the '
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
"home": ("JPScript — Javascript for Problem Scripting.", "Numerical JPScript and MAJPScript: two Moodle question types sharing executable contexts and interactive plots using a JavaScript-like scripting language interpreted securely in PHP for generating parametric Moodle questions.", """
<section class="hero"><div><p class="eyebrow">Two Moodle question types · One JPScript context</p><h1>Questions that calculate, adapt and explain.</h1><p class="lead">Numerical JPScript handles numerical answers. MAJPScript combines several Cloze answers in one question. Both use reusable JPScript contexts and interactive plots.</p><div class="actions"><a class="button primary" href="teachers.html">Explore the teacher guide</a><a class="button" href="majpscript.html">Explore MAJPScript</a><a class="button" href="plots.html">Try live plot demos</a></div><p class="muted">Built for engineering and science teaching with a shared authoring workflow.</p></div><img class="hero-logo" src="assets/images/JPScriptLogo.png" alt="JPScript logo"></section>
<section class="feature-grid"><article><span class="icon">ƒ</span><h2>Executable context</h2><p>Write JPScript once, calculate randomized values, derive results and expose selected variables to the question.</p></article><article><span class="icon">▦</span><h2>Reusable questions</h2><p>Share a UUID context across question definitions and coordinate a quiz around common data.</p></article><article><span class="icon">⌁</span><h2>Visual explanations</h2><p>Use MathPlot, Plotly and external interactive resources beside the question and answer flow.</p></article></section>
<section class="split"><div><p class="eyebrow">A complete authoring loop</p><h2>From script to student feedback</h2><p>Authors edit a context in the JPScript IDE, choose output values, attach CSV or JSON data, and create plots. They can then ask for one numerical answer in Numerical JPScript or several embedded answers in MAJPScript.</p><a class="text-link" href="ide.html">See how the IDE works →</a></div><figure><img src="assets/images/screenshots/jpscript-ide.png" alt="Actual JPScript IDE with source code, output variables and a plot"><figcaption>Real Moodle interface · labels reflect the installed version</figcaption></figure></section>
<section class="callout"><div><h2>Start with a working example</h2><p>Open the live plot demos, then use the language and authoring guides to adapt them to your course.</p></div><a class="button primary" href="plots.html">Open plot demos</a></section>
"""),
"teachers": ("For teachers", "Authoring workflow, question integration and classroom patterns.", """
<p class="lead">Numerical JPScript and MAJPScript share one reusable calculation context and offer two Moodle response formats.</p><h2>Typical workflow</h2><ol class="steps"><li><b>Create a context.</b> Open the context manager and start a JPScript context.</li><li><b>Write the model.</b> Define constants, randomized values, calculations and output variables in the IDE.</li><li><b>Add a question.</b> Reference the context from a Numerical JPScript question or from a MAJPScript Cloze question.</li><li><b>Preview variants.</b> Run the question repeatedly and inspect values, plots and grading behavior.</li><li><b>Reuse deliberately.</b> Reuse one context UUID across related questions when they should share the same model.</li></ol><h2>With MAJPScript</h2><p>MAJPScript extends Moodle’s Cloze editing flow with JPScript variables and plots. Cloze text can refer to context values, and numeric, short-answer and multiple-choice subquestions can be coordinated around the same generated scenario. Read the <a href="majpscript.html">MAJPScript guide</a> for the editor, syntax and supported question types.</p><div class="note"><b>Authoring tip</b><p>Put shared data and calculations in the context. Keep question wording, answer fields and per-question feedback in the question definition.</p></div><p>The captured example combines a JPScript constellation and signal plot with numerical Cloze answers. In the Cloze editor, <code>[Rb]</code> references an output variable and <code>5%</code> sets percentage tolerance.</p><figure><img src="assets/images/screenshots/majpscript-cloze.png" alt="Actual numerical Cloze editor selecting the Rb output variable and a five percent tolerance"><figcaption>Real MAJPScript Cloze editor · output variable and tolerance</figcaption></figure><figure><img src="assets/images/screenshots/majpscript-preview-plots.png" alt="Actual MAJPScript question preview with generated plots"><figcaption>Real Moodle interface · labels reflect the installed version</figcaption></figure><p><a class="text-link" href="cases.html">Browse classroom use cases →</a></p>
<p><a class="text-link" href="ai-authoring.html">Create questions with AI assistance, even if you do not program →</a></p>
"""),
"ai-authoring": ("AI-assisted authoring", "Turn a teaching idea into a JPScript context and coordinated Moodle questions with help from an AI assistant.", """
<p class="lead">Start with the problem you want students to solve. An AI assistant can draft the JPScript calculations, question text and plots while you decide what to teach and check the result in Moodle. You can begin without knowing the language or writing code from scratch.</p>
<section class="feature-grid"><article><span class="icon">1</span><h2>Describe the learning goal</h2><p>Say what students should calculate or explain, the realistic value ranges and the answer formats you need.</p></article><article><span class="icon">2</span><h2>Review a working draft</h2><p>Ask for a reusable context, the questions that use it, and an explanation of every generated value and plot.</p></article><article><span class="icon">3</span><h2>Try it as a student</h2><p>Import or paste the draft in Moodle, preview several variants and check answers, units, feedback and plots.</p></article></section>
<h2>Get started</h2><ol class="steps"><li><b>Download the authoring pack.</b> Give its Markdown files to an AI assistant that can read attachments or a repository checkout. The pack contains instructions, language and function references, and complete examples.</li><li><b>Describe your exercise in ordinary language.</b> Name the subject, learning goal, parameter ranges, units and number of questions. Ask the assistant to clarify missing details before generating anything.</li><li><b>Request separate deliverables.</b> Ask for a JPScript context, optional plot definitions and each Moodle question text. If several questions share one scenario, ask them all to use the same context; Moodle assigns its UUID when you create it.</li><li><b>Create the context and questions.</b> Use the <a href="contexts.html">context manager</a> and <a href="ide.html">JPScript IDE</a>, then choose that context in each <a href="majpscript.html">MAJPScript question</a> or Numerical JPScript question. The assistant prepares text and code; you review and enter them in Moodle.</li><li><b>Preview before use.</b> Generate several variants and inspect the output variables, plots, answer values, tolerances and feedback. Correct the draft with the assistant if a check fails.</li></ol>
<h2>A first request you can copy</h2><p>Replace the topic and goal with your own. Attach the reference pack so the assistant uses the actual JPScript syntax and available functions.</p><pre><code>Help me create a three-question MAJPScript quiz about a series RLC circuit.
I want students to identify the circuit regime, calculate current and explain power.
I have no programming experience. Use the attached Numerical JPScript authoring pack.
First ask me which value ranges, units and answer tolerances I want.
Then give me the shared JPScript context, any plot definition and each question text
as separate blocks. Explain where each block goes in Moodle. Use one context for
all three questions and include a checklist for testing several quiz variants.</code></pre>
<p>For a simpler start, ask for a single Numerical JPScript question with one numerical answer. You can add coordinated MAJPScript questions after its context works.</p>
<h2>Download and consult the resources</h2><div class="actions"><a class="button primary" href="skills/numericaljps-author-reference-pack.zip" download>Download the complete Markdown pack</a><a class="button" href="assets/backup-telematics.mbz" download>Download a coordinated quiz example (MBZ)</a></div><ul><li><a href="skills/numericaljps-author/SKILL.md">Authoring skill (SKILL.md)</a>: workflow and instructions for the AI assistant.</li><li><a href="skills/numericaljps-author/README.md">Reference pack index</a>: what each file contains and where it comes from.</li><li><a href="skills/numericaljps-author/reference/language.es.md">JPScript language guide (Spanish)</a> and <a href="skills/numericaljps-author/reference/functions.en.md">function catalogue (English)</a> or <a href="skills/numericaljps-author/reference/functions.es.md">function catalogue (Spanish)</a>.</li><li><a href="skills/numericaljps-author/examples/coordinated-rlc-quiz.md">Complete coordinated RLC quiz</a> and <a href="skills/numericaljps-author/examples/csv-signal.md">CSV signal analysis</a>: scripts, plots, attachments where needed, and question text.</li></ul><p>The MBZ is a Moodle activity backup for hands-on exploration. Restore it in a test course with Numerical JPScript and MAJPScript installed, then inspect its questions before using them with students. The <a href="examples.html">examples gallery</a> offers more complete tutorials and live plots.</p>
<div class="note"><b>You remain in control</b><p>Use the assistant's draft as a starting point. Moodle preview is where you verify that the script runs, the questions grade correctly and the plots match the intended lesson.</p></div>
"""),
"majpscript": ("MAJPScript · Cloze questions", "Create multianswer questions with JPScript variables, plots and Moodle Cloze fields.", """
<p class="lead"><strong>MAJPScript</strong> combines Moodle's embedded-answer (Cloze) question with the same JPScript context manager used by Numerical JPScript. One context produces the values and plots for an attempt; the question text can contain several graded fields.</p>
<div class="table-scroll"><table class="reference-table"><thead><tr><th>Choose</th><th>When to use it</th></tr></thead><tbody><tr><td><b>Numerical JPScript</b></td><td>One numerical response with a programmable context and optional plots.</td></tr><tr><td><b>MAJPScript</b></td><td>Several embedded responses in one statement: numerical, short answer, choice or multiple response, all using a shared scenario.</td></tr></tbody></table></div>
<h2>Authoring workflow</h2><ol class="steps"><li><b>Create or select a context.</b> In the question form, use <b>Choose script</b> to open the shared context manager. Its card shows the name, UUID, description, output variables, plots and usages. Edit the script or plots from that card if necessary.</li><li><b>Write the statement in Question text.</b> Enter prose, output-variable placeholders such as <code>[Rb]</code>, plot markers such as <code>[plot-signal]</code>, and Cloze answer fields.</li><li><b>Insert or edit a Cloze field.</b> If Tiny Cloze is installed and enabled, use its toolbar control to select a field type, answers, grades, feedback and tolerance. The adapted numerical editor accepts context placeholders in answers and tolerances.</li><li><b>Check the parsed fields.</b> Use <b>Decode and verify the question text</b> to inspect the embedded subquestions that Moodle extracted. Correct invalid markers or answers before saving.</li><li><b>Save and preview.</b> Start a fresh preview to check variable substitution, every answer field, plot rendering and feedback. A new preview can generate a different scenario.</li></ol>
<h2>The question editor</h2><div class="table-scroll"><table class="reference-table"><thead><tr><th>Area</th><th>What it does</th></tr></thead><tbody><tr><td>Question name</td><td>Identifies the question in the bank; it is separate from the context name.</td></tr><tr><td>JPScript context card</td><td>Selects the UUID shared with other questions. The manager, edit action, output variables, plots and usage details come from Numerical JPScript.</td></tr><tr><td>Question text in TinyMCE</td><td>Combines explanatory text, <code>[variable]</code> values, <code>[plot-id]</code> plots and embedded Cloze fields.</td></tr><tr><td>Tiny Cloze dialog</td><td>Edits an embedded field. The adapted numerical fields accept <code>[result]</code>, <code>[param.m]</code> and a placeholder or percentage tolerance.</td></tr><tr><td>Decode and verify</td><td>Parses the question text and displays the extracted subquestions for review before saving.</td></tr></tbody></table></div>
<figure><img src="assets/images/screenshots/context-manager.png" alt="Shared JPScript context manager with searchable context cards"><figcaption>Shared interface · choose the context used by the Cloze question</figcaption></figure>
<figure><img src="assets/images/screenshots/majpscript-cloze.png" alt="Real MAJPScript TinyMCE Cloze dialog with a JPScript output variable and percentage tolerance"><figcaption>Real Moodle editor · numerical answer uses a context variable</figcaption></figure>
<h2>Variables and answers</h2><p>Only values exposed by the selected JPScript context are available as output variables. Place <code>[name]</code> in the statement or feedback; use dot paths for object attributes or array indices, such as <code>[param.m]</code> or <code>[param.tolerances.0]</code>. A numerical field may use a placeholder as its expected answer and a percentage tolerance.</p>
<pre><code>A resistor of [R] Ω is supplied with [V] V.
Calculate the current in amperes:
{1:NUMERICAL:=[I]:5%#Use Ohm's law.}

Select the circuit model:
{1:MULTICHOICE:=series~parallel}</code></pre>
<p>The example assumes <code>R</code>, <code>V</code> and <code>I</code> are output variables of the chosen context. Standard Cloze weights, answer fractions, feedback and escaping still apply. Numerical answers and tolerances accept a single variable path; an arithmetic expression such as <code>[V]/[R]</code> should be calculated in JPScript and exposed as one output variable.</p>
<h3>Embedded answer types</h3><p>Use numerical fields (<code>NUMERICAL</code> or <code>NM</code>), short answer, single-choice dropdown or radio buttons, and multiple-response checkboxes. Moodle's Cloze suffixes control presentation and shuffling. The context supplies values; Moodle grades the embedded fields.</p>
<h2>Plots inside the statement</h2><p>Create MathPlot, Plotly or external-URL plots in the shared context's IDE, then insert <code>[plot-identifier]</code> in the question text. With a selected context, TinyMCE shows an inline preview of an available plot. Select it to resize or align it with the surrounding text; double-click it to edit its alternative description and dimensions. The saved question keeps a compact marker and properties, while the plot is rendered from the attempt's context data.</p><figure><img src="assets/images/screenshots/majpscript-preview-plots.png" alt="Real MAJPScript preview showing a constellation and a signal plot"><figcaption>Real question preview · two context plots in one Cloze question</figcaption></figure>
<h2>What students and reviewers see</h2><p>At the start of an attempt, the context runs and its output values and plot data are saved with the attempt. The question presents the substituted statement and each Cloze response field. Review reuses the saved attempt values, so grading and displayed values refer to the same generated scenario.</p><figure><img src="assets/images/screenshots/majpscript-preview-answers.png" alt="Real MAJPScript preview with numerical answer fields"><figcaption>Real question preview · generated statement and embedded answers</figcaption></figure>
<div class="note"><b>Installation</b><p>Install Numerical JPScript for the shared context service and MAJPScript for the Cloze question type. The Tiny Cloze toolbar integration is optional: if Tiny Cloze is unavailable, author the Cloze syntax in Question text and use Decode and verify.</p></div>
<p><a class="text-link" href="contexts.html">Manage contexts →</a> · <a class="text-link" href="plots.html">Explore plots →</a></p>
"""),
"cases": ("Use cases", "Patterns for randomized, coordinated and visual engineering questions.", """
<div class="case-grid"><article><span class="tag">Randomization</span><h2>Generate a repeatable problem variant</h2><p>Random values are pseudo-random: running the script again can produce a different sequence. Moodle may rerun a question context as a learner edits and submits answers. If the expected answer is recalculated from a new random value at each step, the target can move while the learner is working.</p><p>Seed the generator once at the start of each run with <code>userid</code> and <code>attemptid</code>. Those identifiers stay the same when Moodle reruns the same attempt, so the same sequence is produced for that learner and attempt. A new attempt has a different <code>attemptid</code> and gets a different variant. Do not use <code>attemptstepid</code> in the seed: it changes on each response step and would make the values change during the attempt. Keep the order of random calls the same whenever you want to reproduce the same variant.</p><pre><code>seedRandom(userid + attemptid);
resistance = random(80, 120);
tolerance = random(-5, 5);
voltage = 12;
current = voltage / resistance;
outputvars = [resistance, tolerance, voltage, current];</code></pre><p>Both calls to <code>random</code> now return the same values when this attempt is run again. See the <a href="language.html">language reference</a> for the random functions and their signatures.</p></article><article><span class="tag">Shared context</span><h2>Use one context in several questions</h2><p>Reference the same context UUID from multiple question definitions. A change to the context is shared, while each question can ask a different step in the same model.</p><figure><img src="assets/images/screenshots/context-manager.png" alt="Context manager card list"><figcaption>Real Moodle interface · labels reflect the installed version</figcaption></figure></article><article><span class="tag">Cloze</span><h2>Combine JPScript with MAJPScript</h2><p>Place generated variables and plots in a Cloze question, then mix numeric response fields with multiple choice or short answers. Variable placeholders can also appear in answer definitions where supported. Follow the <a href="majpscript.html">MAJPScript guide</a> to build the question.</p><figure><img src="assets/images/screenshots/majpscript-cloze.png" alt="Actual MAJPScript Cloze editor with an output variable in a numerical answer"><figcaption>Real MAJPScript Cloze editor · variable placeholder</figcaption></figure></article><article><span class="tag">Coordinated quiz</span><h2>Build a sequence of related questions</h2><p>Use a shared scenario such as a communication link budget. Ask separate questions about received power, noise margin and system performance while keeping the underlying scenario consistent.</p></article></div>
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
<!-- REAL_MATHPLOT_EXAMPLES -->
<h2>Plotly Chart Editor</h2>
<p>Choose <b>Edit</b> on a Plotly visualization to open the Chart Editor. The left side organizes the figure into <b>Structure</b>, <b>Style</b> and <b>Annotate</b> sections. Structure manages traces, subplots and transforms; a trace’s type and X, Y or Z values can be selected there. The selectors list compatible output-variable series. Inline arrays already in the figure remain available as inline series and are not edited through the variable selector. Style controls the figure and axes, while Annotate adds labels and related visual details. The right side displays the interactive chart preview. Use <b>Apply</b> to update the plot or <b>Cancel</b> to leave the definition unchanged.</p>
<p>Chart Editor works on the Plotly figure’s data, layout and annotations. The IDE preserves the plot identifier and other context data when applying an edit. Run JPScript again if a plot’s source or output data has changed since it was rendered.</p>
<figure><img src="assets/images/screenshots/plotly-editor.png" alt="Actual Plotly Chart Editor with a 3D scatter preview"><figcaption>Real Moodle interface · labels reflect the installed version</figcaption></figure>
<h2>External URL editor</h2>
<p>An external plot displays an interactive resource in an iframe. In its editor, enter a URL or select a string variable from the JPScript outputs. If the URL contains a query string, the editor parses its parameters so they can be adjusted individually. Parameters can come from an object variable or be entered as key/value pairs; individual values can also reference output variables. Set a title and aspect ratio (16:9 by default), then check the preview. A floating control in the rendered plot maximizes or restores its size.</p>
<!-- REAL_EXTERNAL_EXAMPLE -->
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
"examples": ("Examples", "Eight examples with reusable contexts, CSV data, interactive plots and a restorable subnetting quiz.", examples_page(ROOT, "en")),
"students": ("For students", "Read generated values, explore plots and submit an answer in Moodle.", """
<p class="lead">Numerical JPScript and MAJPScript questions are answered through the familiar Moodle question page. The script runs behind the scenes to create the values for your attempt.</p><ol class="steps"><li><b>Read the scenario.</b> Check all values, units and rounding instructions.</li><li><b>Explore the plot.</b> Use zoom and pan controls where available. Reset the view if you lose the original scale.</li><li><b>Calculate your result.</b> Keep track of units and significant figures. Follow the requested answer format.</li><li><b>Enter and submit.</b> Complete the one numerical field or every embedded Cloze field, then submit as instructed by your teacher.</li></ol><figure><img src="assets/images/screenshots/majpscript-preview-answers.png" alt="Actual MAJPScript question showing the signal plot and numeric response fields"><figcaption>Real MAJPScript preview · signal plot and response fields</figcaption></figure><div class="note"><b>Plots are aids</b><p>Read axis labels and units carefully. A plotted curve may use rounded display values while grading uses the full calculated result.</p></div>
"""),
"admins": ("For administrators", "Install and operate the interpreter with controlled resource use.", """
<p class="lead">Numerical JPScript supplies the PHP interpreter and context service. Both Numerical JPScript and MAJPScript questions reference a JPScript context containing source, files and plot definitions; MAJPScript adds Moodle Cloze subquestions.</p><h2>Execution and resource limits</h2><p>Administrators can configure a maximum number of interpreter steps or a maximum runtime. The default step limit is 10,000. Runtime measurement begins at the first execution step. A script that exceeds its configured limit stops with a runtime error so a question cannot consume unbounded server resources.</p><!-- QUIZ_ATTEMPT_WORKFLOWS --><h2>Deployment</h2><p>Install the plugin through the Moodle administration flow, run the database upgrade, and configure execution limits in the question type settings. Install MAJPScript as well to author Cloze questions with the shared contexts; check its installation and version requirements. The project website is published separately with GitHub Pages; the website directory is excluded from the Moodle plugin archive.</p>
"""),
},
"es": {
"home": ("JPScript — Javascript for Problem Scripting.", "Numerical JPScript y MAJPScript: dos tipos de pregunta de Moodle que comparten contextos ejecutables y gráficos interactivos mediante un lenguaje similar a JavaScript, interpretado de forma segura en PHP para generar preguntas paramétricas de Moodle.", """
<section class="hero"><div><p class="eyebrow">Dos tipos de pregunta Moodle · Un contexto JPScript</p><h1>Preguntas que calculan, se adaptan y explican.</h1><p class="lead">Numerical JPScript gestiona respuestas numéricas. MAJPScript combina varias respuestas Cloze en una pregunta. Ambos usan contextos JPScript reutilizables y gráficos interactivos.</p><div class="actions"><a class="button primary" href="teachers.html">Guía para profesores</a><a class="button" href="majpscript.html">Conocer MAJPScript</a><a class="button" href="plots.html">Probar demos en vivo</a></div><p class="muted">Diseñado para ciencias e ingeniería con un flujo de autoría compartido.</p></div><img class="hero-logo" src="../assets/images/JPScriptLogo.png" alt="Logotipo de JPScript"></section>
<section class="feature-grid"><article><span class="icon">ƒ</span><h2>Contexto ejecutable</h2><p>Escribe JPScript una vez, calcula valores aleatorios, deriva resultados y publica las variables elegidas en la pregunta.</p></article><article><span class="icon">▦</span><h2>Preguntas reutilizables</h2><p>Comparte un contexto UUID entre definiciones de preguntas y coordina un cuestionario con datos comunes.</p></article><article><span class="icon">⌁</span><h2>Explicaciones visuales</h2><p>Usa MathPlot, Plotly y recursos interactivos externos junto a la pregunta y al flujo de respuesta.</p></article></section>
<section class="split"><div><p class="eyebrow">Un flujo completo de autoría</p><h2>Del script a la respuesta del estudiante</h2><p>El autor edita un contexto en el IDE de JPScript, elige variables de salida, adjunta CSV o JSON y crea gráficos. Después puede pedir una respuesta numérica con Numerical JPScript o varias respuestas incrustadas con MAJPScript.</p><a class="text-link" href="ide.html">Cómo funciona el IDE →</a></div><figure><img src="../assets/images/screenshots/jpscript-ide.png" alt="IDE real de JPScript con código, variables y gráficos"><figcaption>Captura real de Moodle · etiquetas de la instalación</figcaption></figure></section><section class="callout"><div><h2>Empieza con un ejemplo funcional</h2><p>Prueba los gráficos interactivos y consulta las guías de lenguaje y autoría para adaptarlos a tu curso.</p></div><a class="button primary" href="plots.html">Ver demos de gráficos</a></section>
"""),
"teachers": ("Para profesores", "Flujo de autoría, integración en preguntas y patrones para el aula.", """
<p class="lead">Numerical JPScript y MAJPScript comparten un contexto de cálculo reutilizable y ofrecen dos formatos de respuesta Moodle.</p><h2>Flujo habitual</h2><ol class="steps"><li><b>Crea un contexto.</b> Abre el gestor de contextos y crea un contexto JPScript.</li><li><b>Escribe el modelo.</b> Define constantes, valores aleatorios, cálculos y variables de salida en el IDE.</li><li><b>Añade una pregunta.</b> Referencia el UUID desde Numerical JPScript o desde una pregunta Cloze de MAJPScript.</li><li><b>Previsualiza variantes.</b> Ejecuta la pregunta varias veces y revisa valores, gráficos y calificación.</li><li><b>Reutiliza con intención.</b> Comparte un UUID entre preguntas relacionadas si deben usar el mismo modelo.</li></ol><h2>Con MAJPScript</h2><p>MAJPScript amplía la edición Cloze de Moodle con variables y gráficos JPScript. El texto Cloze puede referenciar valores del contexto y combinar subpreguntas numéricas, de respuesta corta y de opción múltiple en un mismo escenario. En los tipos compatibles también se pueden usar marcadores de variables en las respuestas. Consulta la <a href="majpscript.html">guía de MAJPScript</a> para el editor, la sintaxis y los tipos de pregunta.</p><div class="note"><b>Consejo de autoría</b><p>Guarda los datos y cálculos compartidos en el contexto. Mantén el enunciado, los campos de respuesta y la retroalimentación específica en la pregunta.</p></div><p>El ejemplo capturado combina gráficos de constelación y señal de JPScript con respuestas Cloze numéricas. En el editor Cloze, <code>[Rb]</code> referencia una variable de salida y <code>5%</code> fija una tolerancia porcentual.</p><figure><img src="../assets/images/screenshots/majpscript-cloze.png" alt="Editor Cloze numérico real con la variable Rb y tolerancia del cinco por ciento"><figcaption>Editor Cloze real de MAJPScript · variable de salida y tolerancia</figcaption></figure><figure><img src="../assets/images/screenshots/majpscript-preview-plots.png" alt="Previsualización real de una pregunta MAJPScript con gráficos"><figcaption>Captura real de Moodle · etiquetas de la instalación</figcaption></figure><p><a class="text-link" href="cases.html">Ver casos de uso →</a></p>
<p><a class="text-link" href="ai-authoring.html">Crea preguntas con ayuda de IA aunque no sepas programar →</a></p>
"""),
"ai-authoring": ("Autoría asistida por IA", "Convierte una idea docente en un contexto JPScript y preguntas coordinadas de Moodle con ayuda de un asistente de IA.", """
<p class="lead">Empieza por el problema que quieres que resuelva el alumnado. Un asistente de IA puede proponer los cálculos JPScript, los enunciados y los gráficos; tú decides qué enseñar y compruebas el resultado en Moodle. Puedes empezar sin conocer el lenguaje ni escribir código desde cero.</p>
<section class="feature-grid"><article><span class="icon">1</span><h2>Describe el objetivo</h2><p>Indica qué deben calcular o explicar los estudiantes, los rangos de valores realistas y los formatos de respuesta.</p></article><article><span class="icon">2</span><h2>Revisa un borrador</h2><p>Pide un contexto reutilizable, las preguntas que lo usan y una explicación de cada valor y gráfico generado.</p></article><article><span class="icon">3</span><h2>Prueba como estudiante</h2><p>Importa o pega el borrador en Moodle, previsualiza varias variantes y comprueba respuestas, unidades, retroalimentación y gráficos.</p></article></section>
<h2>Primeros pasos</h2><ol class="steps"><li><b>Descarga el paquete de autoría.</b> Entrega sus ficheros Markdown a un asistente de IA capaz de leer adjuntos o un repositorio. Contiene instrucciones, referencias del lenguaje y funciones, y ejemplos completos.</li><li><b>Describe el ejercicio con palabras normales.</b> Indica materia, objetivo de aprendizaje, rangos de parámetros, unidades y número de preguntas. Pide al asistente que aclare lo que falte antes de generar la solución.</li><li><b>Solicita piezas separadas.</b> Pide un contexto JPScript, las definiciones de plots si hacen falta y el texto de cada pregunta. Si varias preguntas comparten escenario, deben elegir el mismo contexto; Moodle asigna su UUID al crearlo.</li><li><b>Crea el contexto y las preguntas.</b> Usa el <a href="contexts.html">gestor de contextos</a> y el <a href="ide.html">IDE de JPScript</a>; después elige ese contexto en cada pregunta <a href="majpscript.html">MAJPScript</a> o Numerical JPScript. El asistente prepara el texto y el código; tú los revisas y los introduces en Moodle.</li><li><b>Previsualiza antes de usarlo.</b> Genera varias variantes y revisa variables de salida, gráficos, respuestas, tolerancias y retroalimentación. Corrige el borrador con el asistente si alguna comprobación falla.</li></ol>
<h2>Una primera petición para copiar</h2><p>Cambia el tema y el objetivo por los tuyos. Adjunta el paquete de referencias para que el asistente use la sintaxis y funciones reales de JPScript.</p><pre><code>Ayúdame a crear un cuestionario MAJPScript de tres preguntas sobre un circuito RLC serie.
Quiero que el alumnado identifique el régimen, calcule la corriente y explique la potencia.
No tengo experiencia en programación. Usa el paquete de autoría Numerical JPScript adjunto.
Primero pregúntame qué rangos de valores, unidades y tolerancias deseo.
Después dame el contexto JPScript compartido, los plots necesarios y cada enunciado
en bloques separados. Explica dónde se introduce cada bloque en Moodle. Usa el
mismo contexto para las tres preguntas y añade una lista para probar varias variantes.</code></pre>
<p>Para empezar con algo más sencillo, pide una sola pregunta Numerical JPScript con una respuesta numérica. Cuando funcione su contexto podrás añadir preguntas MAJPScript coordinadas.</p>
<h2>Descarga y consulta los recursos</h2><div class="actions"><a class="button primary" href="../skills/numericaljps-author-reference-pack.zip" download>Descargar paquete Markdown completo</a><a class="button" href="../assets/backup-telematics.mbz" download>Descargar cuestionario coordinado (MBZ)</a></div><ul><li><a href="../skills/numericaljps-author/SKILL.md">Skill de autoría (SKILL.md)</a>: flujo e instrucciones para el asistente de IA.</li><li><a href="../skills/numericaljps-author/README.md">Índice del paquete de referencias</a>: contenido y procedencia de cada fichero.</li><li><a href="../skills/numericaljps-author/reference/language.es.md">Guía del lenguaje JPScript</a> y catálogos de funciones en <a href="../skills/numericaljps-author/reference/functions.es.md">español</a> e <a href="../skills/numericaljps-author/reference/functions.en.md">inglés</a>.</li><li><a href="../skills/numericaljps-author/examples/coordinated-rlc-quiz.md">Cuestionario RLC coordinado completo</a> y <a href="../skills/numericaljps-author/examples/csv-signal.md">análisis de señal CSV</a>: código, plots, adjuntos cuando correspondan y enunciados.</li></ul><p>El MBZ es una copia de una actividad Moodle para practicar. Restáurala en un curso de pruebas con Numerical JPScript y MAJPScript instalados y revisa las preguntas antes de usarlas con estudiantes. En la <a href="examples.html">galería de ejemplos</a> hay más tutoriales completos y plots interactivos.</p>
<div class="note"><b>El control es tuyo</b><p>Usa la propuesta del asistente como punto de partida. En la previsualización de Moodle comprobarás que el script se ejecuta, las preguntas se califican correctamente y los gráficos responden al objetivo docente.</p></div>
"""),
"majpscript": ("MAJPScript · preguntas Cloze", "Crea preguntas con varias respuestas, variables JPScript, gráficos y campos Cloze de Moodle.", """
<p class="lead"><strong>MAJPScript</strong> combina las respuestas incrustadas (Cloze) de Moodle con el mismo gestor de contextos JPScript que usa Numerical JPScript. Un contexto genera los valores y gráficos del intento; el enunciado puede contener varios campos calificables.</p>
<div class="table-scroll"><table class="reference-table"><thead><tr><th>Tipo de pregunta</th><th>Cuándo usarlo</th></tr></thead><tbody><tr><td><b>Numerical JPScript</b></td><td>Una respuesta numérica con contexto programable y gráficos opcionales.</td></tr><tr><td><b>MAJPScript</b></td><td>Varias respuestas incrustadas en un mismo enunciado: numéricas, cortas, de elección o de respuesta múltiple, todas con un escenario compartido.</td></tr></tbody></table></div>
<h2>Flujo de autoría</h2><ol class="steps"><li><b>Crea o selecciona un contexto.</b> En el formulario de la pregunta, pulsa <b>Elegir script</b> para abrir el gestor compartido. La tarjeta muestra el nombre, UUID, descripción, variables de salida, gráficos y usos. Desde ella puedes editar el script o los gráficos.</li><li><b>Escribe el enunciado.</b> En <b>Texto de la pregunta</b>, combina explicaciones, marcadores de variables como <code>[Rb]</code>, marcadores de gráficos como <code>[plot-signal]</code> y campos Cloze.</li><li><b>Inserta o modifica un campo Cloze.</b> Si Tiny Cloze está instalado y habilitado, usa su control de la barra para elegir tipo de respuesta, alternativas, calificación, retroalimentación y tolerancia. El editor numérico adaptado admite marcadores del contexto en respuestas y tolerancias.</li><li><b>Comprueba los campos.</b> Pulsa <b>Decodificar y verificar el texto de la pregunta</b> para revisar las subpreguntas extraídas por Moodle. Corrige marcadores o respuestas inválidas antes de guardar.</li><li><b>Guarda y previsualiza.</b> Inicia una previsualización nueva y comprueba la sustitución de variables, todos los campos, los gráficos y la retroalimentación. Una nueva previsualización puede generar otro escenario.</li></ol>
<h2>Interfaz del editor</h2><div class="table-scroll"><table class="reference-table"><thead><tr><th>Zona</th><th>Función</th></tr></thead><tbody><tr><td>Nombre de la pregunta</td><td>Identifica la pregunta en el banco; es independiente del nombre del contexto.</td></tr><tr><td>Tarjeta del contexto JPScript</td><td>Selecciona el UUID compartido con otras preguntas. El gestor, la edición, las variables, los gráficos y los detalles de uso proceden de Numerical JPScript.</td></tr><tr><td>Texto de la pregunta en TinyMCE</td><td>Combina texto explicativo, valores <code>[variable]</code>, gráficos <code>[plot-id]</code> y respuestas Cloze.</td></tr><tr><td>Diálogo Tiny Cloze</td><td>Edita una respuesta incrustada. Los campos numéricos adaptados admiten <code>[resultado]</code>, <code>[param.m]</code> y tolerancias porcentuales o con marcadores.</td></tr><tr><td>Decodificar y verificar</td><td>Analiza el texto y muestra las subpreguntas extraídas antes del guardado.</td></tr></tbody></table></div>
<figure><img src="../assets/images/screenshots/context-manager.png" alt="Gestor de contextos JPScript compartido con tarjetas y búsqueda"><figcaption>Interfaz compartida · elige el contexto de la pregunta Cloze</figcaption></figure>
<figure><img src="../assets/images/screenshots/majpscript-cloze.png" alt="Diálogo TinyMCE Cloze real de MAJPScript con una variable de salida JPScript y tolerancia porcentual"><figcaption>Editor real de Moodle · respuesta numérica con variable del contexto</figcaption></figure>
<h2>Variables y respuestas</h2><p>Solo están disponibles los valores publicados como variables de salida por el contexto elegido. Escribe <code>[nombre]</code> en el enunciado o la retroalimentación; usa rutas con puntos para atributos de objetos o índices de arrays, por ejemplo <code>[param.m]</code> o <code>[param.tolerances.0]</code>. Una respuesta numérica puede usar un marcador como resultado esperado y una tolerancia porcentual.</p>
<pre><code>Una resistencia de [R] Ω recibe [V] V.
Calcula la corriente en amperios:
{1:NUMERICAL:=[I]:5%#Aplica la ley de Ohm.}

Selecciona el modelo del circuito:
{1:MULTICHOICE:=serie~paralelo}</code></pre>
<p>El ejemplo supone que <code>R</code>, <code>V</code> e <code>I</code> son variables de salida del contexto. Siguen disponibles los pesos, fracciones, comentarios y escapes habituales de Cloze. Las respuestas y tolerancias numéricas admiten una sola ruta de variable; calcula en JPScript una expresión como <code>[V]/[R]</code> y publícala como una variable de salida.</p>
<h3>Tipos de respuesta incrustada</h3><p>Puedes combinar campos numéricos (<code>NUMERICAL</code> o <code>NM</code>), respuesta corta, elección única mediante desplegable o botones y selección múltiple mediante casillas. Los sufijos de Cloze controlan la presentación y la mezcla de opciones. El contexto proporciona los valores; Moodle califica los campos.</p>
<h2>Gráficos dentro del enunciado</h2><p>Crea gráficos MathPlot, Plotly o de URL externa en el IDE del contexto compartido e inserta <code>[plot-identificador]</code> en el texto. Con el contexto seleccionado, TinyMCE muestra una previsualización inline del gráfico disponible. Selecciónalo para cambiar tamaño o alineación respecto al texto; con doble clic puedes editar la descripción alternativa y las dimensiones. La pregunta guarda un marcador compacto y sus propiedades, y renderiza el gráfico con los datos del intento.</p><figure><img src="../assets/images/screenshots/majpscript-preview-plots.png" alt="Previsualización real de MAJPScript con constelación y señal"><figcaption>Previsualización real · dos gráficos del contexto en una pregunta Cloze</figcaption></figure>
<h2>Qué ve el estudiante y qué se conserva</h2><p>Al iniciar un intento se ejecuta el contexto y se guardan sus variables de salida y datos de gráficos. La pregunta presenta el enunciado con los valores sustituidos y cada campo Cloze. La revisión reutiliza los valores guardados, de modo que la calificación y el enunciado corresponden al mismo escenario.</p><figure><img src="../assets/images/screenshots/majpscript-preview-answers.png" alt="Previsualización real de MAJPScript con respuestas numéricas"><figcaption>Previsualización real · enunciado generado y respuestas incrustadas</figcaption></figure>
<div class="note"><b>Instalación</b><p>Instala Numerical JPScript para disponer del servicio de contextos compartidos y MAJPScript para el tipo de pregunta Cloze. La integración con la barra de Tiny Cloze es opcional: si Tiny Cloze no está disponible, escribe la sintaxis Cloze en el texto de la pregunta y usa Decodificar y verificar.</p></div>
<p><a class="text-link" href="contexts.html">Gestionar contextos →</a> · <a class="text-link" href="plots.html">Explorar gráficos →</a></p>
"""),
"cases": ("Casos de uso", "Patrones para preguntas aleatorias, coordinadas y visuales de ingeniería.", """
<div class="case-grid"><article><span class="tag">Aleatorización</span><h2>Genera una variante repetible</h2><p>Los valores aleatorios son pseudoaleatorios: al ejecutar de nuevo el script puede salir otra secuencia. Moodle puede volver a ejecutar el contexto de una pregunta cuando el estudiante modifica y envía respuestas. Si la respuesta esperada se recalcula con un nuevo valor aleatorio en cada paso, el objetivo puede cambiar mientras el estudiante trabaja.</p><p>Inicializa el generador una vez al principio de cada ejecución con <code>userid</code> y <code>attemptid</code>. Esos identificadores se mantienen cuando Moodle vuelve a ejecutar el mismo intento, por lo que se repite la misma secuencia para ese estudiante e intento. Un intento nuevo tiene otro <code>attemptid</code> y obtiene una variante distinta. No uses <code>attemptstepid</code> en la semilla: cambia en cada paso de respuesta y haría que los valores cambiasen durante el intento. Mantén el mismo orden de llamadas aleatorias para reproducir la misma variante.</p><pre><code>seedRandom(userid + attemptid);
resistencia = random(80, 120);
tolerancia = random(-5, 5);
voltaje = 12;
corriente = voltaje / resistencia;
outputvars = [resistencia, tolerancia, voltaje, corriente];</code></pre><p>Las dos llamadas a <code>random</code> devuelven los mismos valores al volver a ejecutar este intento. Consulta la <a href="language.html">referencia del lenguaje</a> para ver las funciones aleatorias y sus firmas.</p></article><article><span class="tag">Contexto compartido</span><h2>Usa un contexto en varias preguntas</h2><p>Referencia el mismo UUID desde distintas definiciones. Los cambios del contexto se comparten y cada pregunta puede evaluar un paso diferente del modelo.</p><figure><img src="../assets/images/screenshots/context-manager.png" alt="Tarjetas reales del gestor de contextos"><figcaption>Captura real de Moodle · etiquetas de la instalación</figcaption></figure></article><article><span class="tag">Cloze</span><h2>Combina JPScript y MAJPScript</h2><p>Incluye variables generadas y gráficos en una pregunta Cloze, y mezcla respuestas numéricas con opción múltiple o respuesta corta. Sigue la <a href="majpscript.html">guía de MAJPScript</a> para crearla.</p><figure><img src="../assets/images/screenshots/majpscript-cloze.png" alt="Editor Cloze real de MAJPScript con una variable de salida en la respuesta numérica"><figcaption>Editor Cloze real de MAJPScript · marcador de variable</figcaption></figure></article><article><span class="tag">Cuestionario coordinado</span><h2>Secuencia de preguntas relacionadas</h2><p>Comparte un escenario como un balance de enlace. Pregunta por potencia recibida, margen de ruido y rendimiento manteniendo coherente el escenario.</p></article></div>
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
<!-- REAL_MATHPLOT_EXAMPLES -->
<h2>Chart Editor de Plotly</h2>
<p>Pulsa <b>Editar</b> en un gráfico Plotly para abrir Chart Editor. En el panel izquierdo, las pestañas <b>Structure</b>, <b>Style</b> y <b>Annotate</b> organizan la figura. Structure permite gestionar trazas, subplots y transforms; en cada traza se selecciona el tipo y los valores X, Y o Z. Los selectores ofrecen las series compatibles de las variables de salida. Las series inline ya presentes en la figura se conservan como inline; no se editan desde el selector de variables. Style configura la apariencia de la figura y sus ejes, y Annotate añade etiquetas y elementos relacionados. El panel derecho muestra la previsualización interactiva. Pulsa <b>Apply</b> para actualizar el plot o <b>Cancel</b> para descartar los cambios.</p>
<p>Chart Editor modifica los datos, la presentación y las anotaciones de la figura Plotly. El IDE conserva el identificador y el resto del contexto al aplicar los cambios. Vuelve a ejecutar JPScript si cambió el código fuente o los datos desde la última ejecución.</p>
<figure><img src="../assets/images/screenshots/plotly-editor.png" alt="Editor Chart de Plotly real con scatter 3D"><figcaption>Captura real de Moodle · etiquetas de la instalación</figcaption></figure>
<h2>Editor de URL externo</h2>
<p>Un plot externo muestra un recurso interactivo en un iframe. El editor permite escribir el URL o seleccionar una variable de texto de las salidas JPScript. Si el URL tiene una query string, el editor separa sus parámetros para editarlos individualmente. Los parámetros pueden proceder de una variable objeto o introducirse como pares clave/valor; cada valor también puede referenciar variables de salida. Configura el título y la proporción (16:9 por defecto) y comprueba la previsualización. El gráfico renderizado incluye un botón flotante para maximizar y restaurar su tamaño.</p>
<!-- REAL_EXTERNAL_EXAMPLE -->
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
"examples": ("Ejemplos", "Ocho ejemplos con contextos reutilizables, datos CSV, gráficos interactivos y un quiz de subnetting restaurable.", examples_page(ROOT, "es")),
"students": ("Para estudiantes", "Consulta valores, explora gráficos y responde en Moodle.", """
<p class="lead">Las preguntas Numerical JPScript y MAJPScript se responden en la página habitual de Moodle. El script se ejecuta en segundo plano para generar los valores de tu intento.</p><ol class="steps"><li><b>Lee el escenario.</b> Comprueba los valores, unidades e instrucciones de redondeo.</li><li><b>Explora el gráfico.</b> Usa zoom y desplazamiento si están disponibles. Restablece la vista si pierdes la escala.</li><li><b>Calcula el resultado.</b> Controla las unidades y cifras significativas. Sigue el formato pedido.</li><li><b>Introduce y envía.</b> Completa el campo numérico o todos los campos Cloze incrustados y entrega el intento según las instrucciones docentes.</li></ol><figure><img src="../assets/images/screenshots/majpscript-preview-answers.png" alt="Pregunta MAJPScript real con gráfico de señal y campos numéricos"><figcaption>Previsualización real de MAJPScript · señal y respuestas</figcaption></figure><div class="note"><b>Los plots son una ayuda</b><p>Lee con atención los nombres de ejes y unidades. El gráfico puede mostrar valores redondeados y la calificación usar el resultado completo.</p></div>
"""),
"admins": ("Para administradores", "Instalación e intérprete con control de recursos.", """
<p class="lead">Numerical JPScript proporciona el intérprete PHP y el servicio de contextos. Las preguntas Numerical JPScript y MAJPScript referencian un contexto con código, ficheros y gráficos; MAJPScript añade subpreguntas Cloze de Moodle.</p><h2>Límites de ejecución</h2><p>El administrador puede configurar un máximo de pasos de interpretación o un tiempo máximo. El límite predeterminado es de 10 000 pasos. La medición del tiempo empieza en el primer paso. Si el script excede el límite configurado, se detiene con un error de ejecución para evitar consumo ilimitado de recursos del servidor.</p><!-- QUIZ_ATTEMPT_WORKFLOWS --><h2>Despliegue</h2><p>Instala el plugin desde la administración de Moodle y ejecuta la actualización de la base de datos. Configura los límites en los ajustes del tipo de pregunta. Instala también MAJPScript para crear preguntas Cloze con los contextos compartidos y comprueba sus requisitos de instalación y versión. La web del proyecto se publica por separado con GitHub Pages y se excluye del archivo del plugin Moodle.</p>
"""),
}}

def real_plot_guide(lang):
    """Use the same four exercise 7 definitions in the plot editor guide."""
    spanish = lang == 'es'
    records = numericaljps_demo_plots(ROOT)
    captions = {
        'grafff': ('Serie escalonada vinculada a x_data e y_data.', 'Step series bound to x_data and y_data.'),
        'Funciones': ('Dos funciones muestreadas.', 'Two sampled functions.'),
        'Areas': ('Puntos etiquetados, segmentos y áreas.', 'Labeled points, segments and areas.'),
    }
    cards = []
    for name in ('grafff', 'Funciones', 'Areas'):
        caption = captions[name][0 if spanish else 1]
        cards.append(f'<article class="example-plot-card"><h3>{escape(name)}</h3>'
                     f'<div id="guide-plot-{name}" class="plot-host example-chart" '
                     f'data-real-plot="{name}" aria-label="{escape(name)}"></div>'
                     f'<p class="muted">{caption}</p></article>')
    math = ('<h3>' + ('Tres ejemplos de esta pregunta' if spanish else 'Three examples from this question') +
            '</h3><div class="example-plot-gallery">' + ''.join(cards) + '</div>' +
            '<p><a href="examples.html#example-07_numericaljps_demo">' +
            ('Ver el JPScript y las definiciones →' if spanish else 'See the JPScript and definitions →') +
            '</a></p>')
    external = ('<div class="guide-external-demo"><h3>iFrameSimuladores</h3>'
                '<div id="guide-plot-iFrameSimuladores" class="plot-host" '
                'data-real-plot="iFrameSimuladores" aria-label="iFrameSimuladores"></div>'
                '<p class="muted">' +
                ('El ejemplo real abre VectBuilder con los parámetros guardados en el contexto.' if spanish else
                 'The real example opens VectBuilder with the parameters saved in the context.') +
                '</p></div>')
    payload = json.dumps(records, ensure_ascii=False).replace('<', '\\u003c')
    return math, external, '<script type="application/json" id="real-plot-guide-data">' + payload + '</script>'


TEACHER_PAGES = ("majpscript", "ai-authoring", "cases", "contexts", "ide", "plots", "language")


def site_navigation(lang, key):
    """Show teacher guides on a second row while the teacher section is selected."""
    labels = dict(NAV[lang])
    primary = []
    for page in ("home", "teachers", "students", "admins"):
        current = ' aria-current="page"' if key == page else ""
        active = key == page or (page == "teachers" and (key in TEACHER_PAGES or key == "examples"))
        primary.append(
            f'<a class="{"active" if active else ""}" '
            f'href="{"index" if page == "home" else page}.html"{current}>'
            f'{escape(labels[page])}</a>'
        )
    secondary = []
    if key == "teachers" or key in TEACHER_PAGES or key == "examples":
        for child in TEACHER_PAGES:
            current = ' aria-current="page"' if key == child else ""
            secondary.append(
                f'<a class="{"active" if key == child else ""}" href="{child}.html"{current}>'
                f'{escape(labels[child])}</a>'
            )
        spanish = lang == "es"
        example_children = []
        for item in EXAMPLES:
            label = item["es" if spanish else "en"][0]
            example_children.append(
                f'<a href="examples.html#example-{escape(item["folder"])}">{escape(label)}</a>'
            )
        all_examples = "Todos los ejemplos" if spanish else "All examples"
        menu_label = "Ejemplos" if spanish else "Examples"
        open_attr = " open" if key == "examples" else ""
        secondary.append(
            f'<details class="nav-dropdown"{open_attr}><summary>{menu_label}</summary>'
            f'<div class="nav-dropdown-menu"><a href="examples.html">{all_examples}</a>'
            f'{"".join(example_children)}</div></details>'
        )
    return "".join(primary), "".join(secondary)


def site_background(base):
    """Return the selected decorative layer and its scripts."""
    if BACKGROUND == "waves":
        backdrop = '<div id="vanta-waves" class="vanta-waves" aria-hidden="true"></div>'
        scripts = (
            f'<script src="{base}assets/vendor/three-r134.min.js"></script>'
            f'<script src="{base}assets/vendor/vanta-waves-0.5.24.min.js"></script>'
            f'<script src="{base}assets/js/waves-background.js"></script>'
        )
        return backdrop, scripts
    if BACKGROUND == "math":
        return (
            '<canvas id="math-background" aria-hidden="true"></canvas>',
            f'<script src="{base}assets/js/math-background.js"></script>',
        )
    raise ValueError(f"Unknown website background: {BACKGROUND}")


def html_page(lang, key, title, description, body):
    spanish = lang == "es"
    platform_label = "para Moodle" if spanish else "for Moodle"
    site_name = "JPScript " + platform_label
    document_title = title if key == "home" else title + " · " + site_name
    navlabel = "Navegación principal" if spanish else "Main navigation"
    base = "../" if spanish else ""
    screenshottitle = "Abrir captura a tamaño completo" if spanish else "Open full-size screenshot"
    body = body.replace("<!-- QUIZ_ATTEMPT_WORKFLOWS -->", quiz_attempt_workflows(lang)) if key == "admins" else body
    if key == 'plots':
        math, external, payload = real_plot_guide(lang)
        body = body.replace('<!-- REAL_MATHPLOT_EXAMPLES -->', math)
        body = body.replace('<!-- REAL_EXTERNAL_EXAMPLE -->', external) + payload
    body = re.sub(r'<img src="([^"]*assets/images/screenshots/[^"]+)" alt="([^"]+)">',
        lambda match: f'<a href="{match.group(1)}" target="_blank" rel="noopener" title="{screenshottitle}"><img src="{match.group(1)}" alt="{match.group(2)}" loading="lazy"></a>', body)
    switch = ("../" if spanish else "es/") + ("index" if key == "home" else key) + ".html"
    switch_text = "English" if spanish else "Español"
    nav, teachernav = site_navigation(lang, key)
    teacherlabel = "Secciones para profesores" if spanish else "Teacher sections"
    secondarynav = (
        f'<nav class="site-secondary-nav" aria-label="{teacherlabel}">{teachernav}</nav>'
        if teachernav else ""
    )
    headerclass = "site-header has-secondary" if teachernav else "site-header"
    backdrop, background_scripts = site_background(base)
    mermaid_script = ('<script type="module">import mermaid from "https://cdn.jsdelivr.net/npm/mermaid@12.0.0/dist/mermaid.esm.min.mjs"; mermaid.initialize({startOnLoad: true, securityLevel: "strict"});</script>' if key == "admins" else "")
    demo_version = hashlib.sha256(b''.join((ROOT / asset).read_bytes() for asset in (
        'assets/js/example-demos.js', 'assets/js/plot-demos.js',
        'assets/amd/mathPlotWidgetLegacy.min.js', 'assets/amd/iframePlotRenderer.min.js',
        'assets/amd/plotFullscreen.min.js'))).hexdigest()[:12]
    return f'''<!doctype html><html lang="{lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description" content="{escape(description)}"><title>{escape(document_title)}</title><link rel="icon" href="{base}assets/images/JPScriptLogo_small_notext.png"><link rel="stylesheet" href="{base}assets/css/site.css"></head><body><header class="{headerclass}"><a class="brand" href="index.html"><img src="{base}assets/images/JPScriptLogo_small.png" alt=""><span><b>JPScript</b> {platform_label}</span></a><nav class="site-primary-nav" aria-label="{navlabel}">{nav}</nav><a class="lang" href="{switch}" lang="{'en' if spanish else 'es'}">{switch_text}</a>{secondarynav}</header>{backdrop}<main><div class="page-heading"><p class="eyebrow">JPScript · Moodle</p><h1>{escape(title)}</h1><p>{escape(description)}</p></div><div class="content">{body}</div></main><footer class="site-footer"><div><a href="index.html" class="footer-brand"><img src="{base}assets/images/JPScriptLogo_small.png" alt="{site_name}"></a><p>{'Two open source question types for Moodle' if not spanish else 'Dos tipos de pregunta de código abierto para Moodle'}</p></div><div class="institution-logos"><a href="https://www.uva.es"><img src="{base}assets/images/logo-cuatricromia-negativo.png" alt="Universidad de Valladolid"></a><a href="https://eduvalab.uva.es"><img src="{base}assets/images/eduvalab-logo.png" alt="EduvaLab"></a></div><p class="copyright">{site_name} · <a href="https://github.com/juacas/moodle-qtype_numericaljps">Numerical JPScript</a> · <a href="https://github.com/juacas/moodle-qtype_majpscript">MAJPScript</a> · <a href="{switch}">{switch_text}</a></p></footer>{background_scripts}{f'<script src="{base}assets/vendor/require.min.js"></script><script src="{base}assets/js/{"plot-demos" if key == "plots" else "example-demos"}.js?v={demo_version}"></script>' if key in ('plots', 'examples') else ''}{mermaid_script}</body></html>'''

def publish_ai_reference_pack():
    """Copy canonical Markdown sources to the website and package them for download."""
    import zipfile
    source = ROOT.parent / "docs" / "ai"
    destination = ROOT / "skills" / "numericaljps-author"
    if destination.exists():
        shutil.rmtree(destination)
    shutil.copytree(source, destination, ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
    archive = ROOT / "skills" / "numericaljps-author-reference-pack.zip"
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as bundle:
        for item in sorted(destination.rglob("*")):
            if item.is_file() and item.name != "generate_reference.py":
                bundle.write(item, item.relative_to(ROOT / "skills"))


def main():
    # Generate the markdown catalogs before publishing their static copies.
    import runpy
    runpy.run_path(str(ROOT.parent / "docs" / "ai" / "generate_reference.py"), run_name="__main__")
    publish_ai_reference_pack()
    # Keep the website's self-contained MathPlot demo aligned with the plugin renderer.
    for module in ('mathPlotWidgetLegacy', 'iframePlotRenderer', 'plotFullscreen'):
        bundle = ROOT.parent / f'amd/build/jps/{module}.min.js'
        if bundle.is_file():
            shutil.copyfile(bundle, ROOT / f'assets/amd/{module}.min.js')
    build_enhanced_examples(ROOT)
    for lang, pages in PAGES.items():
        dest = ROOT / ("es" if lang == "es" else "")
        dest.mkdir(parents=True, exist_ok=True)
        for key, (title, description, body) in pages.items():
            (dest / (key + ".html")).write_text(html_page(lang, key, title, description, body), encoding="utf-8")
        (dest / "index.html").write_text((dest / "home.html").read_text(encoding="utf-8"), encoding="utf-8")

if __name__ == "__main__":
    main()
