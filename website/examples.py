"""Tutorial pages and importable contexts derived from the majpscript example ZIP."""
import csv
import io
import json
import re
import zipfile
from html import escape

PREFIX = "ejemplos_majpscript/"
SOURCE = "assets/ejemplos_majpscript.zip"
ENHANCED = "assets/ejemplos_majpscript_con_plots.zip"

EXAMPLES = [
    {"folder": "06_circuitos", "plot": "respuesta-rlc", "csv": [],
     "en": ("Series RLC circuit", "Circuits", "A reproducible random generator sets R, L, C, frequency and RMS voltage for each attempt. MathPlot evaluates the analytical RMS, active and signed reactive current curves for that same circuit, with no inline sample series."),
     "es": ("Circuito RLC serie", "Circuitos", "Un generador aleatorio reproducible fija R, L, C, frecuencia y tensión eficaz para cada intento. MathPlot evalúa las curvas analíticas de corriente eficaz, activa y reactiva con signo de ese mismo circuito, sin series de muestras inline.")},
    {"folder": "01_morfologia", "plot": "morfologia", "csv": ["frases.csv", "analisis.csv"],
     "en": ("Morphology", "Language", "The script selects one sentence, finds its target word in the analysis table, counts nouns and calculates their percentage. The Cloze question asks for the lemma, category, count and percentage. The fixed plot summarizes word categories across the entire analysis CSV."),
     "es": ("Análisis morfológico", "Lengua", "El script elige una oración, busca su palabra objetivo en la tabla de análisis, cuenta los sustantivos y calcula su porcentaje. El enunciado Cloze pregunta por lema, categoría, recuento y porcentaje. El plot fijo resume las categorías de todo el CSV de análisis.")},
    {"folder": "02_concordancia", "plot": "concordancia", "csv": ["concordancia.csv"],
     "en": ("Agreement", "Language", "The script selects a singular sentence, builds its plural version, compares words at the same positions and counts the changes. The Cloze question combines text and numerical answers. The fixed plot compares changed and total words in all CSV cases."),
     "es": ("Concordancia", "Lengua", "El script selecciona una oración singular, construye su versión plural, compara palabras en la misma posición y cuenta los cambios. La pregunta Cloze combina respuestas textuales y numéricas. El plot fijo compara palabras cambiadas y totales en todos los casos del CSV.")},
    {"folder": "03_historia", "plot": "cronologia", "csv": ["historia.csv"],
     "en": ("Historical timeline", "History", "The script picks an event, converts its year to a number, derives its century and subtracts 1700. The question asks for city, century, year and elapsed years. The fixed timeline locates every event in the CSV."),
     "es": ("Cronología histórica", "Historia", "El script elige un acontecimiento, convierte el año a número, obtiene el siglo y resta 1700. La pregunta pide ciudad, siglo, año y años transcurridos. La cronología fija sitúa todos los acontecimientos del CSV.")},
    {"folder": "04_arte", "plot": "obras", "csv": ["obras.csv"],
     "en": ("Art history", "Art", "The script chooses one artwork and publishes its author, museum and year. It calculates the difference between 2000 and that year and prepares museum distractors. The fixed plot compares the years of all works in the CSV."),
     "es": ("Historia del arte", "Arte", "El script elige una obra y publica su autor, museo y año. Calcula la diferencia entre 2000 y ese año y prepara distractores de museos. El plot fijo compara los años de todas las obras del CSV.")},
    {"folder": "05_bibliografia", "plot": "catalogo", "csv": ["bibliografia.csv"],
     "en": ("Bibliographic lookup", "Bibliography", "The script selects a book, formats its reference and scans the catalogue for works by the same author. It counts those works, sums their pages and finds the most recent title. The fixed plot shows the page counts of all books."),
     "es": ("Consulta bibliográfica", "Bibliografía", "El script selecciona un libro, compone su referencia y recorre el catálogo buscando obras del mismo autor. Cuenta esas obras, suma sus páginas y encuentra el título más reciente. El plot fijo muestra las páginas de todos los libros.")},
    {"folder": "07_numericaljps_demo", "plot": "grafff", "csv": [],
     "en": ("A numericaljps question with four plots", "numericaljps",
            "Question 14857 demonstrates scalar, complex, vector, matrix and object outputs. The four plots below show a data series, functions, geometric areas and an external simulator. Its importable context also retains the original 3D Plotly definition."),
     "es": ("Una pregunta numericaljps con cuatro plots", "numericaljps",
            "La pregunta 14857 muestra salidas escalares, complejas, vectores, matrices y objetos. Los cuatro plots inferiores presentan una serie de datos, funciones, áreas geométricas y un simulador externo. Su contexto importable conserva además la definición 3D de Plotly.")},
]

