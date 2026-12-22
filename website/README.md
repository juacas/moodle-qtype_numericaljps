# JPScript for Moodle website

**JPScript — JavaScript for Problem Scripting.** A JavaScript-like scripting language interpreted securely in PHP for generating parametric Moodle questions.

This folder documents both Moodle question types: Numerical JPScript and
majpscript. It contains the static English website and its Spanish mirror in
`es/`. The `majpscript.html` pages explain the Cloze authoring workflow and
interface; the context, IDE and plot guides apply to both plugins.
The pages are generated from the bilingual content in `build.py` and published
by `.github/workflows/pages.yml` to GitHub Pages.
The canonical AI authoring skill and its complete Markdown reference pack live in
`../docs/ai/`. The website build copies them to `skills/numericaljps-author/` and
creates a downloadable archive. The dedicated `ai-authoring.html` page under
For teachers introduces the workflow for non-programmers and links directly to
the skill, references, complete examples and downloads; `es/ai-authoring.html`
is its Spanish mirror.
The language reference function tables come from the English and Spanish help
catalogs beside each class in `JPScript/FunctionPackages/`.

To rebuild locally from the plugin root:

```sh
python3 website/build.py
python3 -m http.server --directory website 8000
```

The live MathPlot and Plotly demos load local copies of the plugin's D3, Math.js,
Plotly.js and MathPlotWidget bundles from `assets/vendor/` and `assets/amd/`.
Their third-party license references are in `assets/vendor/NOTICE.txt`.

The **Examples** page uses `assets/ejemplos_majpscript.zip` for exercises 1–6
and `assets/examples/numericaljps_14857.json` plus its question source for
example 7. Example 8 is a coordinated IPv4 subnetting seminar: one shared
context feeds four MAJPScript questions. The build creates
`assets/ejemplos_majpscript_con_plots.zip` with
importable contexts and question text. Exercise 1 is a seeded series RLC circuit
with three analytical MathPlot functions bound to attempt scalars; exercises
2–6 use fixed CSV data. Exercise 7 demonstrates a numericaljps question with
four live plots (grafff, Funciones, Areas and iFrameSimuladores), a fifth 3D
Plotly definition in its importable context, and a numerical answer. Example 8
includes the shared JPScript source, four Cloze question texts and an importable
context. The same example also reads `assets/backup-telematics.mbz`, which contains
the quiz and its shared context. The build reconstructs the original Cloze fields
from the backed-up subquestions and displays the shared script. The MBZ is offered
separately for Moodle restore. The Examples navigation menu links to each example. The tutorial shows
each script, plot definition, attachment when present, and question.

Each example has a downloadable Moodle activity backup (`.mbz`): examples 1–7
are in `assets/backups/`, and example 8 uses `assets/backup-telematics.mbz`.
Restore the activity into a course with numericaljps and majpscript installed.
The backups were created using Moodle 5.3 without user data; restore compatibility
depends on the destination Moodle version. The numericaljps example limits its
console pattern to 20 columns so its script runs within the default step limit.

The screenshots in `assets/images/screenshots/` were captured from the local
Moodle installation using the actual context manager, JPScript IDE, MathPlot
and Plotly editors, and a majpscript Cloze editor and question preview. Both language
versions link to the full-size images. The Moodle interface was set to English
for capture; some example context names, plot labels and question text are in
Spanish because they come from existing demonstration content. The administrator
sequence diagrams are rendered from Mermaid sources in `diagrams/`.

To refresh a screenshot, capture the corresponding interface without changing
or saving the example question, replace its PNG in that directory, and rebuild
the pages. Review each capture before publishing so session details and private
student data do not appear in the public website.