NUMERICALJPS_PLOTS = ("grafff", "Funciones", "Areas", "iFrameSimuladores")

SCRIPT_STEPS = {
    "01_morfologia": {
        "en": ["<code>data.load(..., true)</code> reads both CSV files without their header rows; <code>seedRandom(userid + attemptid)</code> keeps the chosen row stable within an attempt.",
               "The loop matches the sentence ID, counts its words and nouns, and finds the lemma and category of the target word.",
               "The final variables supply the Cloze answers, including <code>porcentaje = 100 * sustantivos / palabras</code>."],
        "es": ["<code>data.load(..., true)</code> lee los dos CSV sin sus cabeceras; <code>seedRandom(userid + attemptid)</code> estabiliza la fila elegida durante el intento.",
               "El bucle compara el identificador de oración, cuenta palabras y sustantivos, y obtiene lema y categoría de la palabra objetivo.",
               "Las variables finales alimentan las respuestas Cloze, incluido <code>porcentaje = 100 * sustantivos / palabras</code>."]},
    "02_concordancia": {
        "en": ["The CSV keeps singular and plural sentence components in adjacent columns; the script selects one row.",
               "It concatenates subject, verb and object, splits both complete sentences into words, then compares corresponding positions.",
               "<code>cambios</code> and <code>palabras</code> become numerical answers; the plural components become text choices."],
        "es": ["El CSV guarda componentes singulares y plurales en columnas contiguas; el script selecciona una fila.",
               "Concatena sujeto, verbo y complemento, separa las dos oraciones en palabras y compara las posiciones correspondientes.",
               "<code>cambios</code> y <code>palabras</code> son respuestas numéricas; los componentes plurales sirven para las opciones de texto."]},
    "03_historia": {
        "en": ["The script reads the selected event and converts its CSV year with <code>toNumber</code>.",
               "<code>ceil(anio / 100)</code> determines the century; <code>anio - 1700</code> gives the requested interval.",
               "The city alias and century distractors provide alternative acceptable spellings and multiple-choice options."],
        "es": ["El script lee el acontecimiento elegido y convierte el año del CSV con <code>toNumber</code>.",
               "<code>ceil(anio / 100)</code> determina el siglo; <code>anio - 1700</code> da el intervalo solicitado.",
               "El alias de la ciudad y los distractores de siglos preparan variantes aceptables y opciones de elección."]},
    "04_arte": {
        "en": ["Each CSV row supplies an artwork, artist, alternative surname, year and museum.",
               "The script chooses one row, takes other museums as distractors and computes <code>intervalo = 2000 - anio</code>.",
               "The final variables fill the author, museum, year and elapsed-time answers."],
        "es": ["Cada fila del CSV aporta obra, autor, apellido alternativo, año y museo.",
               "El script elige una fila, toma otros museos como distractores y calcula <code>intervalo = 2000 - anio</code>.",
               "Las variables finales rellenan las respuestas de autor, museo, año y distancia temporal."]},
    "05_bibliografia": {
        "en": ["The catalogue is loaded twice: without its header for row calculations and with the header for display as <code>tabla</code>.",
               "A loop filters rows by author, counts titles, adds pages and finds the greatest publication year.",
               "The script formats a reference and publishes the total pages and most recent title for Cloze grading."],
        "es": ["El catálogo se carga dos veces: sin cabecera para calcular por filas y con cabecera para mostrarlo como <code>tabla</code>.",
               "Un bucle filtra por autor, cuenta títulos, suma páginas y localiza el mayor año de publicación.",
               "El script compone una referencia y publica las páginas totales y el título más reciente para calificar Cloze."]},
    "06_circuitos": {
        "en": ["<code>seedRandom(userid + attemptid)</code> gives stable variants. Integer ranges are R = 20–80 Ω, L = 40–220 mH, C = 30–150 µF, f = 40–120 Hz and V = 100–240 V RMS.",
               "The script converts mH and µF to SI units, calculates <code>X = 2πfL − 1/(2πfC)</code> and complex impedance <code>Z = R + iX</code>.",
               "It publishes <code>I = V/|Z|</code>, <code>Iact = VR/|Z|²</code> and signed <code>Ireact = −VX/|Z|²</code>. The three MathPlot expressions evaluate these formulas over the visible frequency range using the attempt's scalar outputs."],
        "es": ["<code>seedRandom(userid + attemptid)</code> da variantes estables. Los rangos enteros son R = 20–80 Ω, L = 40–220 mH, C = 30–150 µF, f = 40–120 Hz y V = 100–240 V eficaces.",
               "El script convierte mH y µF a unidades SI, calcula <code>X = 2πfL − 1/(2πfC)</code> y la impedancia compleja <code>Z = R + iX</code>.",
               "Publica <code>I = V/|Z|</code>, <code>Iact = VR/|Z|²</code> e <code>Ireact = −VX/|Z|²</code> con signo. Las tres expresiones MathPlot evalúan esas fórmulas en el rango visible de frecuencias con las salidas escalares del intento."]},
    "07_numericaljps_demo": {
        "en": ["The script creates <code>test_var</code> for the numerical answer, then calculates complex values and demonstrates vector and matrix operations.",
               "<code>x_data</code> and <code>y_data</code> feed the MathPlot curve through <code>ref</code>; other plots demonstrate functions, labeled points, a 3D Plotly figure and an external resource.",
               "The question text inserts outputs with <code>[name]</code> and plots with <code>[plot-name]</code>. Its correct numerical answer is <code>[test_var]</code>."],
        "es": ["El script crea <code>test_var</code> para la respuesta numérica, después calcula complejos y demuestra operaciones con vectores y matrices.",
               "<code>x_data</code> e <code>y_data</code> alimentan la curva MathPlot mediante <code>ref</code>; otros plots muestran funciones, puntos etiquetados, una figura 3D de Plotly y un recurso externo.",
               "El enunciado inserta salidas con <code>[nombre]</code> y plots con <code>[plot-nombre]</code>. La respuesta numérica correcta es <code>[test_var]</code>."]},
}

RLC_SCRIPT = '''seedRandom(userid + attemptid);
R = random(20, 80);          // Ω
L_mH = random(40, 220);     // mH
C_uF = random(30, 150);     // µF
f = random(40, 120);        // Hz
V = random(100, 240);      // V eficaces

var L = L_mH / 1000;
var C = C_uF / 1000000;
var omega = 2 * pi * f;
XL = omega * L;
XC = 1 / (omega * C);
var X = XL - XC;
impedancia = R + X * 1i;
modulo = abs(impedancia);
var Z2 = R * R + X * X;
corriente = V / modulo;
corriente_activa = V * R / Z2;
corriente_reactiva = -V * X / Z2;
potencia = V * corriente_activa;
f_resonancia = 1 / (2 * pi * sqrt(L * C));

if (X > 0) {
    componente = "bobina"; alias_componente = "inductor";
    comportamiento = "inductivo";
    distractor1 = "capacitivo"; distractor2 = "resistivo";
} else {
    componente = "condensador"; alias_componente = "capacitor";
    comportamiento = "capacitivo";
    distractor1 = "inductivo"; distractor2 = "resistivo";
}
'''

RLC_QUESTION = '''<h3>Circuito RLC serie</h3>
<p>Una resistencia de [R] Ω, una bobina de [L_mH] mH y un condensador de [C_uF] µF ideales están conectados en serie a una fuente de [f] Hz y [V] V eficaces.</p>
<p>La gráfica muestra la corriente eficaz, su componente activa y su componente reactiva con signo en función de la frecuencia. La componente reactiva es negativa cuando el circuito es inductivo.</p>
<p>1. ¿Qué componente aporta la reactancia de mayor módulo? {1:SHORTANSWER:=[componente]~=[alias_componente]}</p>
<p>2. El comportamiento global es: {1:MULTICHOICE_S:=[comportamiento]~[distractor1]~[distractor2]}</p>
<p>3. Módulo de la impedancia en Ω, ±0,01 Ω: {1:NUMERICAL:=[modulo]:0.01}</p>
<p>4. Corriente eficaz en A, ±0,001 A: {1:NUMERICAL:=[corriente]:0.001}</p>
<p>5. Corriente activa en A, ±0,001 A: {1:NUMERICAL:=[corriente_activa]:0.001}</p>
<p>6. Corriente reactiva con signo en A, ±0,001 A: {1:NUMERICAL:=[corriente_reactiva]:0.001}</p>
<p>7. Potencia activa en W, ±0,1 W: {1:NUMERICAL:=[potencia]:0.1}</p>
'''

RLC_DEMO_SCOPE = {"R": 40, "L_mH": 120, "C_uF": 68, "V": 160}

JPS_TOKEN = re.compile(
    r'(?P<comment>//[^\n]*|/\*[\s\S]*?\*/|#[^\n]*)|'
    r'(?P<string>"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\')|'
    r'(?P<number>\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?i?\b)|'
    r'(?P<identifier>\b[A-Za-z_][A-Za-z_0-9]*\b)|'
    r'(?P<operator>==|!=|<=|>=|&&|\|\||[+*/^%=<>!\-])'
)
JPS_KEYWORDS = {"var", "func", "if", "else", "for", "foreach", "as", "return", "true", "false", "null", "break", "continue"}


def highlight_jps(script):
    """Highlight source without changing its text or loading a remote library."""
    output = []
    offset = 0
    for token in JPS_TOKEN.finditer(script):
        output.append(escape(script[offset:token.start()]))
        kind = token.lastgroup
        if kind == "identifier":
            if token.group() in JPS_KEYWORDS:
                kind = "keyword"
            elif re.match(r'\s*\(', script[token.end():]):
                kind = "function"
            else:
                kind = None
        value = escape(token.group())
        output.append(f'<span class="jps-{kind}">{value}</span>' if kind else value)
        offset = token.end()
    output.append(escape(script[offset:]))
    return "".join(output)


def read_example(bundle, item):
    """Read all original source files for one example."""
    base = PREFIX + item["folder"] + "/"
    if item["folder"] == "06_circuitos":
        return {"script": RLC_SCRIPT, "question": RLC_QUESTION, "csv": {}}
    if item["folder"] == "07_numericaljps_demo":
        from pathlib import Path
        assets = Path(__file__).resolve().parent / "assets" / "examples"
        context = json.loads((assets / "numericaljps_14857.json").read_text(encoding="utf-8"))
        question = (assets / "numericaljps_14857_question.html").read_text(encoding="utf-8")
        return {"script": context["script"], "question": question, "csv": {}, "context": context}
    return {
        "script": bundle.read(base + "contexto.jps").decode("utf-8"),
        "question": bundle.read(base + "enunciado.html").decode("utf-8"),
        "csv": {name: bundle.read(base + name).decode("utf-8") for name in item["csv"]},
    }


def csv_rows(source, name):
    return list(csv.DictReader(io.StringIO(source["csv"][name])))


def plot_record(item, source, lang="es"):
    """Create static CSV plots or the analytical MathPlot for the RLC attempt."""
    spanish = lang == "es"
    folder = item["folder"]
    if folder == "07_numericaljps_demo":
        # A fixed public illustration; the source context retains its ref bindings.
        definition = json.loads(json.dumps(source["context"]["plots"]["grafff"]))
        samples = definition["definition"]["samples"][0]
        samples["x_data"] = [-4, -3, -2, -1, 0, 1, 2, 3]
        samples["y_data"] = [0.23, 0.7, 1.1, 0.5, -0.5, -1.2, -1, 0.2]
        definition["definition"]["height"] = "auto"
        return definition
    color = "#176fc1"
    warm = "#df6844"
    data = []
    layout = {"height": 340, "margin": {"t": 38, "r": 32, "b": 66, "l": 65},
              "paper_bgcolor": "#fff", "plot_bgcolor": "#fff", "hovermode": "closest",
              "xaxis": {"gridcolor": "#e6eef5"}, "yaxis": {"gridcolor": "#e6eef5"}}
    if folder == "01_morfologia":
        rows = csv_rows(source, "analisis.csv")
        categories = list(dict.fromkeys(row["categoria"] for row in rows))
        data = [{"type": "bar", "x": categories,
                 "y": [sum(row["categoria"] == category for row in rows) for category in categories],
                 "marker": {"color": color}}]
        layout["yaxis"]["title"] = "Palabras" if spanish else "Words"
    elif folder == "02_concordancia":
        rows = csv_rows(source, "concordancia.csv")
        changed, totals = [], []
        for row in rows:
            before = " ".join(row[key] for key in ("sujeto_singular", "verbo_singular", "complemento_singular")).split()
            after = " ".join(row[key] for key in ("sujeto_plural", "verbo_plural", "complemento_plural")).split()
            changed.append(sum(a != b for a, b in zip(before, after)))
            totals.append(len(after))
        cases = [str(index + 1) for index in range(len(rows))]
        data = [
            {"type": "bar", "name": "Cambian" if spanish else "Changed", "x": cases, "y": changed,
             "marker": {"color": warm}},
            {"type": "bar", "name": "Total", "x": cases, "y": totals,
             "marker": {"color": color}},
        ]
        layout["barmode"] = "group"
        layout["xaxis"]["title"] = "Caso" if spanish else "Case"
        layout["yaxis"]["title"] = "Palabras" if spanish else "Words"
    elif folder in ("03_historia", "04_arte"):
        name = "historia.csv" if folder == "03_historia" else "obras.csv"
        rows = csv_rows(source, name)
        label = "acontecimiento" if folder == "03_historia" else "titulo"
        data = [{"type": "scatter", "mode": "markers+text", "x": [int(row["anio"]) for row in rows],
                 "y": [row[label] for row in rows], "text": [row["anio"] for row in rows],
                 "textposition": "top center", "marker": {"size": 12, "color": color}}]
        layout["margin"]["l"] = 260 if folder == "03_historia" else 150
        layout["xaxis"]["title"] = "Año" if spanish else "Year"
        layout["yaxis"]["automargin"] = True
    elif folder == "05_bibliografia":
        rows = csv_rows(source, "bibliografia.csv")
        authors = list(dict.fromkeys(row["autor"] for row in rows))
        palette = [color, "#26a58a", warm]
        data = [{"type": "bar", "orientation": "h", "name": author,
                 "x": [int(row["paginas"]) for row in rows if row["autor"] == author],
                 "y": [row["titulo"] for row in rows if row["autor"] == author],
                 "marker": {"color": palette[index]}}
                for index, author in enumerate(authors)]
        layout["margin"]["l"] = 175
        layout["xaxis"]["title"] = "Páginas" if spanish else "Pages"
        layout["yaxis"]["automargin"] = True
    elif folder == "06_circuitos":
        reactance = "(2*pi*x*L_mH/1000 - 1/(2*pi*x*C_uF/1000000))"
        z2 = f"(R^2 + {reactance}^2)"
        return {"engine": "mathplot", "definition": {
            "width": "auto", "height": 410, "showGrid": True, "enableZoomPan": True,
            "showCursorReadout": True, "autoScaleX": False, "autoScaleY": True,
            "initialFrame": {"xDomain": [10, 180], "yDomain": [-5, 8]},
            "margin": {"top": 25, "right": 35, "bottom": 50, "left": 60},
            "legendPosition": "footer",
            "axes": {"xLabel": "Frecuencia (Hz)" if spanish else "Frequency (Hz)",
                     "yLabel": "Corriente (A)" if spanish else "Current (A)", "style": "frame"},
            "piecewiseFunctions": [
                {"expr": f"V / sqrt({z2})", "domain": [10, 180], "samples": 1200,
                 "label": "I eficaz" if spanish else "RMS current", "color": color, "width": 3},
                {"expr": f"V * R / {z2}", "domain": [10, 180], "samples": 1200,
                 "label": "I activa" if spanish else "Active current", "color": warm, "width": 2.5},
                {"expr": f"-V * {reactance} / {z2}", "domain": [10, 180], "samples": 1200,
                 "label": "I reactiva" if spanish else "Reactive current", "color": "#26a58a", "width": 2.5},
            ]
        }}
    return {"engine": "plotly", "definition": {"figure": {"data": data, "layout": layout,
            "config": {"responsive": True, "displaylogo": False}}}}


def demo_plots(item, source, lang):
    """Return the displayed plots without changing the importable definitions."""
    if item["folder"] != "07_numericaljps_demo":
        return [(item["plot"], plot_record(item, source, lang))]
    previews = []
    for name in NUMERICALJPS_PLOTS:
        if name == "grafff":
            plot = plot_record(item, source, lang)
        else:
            plot = json.loads(json.dumps(source["context"]["plots"][name]))
            if plot["engine"] == "mathplot":
                plot["definition"]["width"] = "auto"
                plot["definition"]["height"] = "auto"
        previews.append((name, plot))
    return previews


def numericaljps_demo_plots(root):
    """Share exercise 7 previews with the plot guide."""
    context = json.loads((root / "assets/examples/numericaljps_14857.json").read_text(encoding="utf-8"))
    return dict(demo_plots(EXAMPLES[-1], {"context": context}, "es"))


def examples_page(root, lang):
    spanish = lang == "es"
    enhanced_link = ("../" if spanish else "") + ENHANCED
    intro = ("Siete ejercicios para comenzar: seis preguntas majpscript, incluido un circuito RLC aleatorio, "
             "y una pregunta numericaljps real con cinco plots. Cada caso muestra el JPScript, el plot y el enunciado." if spanish else
             "Seven exercises to get started: six majpscript questions, including a random RLC circuit, "
             "and a real numericaljps question with five plots. Each shows its JPScript, plot and question text.")
    caveat = ("El circuito usa funciones analíticas MathPlot y las variables escalares de cada intento. "
             "Los cinco ejemplos CSV muestran datos fijos. El ejemplo 7 muestra cuatro plots originales; la serie grafff se ilustra con los valores literales de sus variables." if spanish else
              "The circuit uses analytical MathPlot functions with scalar values from each attempt. "
              "The five CSV examples show fixed data. Example 7 displays four original plots; the grafff series uses the literal values of its variables for illustration.")
    headings = ("JPScript", "CSV adjunto", "Plot JSON", "Enunciado") if spanish else (
        "JPScript", "CSV attachment", "Plot JSON", "Question text")
    parts = [
        f'<p class="lead">{escape(intro)}</p>',
        f'<div class="actions"><a class="button primary" href="{enhanced_link}" download>' +
        ("Descargar ejemplos con plots" if spanish else "Download examples with plots") + '</a></div>',
        f'<div class="note"><p>{escape(caveat)}</p></div>',
        '<nav class="example-index" aria-label="' + ("Índice de ejemplos" if spanish else "Example index") + '">',
    ]
    parts.extend(f'<a href="#example-{item["folder"]}">{escape(item["en" if not spanish else "es"][0])}</a>'
                 for item in EXAMPLES)
    parts.append('</nav>')
    with zipfile.ZipFile(root / SOURCE) as bundle:
        for number, item in enumerate(EXAMPLES, 1):
            title, subject, explanation = item[lang]
            source = read_example(bundle, item)
            previews = demo_plots(item, source, lang)
            title_label = f'{number:02d} · {title}'
            step_heading = "Qué hace el script" if spanish else "How the script works"
            step_list = SCRIPT_STEPS[item["folder"]][lang]
            steps = "".join(f"<li>{step}</li>" for step in step_list)
            parts.append(f'<section class="example-tutorial" id="example-{item["folder"]}">'
                         f'<div class="example-heading"><span class="tag">{escape(subject)}</span>'
                         f'<h2>{escape(title_label)}</h2></div><p>{escape(explanation)}</p>'
                         f'<h3>{step_heading}</h3><ol class="example-steps">{steps}</ol>')
            if item["folder"] == "07_numericaljps_demo":
                parts.append('<div class="example-plot-gallery">')
            for plot_index, (plot_name, plot) in enumerate(previews):
                plot_id = str(number) if len(previews) == 1 else f'{number}-{plot_index + 1}'
                plot_payload = json.dumps({"plot": plot,
                                           "scope": RLC_DEMO_SCOPE if item["folder"] == "06_circuitos" else {}},
                                          ensure_ascii=False).replace('<', '\\u003c')
                if len(previews) > 1:
                    parts.append(f'<div class="example-plot-card"><h3>{escape(plot_name)}</h3>')
                parts.append(f'<div class="example-chart plot-host '
                             f'{"example-chart-mathplot" if plot["engine"] == "mathplot" else "plotly-host"}" '
                             f'id="example-plot-{plot_id}" role="img" aria-label="{escape(plot_name)}"></div>'
                             f'<script type="application/json" id="example-figure-{plot_id}">{plot_payload}</script>')
                if len(previews) > 1:
                    parts.append('</div>')
            if item["folder"] == "07_numericaljps_demo":
                parts.append('</div>')
                screenshot = ("../" if spanish else "") + "assets/images/screenshots/numericaljps-preview-14857.png"
                parts.append('<details class="example-preview-details"><summary>' +
                             ('Captura de la pregunta renderizada en Moodle' if spanish else
                              'Screenshot of the rendered Moodle question') + '</summary>' +
                             f'<div class="example-preview-scroll"><figure><img src="{screenshot}" '
                             f'alt="{("Pregunta numericaljps 14857 renderizada con cuatro plots" if spanish else "Rendered numericaljps question 14857 with four plots")}" loading="lazy">' +
                             '<figcaption>' + ('Previsualización real de la pregunta 14857' if spanish else
                                               'Real preview of question 14857') + '</figcaption></figure></div></details>')
            parts.append('<div class="example-source-grid">')
            if item["folder"] == "06_circuitos":
                parts.append('<p class="example-demo-note">' +
                             ('Vista web ilustrativa: R = 40 Ω, L = 120 mH, C = 68 µF y V = 160 V. En Moodle se usan los valores de cada intento.'
                              if spanish else 'Website illustration: R = 40 Ω, L = 120 mH, C = 68 µF and V = 160 V. Moodle uses each attempt’s values.') + '</p>')
            elif item["folder"] == "07_numericaljps_demo":
                parts.append('<p class="example-demo-note">' +
                             ('La vista de grafff usa valores literales de <code>x_data</code> e <code>y_data</code>; '
                              'el contexto descargable conserva las referencias originales y el quinto plot 3D.' if spanish else
                              'The grafff preview uses literal <code>x_data</code> and <code>y_data</code> values; '
                              'the downloadable context retains the original references and the fifth 3D plot.') + '</p>')
            parts.append(f'<details open><summary>{headings[0]} · contexto.jps</summary>'
                         f'<pre><code class="jps-code">{highlight_jps(source["script"])}</code></pre></details>')
            for filename, content in source['csv'].items():
                parts.append(f'<details><summary>{headings[1]} · {escape(filename)}</summary>'
                             f'<pre><code>{escape(content)}</code></pre></details>')
            for plot_name, plot in previews:
                plot_source = source.get("context", {}).get("plots", {}).get(plot_name, plot)
                plot_json = json.dumps(plot_source, ensure_ascii=False, indent=2)
                parts.append(f'<details><summary>{headings[2]} · {escape(plot_name)}' +
                             f'</summary><pre><code>{escape(plot_json)}</code></pre></details>')
            parts.append(f'<details><summary>{headings[3]} · enunciado.html</summary>'
                         f'<pre><code>{escape(source["question"])}</code></pre></details>')
            if item["folder"] == "07_numericaljps_demo":
                parts.append('<p class="example-demo-note">' +
                             ('Este es un ejemplo de <strong>numericaljps</strong>; al importarlo, configure la respuesta correcta como <code>[test_var]</code>. '
                              'El enunciado descargable corrige el marcador del plot 3D a <code>[plot-trace3D]</code>.'
                              if spanish else 'This is a <strong>numericaljps</strong> example; after import, set the correct answer to <code>[test_var]</code>. '
                              'The downloadable question corrects the 3D plot placeholder to <code>[plot-trace3D]</code>.') + '</p>')
            parts.append('</div></section>')
    parts.append('<p class="note">' + (
        'Para reutilizar un ejemplo, importa el <code>contexto_importable.json</code> del ZIP ampliado en el gestor de contextos, '
        'crea una pregunta majpscript y pega <code>enunciado_con_plot.html</code> en el editor del enunciado. '
        'Los CSV, cuando se usan, y el plot están incluidos en el contexto importable. El ejemplo 7 usa una pregunta numericaljps y respuesta [test_var].' if spanish else
        'To reuse an example, import its <code>contexto_importable.json</code> from the enhanced ZIP in the context manager, '
        'create a majpscript question and paste <code>enunciado_con_plot.html</code> into the question editor. '
        'The CSV files, when used, and plot are included in the importable context. Example 7 uses a numericaljps question and answer [test_var].') + '</p>')
    return '\n'.join(parts)


def build_enhanced_examples(root):
    """Build the reordered, importable tutorial pack from the supplied source."""
    with zipfile.ZipFile(root / SOURCE) as original, zipfile.ZipFile(root / ENHANCED, 'w', zipfile.ZIP_DEFLATED) as enhanced:
        def add_file(name, content):
            info = zipfile.ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            enhanced.writestr(info, content)

        for number, item in enumerate(EXAMPLES, 1):
            base = PREFIX + f'{number:02d}_{item["folder"].split("_", 1)[1]}/'
            source = read_example(original, item)
            if item['folder'] == '07_numericaljps_demo':
                context = source['context']
                add_file(base + 'contexto.jps', source['script'])
                add_file(base + 'enunciado.html', source['question'])
                add_file(base + 'contexto_importable.json',
                         json.dumps(context, ensure_ascii=False, indent=2) + '\n')
                add_file(base + 'respuesta.txt', '[test_var]\n')
                continue
            plot = plot_record(item, source)
            context = {
                'name': item['es'][0] + ' · majpscript',
                'description': 'Ejemplo majpscript con script, adjuntos opcionales y plot.',
                'script': source['script'],
                'files': {name: {'format': 'csv', 'content': content} for name, content in source['csv'].items()},
                'plots': {item['plot']: plot},
            }
            add_file(base + 'contexto.jps', source['script'])
            add_file(base + 'enunciado.html', source['question'])
            for name, content in source['csv'].items():
                add_file(base + name, content)
            if item['folder'] != '06_circuitos':
                add_file(base + 'soluciones.json', original.read(
                    PREFIX + item['folder'] + '/soluciones.json'))
            add_file(base + 'contexto_importable.json', json.dumps(context, ensure_ascii=False, indent=2) + '\n')
            question = source['question'].replace('</p>', f'</p>\n<p>[plot-{item["plot"]}]</p>', 1)
            add_file(base + 'enunciado_con_plot.html', question)
        add_file(PREFIX + 'LEEME_PLOTS.txt',
                          'Cada carpeta contiene contexto_importable.json y enunciado_con_plot.html. '
                          'El ejercicio 01_circuitos genera R, L, C, f y V de forma reproducible, sin CSV. '
                          'Su MathPlot dibuja tres funciones analíticas con las variables escalares del intento. '
                          'Los otros cinco ejercicios majpscript mantienen sus CSV y plots fijos. '
                          'El ejemplo 07 es una pregunta numericaljps real con cinco plots; importe su JSON y '
                          'configure la respuesta como [test_var].\n')
