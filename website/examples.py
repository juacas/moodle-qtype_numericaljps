"""Tutorial pages and importable contexts derived from the MAJPScript example ZIP."""
import csv
import io
import json
import re
import tarfile
import xml.etree.ElementTree as ET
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
            "This question demonstrates scalar, complex, vector, matrix and object outputs. The four plots below show a data series, functions, geometric areas and an external simulator. Its importable context also retains the original 3D Plotly definition."),
     "es": ("Una pregunta numericaljps con cuatro plots", "numericaljps",
            "Esta pregunta muestra salidas escalares, complejas, vectores, matrices y objetos. Los cuatro plots inferiores presentan una serie de datos, funciones, áreas geométricas y un simulador externo. Su contexto importable conserva además la definición 3D de Plotly.")},
    {"folder": "08_subnetting_coordinado", "coordinated": True, "csv": [],
     "en": ("Coordinated IPv4 subnetting quiz", "Networking",
            "Four MAJPScript questions share one randomized context and guide a 60-minute seminar from subnet masks to routing decisions."),
     "es": ("Quiz coordinado de subnetting IPv4", "Redes",
            "Cuatro preguntas MAJPScript comparten un contexto aleatorio y guían un seminario de 60 minutos desde las máscaras hasta las decisiones de enrutamiento.")},
]

NUMERICALJPS_PLOTS = ("grafff", "Funciones", "Areas", "iFrameSimuladores")

SUBNETTING_SCRIPT = '''// Inicialización determinista por usuario e intento
seedRandom(userid + attemptid);

// --- BLOQUE 1 Y 2: Escenario base de subred fija ---
oct3 = random(10, 99);
prefix = random(25, 28);
bits_host = 32 - prefix;
block_size = pow(2, bits_host);
total_ips = block_size;
usable_hosts = total_ips - 2;

var mask_d = 256 - block_size;
mask_str = "255.255.255." + mask_d;

var raw_host = random(1, 254);
var sub_idx = intdiv(raw_host, block_size);
net_d = sub_idx * block_size;
bcast_d = net_d + block_size - 1;
first_d = net_d + 1;
last_d = bcast_d - 1;

oct4 = raw_host;
if (oct4 == net_d) { oct4 = first_d; }
if (oct4 == bcast_d) { oct4 = last_d; }

host_ip = "192.168." + oct3 + "." + oct4;
net_ip = "192.168." + oct3 + "." + net_d;
bcast_ip = "192.168." + oct3 + "." + bcast_d;
first_ip = "192.168." + oct3 + "." + first_d;
last_ip = "192.168." + oct3 + "." + last_d;

// --- BLOQUE 3: Escenario VLSM progresivo ---
oct2_vlsm = random(20, 80);
base_vlsm_net = "172." + oct2_vlsm + ".0.0/24";
req_A = random(50, 95);
prefix_A = 25;
net_A = "172." + oct2_vlsm + ".0.0/25";
var usable_A = 126;
req_B = random(18, 28);
prefix_B = 27;
net_B = "172." + oct2_vlsm + ".0.128/27";
var usable_B = 30;
prefix_C = 30;
net_C = "172." + oct2_vlsm + ".0.160/30";
var usable_C = 2;
waste_total = (usable_A - req_A) + (usable_B - req_B);

// --- BLOQUE 4: Diagnóstico de conectividad L2 vs L3 ---
var same_sub = random(0, 1);
if (same_sub == 1) {
    if (oct4 != first_d) { host2_d = first_d; }
    else { host2_d = last_d; }
    comunicacion = "Directa a nivel 2 (mismo segmento, resolución vía ARP)";
    distractor_com = "Enrutada a nivel 3 (reenvío a través del Default Gateway)";
} else {
    if (net_d >= 128) { host2_d = net_d - 2; }
    else { host2_d = bcast_d + 2; }
    comunicacion = "Enrutada a nivel 3 (reenvío a través del Default Gateway)";
    distractor_com = "Directa a nivel 2 (mismo segmento, resolución vía ARP)";
}
host2_ip = "192.168." + oct3 + "." + host2_d;
'''

SUBNETTING_QUESTIONS = {
    "es": [
        ("Subnetting 1 · Máscara y capacidad", """<p>Se ha configurado una interfaz de red con la dirección IP y el prefijo CIDR <strong>[host_ip]/[prefix]</strong>.</p>
<p>Completa los parámetros básicos:</p><ul>
<li>Bits de host: {1:NUMERICAL:=[bits_host]:0}.</li>
<li>Máscara decimal punteada: {1:SHORTANSWER:=[mask_str]}.</li>
<li>Direcciones totales: {1:NUMERICAL:=[total_ips]:0}.</li>
<li>Direcciones útiles asignables: {1:NUMERICAL:=[usable_hosts]:0}.</li></ul>"""),
        ("Subnetting 2 · Límites de la subred", """<p>Usa la estación <strong>[host_ip]/[prefix]</strong> del ejercicio anterior.</p><ol>
<li>Tamaño del bloque en el cuarto octeto: {1:NUMERICAL:=[block_size]:0}.</li>
<li>Dirección de red: {1:SHORTANSWER:=[net_ip]}.</li>
<li>Primera IP asignable: {1:SHORTANSWER:=[first_ip]}.</li>
<li>Última IP asignable: {1:SHORTANSWER:=[last_ip]}.</li>
<li>Dirección de broadcast: {1:SHORTANSWER:=[bcast_ip]}.</li></ol>"""),
        ("Subnetting 3 · VLSM y eficiencia", """<p>Divide el bloque <strong>[base_vlsm_net]</strong> mediante VLSM sin solapamientos, empezando por la dirección más baja.</p><ul>
<li>Desarrollo necesita [req_A] hosts: prefijo /{1:NUMERICAL:=[prefix_A]:0}, red {1:SHORTANSWER:=[net_A]}.</li>
<li>Soporte necesita [req_B] hosts: prefijo /{1:NUMERICAL:=[prefix_B]:0}, red {1:SHORTANSWER:=[net_B]}.</li>
<li>El enlace WAN necesita 2 hosts: prefijo /{1:NUMERICAL:=[prefix_C]:0}, red {1:SHORTANSWER:=[net_C]}.</li></ul>
<p>¿Cuántas direcciones útiles quedan sin asignar en A y B? {1:NUMERICAL:=[waste_total]:0}.</p>"""),
        ("Subnetting 4 · Enrutamiento y conectividad", """<p>El host <strong>[host_ip]/[prefix]</strong> envía tráfico unicast a <strong>[host2_ip]</strong>, cuya máscara es coherente con su red.</p>
<p>¿Qué mecanismo usa el host emisor?</p><p>{1:MULTICHOICE_S:=[comunicacion]~[distractor_com]}</p>
<p>Si ambos equipos comparten red, el emisor resuelve la MAC mediante ARP en el segmento local. Si pertenecen a subredes distintas, envía la trama a la MAC del Default Gateway.</p>"""),
    ],
    "en": [
        ("Subnetting 1 · Mask and capacity", """<p>A network interface has IP address and CIDR prefix <strong>[host_ip]/[prefix]</strong>.</p>
<p>Complete the basic parameters:</p><ul>
<li>Host bits: {1:NUMERICAL:=[bits_host]:0}.</li>
<li>Dotted-decimal subnet mask: {1:SHORTANSWER:=[mask_str]}.</li>
<li>Total addresses: {1:NUMERICAL:=[total_ips]:0}.</li>
<li>Usable host addresses: {1:NUMERICAL:=[usable_hosts]:0}.</li></ul>"""),
        ("Subnetting 2 · Subnet boundaries", """<p>Use the workstation <strong>[host_ip]/[prefix]</strong> from the previous question.</p><ol>
<li>Block size in the fourth octet: {1:NUMERICAL:=[block_size]:0}.</li>
<li>Network address: {1:SHORTANSWER:=[net_ip]}.</li>
<li>First assignable IP: {1:SHORTANSWER:=[first_ip]}.</li>
<li>Last assignable IP: {1:SHORTANSWER:=[last_ip]}.</li>
<li>Broadcast address: {1:SHORTANSWER:=[bcast_ip]}.</li></ol>"""),
        ("Subnetting 3 · VLSM and efficiency", """<p>Subnet <strong>[base_vlsm_net]</strong> with VLSM, without overlap, starting at the lowest available address.</p><ul>
<li>Development needs [req_A] hosts: prefix /{1:NUMERICAL:=[prefix_A]:0}, network {1:SHORTANSWER:=[net_A]}.</li>
<li>Support needs [req_B] hosts: prefix /{1:NUMERICAL:=[prefix_B]:0}, network {1:SHORTANSWER:=[net_B]}.</li>
<li>The WAN link needs 2 hosts: prefix /{1:NUMERICAL:=[prefix_C]:0}, network {1:SHORTANSWER:=[net_C]}.</li></ul>
<p>How many usable addresses remain unassigned in A and B? {1:NUMERICAL:=[waste_total]:0}.</p>"""),
        ("Subnetting 4 · Routing and connectivity", """<p>Host <strong>[host_ip]/[prefix]</strong> sends unicast traffic to <strong>[host2_ip]</strong>, whose mask matches its network.</p>
<p>Which mechanism does the sending host use?</p><p>{1:MULTICHOICE_S:=[comunicacion]~[distractor_com]}</p>
<p>When both devices share a network, the sender resolves the MAC address with ARP on the local segment. For another subnet, it sends the frame to the Default Gateway MAC address.</p>"""),
    ],
}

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
    item = next(example for example in EXAMPLES if example["folder"] == "07_numericaljps_demo")
    return dict(demo_plots(item, {"context": context}, "es"))


def coordinated_quiz_section(root, lang):
    """Render the four-question shared-context subnetting seminar example."""
    spanish = lang == "es"
    item = next(example for example in EXAMPLES if example.get("coordinated"))
    title, subject, description = item[lang]
    rows = [
        ("1", "Subnetting 1 · Máscara y capacidad", "Análisis CIDR y capacidad de hosts", "12 min",
         "host_ip, prefix, bits_host, mask_str, total_ips, usable_hosts"),
        ("2", "Subnetting 2 · Límites de la subred", "Red, broadcast y rango asignable", "18 min",
         "host_ip, prefix, block_size, net_ip, bcast_ip, first_ip, last_ip"),
        ("3", "Subnetting 3 · VLSM y eficiencia", "Dimensionamiento VLSM y desperdicio", "18 min",
         "base_vlsm_net, req_A, prefix_A, net_A, req_B, prefix_B, net_B, prefix_C, net_C, waste_total"),
        ("4", "Subnetting 4 · Enrutamiento y conectividad", "Decisión entre ARP local y Default Gateway", "12 min",
         "host_ip, prefix, host2_ip, comunicacion, distractor_com"),
    ]
    if not spanish:
        rows = [
            ("1", "Subnetting 1 · Mask and capacity", "CIDR analysis and host capacity", "12 min",
             "host_ip, prefix, bits_host, mask_str, total_ips, usable_hosts"),
            ("2", "Subnetting 2 · Subnet boundaries", "Network, broadcast and assignable range", "18 min",
             "host_ip, prefix, block_size, net_ip, bcast_ip, first_ip, last_ip"),
            ("3", "Subnetting 3 · VLSM and efficiency", "VLSM sizing and address waste", "18 min",
             "base_vlsm_net, req_A, prefix_A, net_A, req_B, prefix_B, net_B, prefix_C, net_C, waste_total"),
            ("4", "Subnetting 4 · Routing and connectivity", "Choose local ARP or the Default Gateway", "12 min",
             "host_ip, prefix, host2_ip, comunicacion, distractor_com"),
        ]
    table_rows = "".join(
        f'<tr><td>{number}</td><td>{escape(name)}</td><td>{escape(stage)}</td>'
        f'<td>{duration}</td></tr>' for number, name, stage, duration, _vars in rows
    )
    prefix = "08" if spanish else "08"
    return (
        f'<section class="example-tutorial coordinated-example" id="example-{item["folder"]}">'
        f'<div class="example-heading"><span class="tag">{escape(subject)}</span>'
        f'<h2>{prefix} · {escape(title)}</h2></div><p>{escape(description)}</p>'
        f'<p>{"El quiz usa un UUID de contexto compartido por las cuatro preguntas. La semilla combina usuario e intento: las cuatro fases usan la misma topología y cada estudiante obtiene una variante reproducible." if spanish else "All four questions reference one shared context UUID. The seed combines user and attempt, so the four stages use the same topology while each student gets a reproducible variant."}</p>'
        f'<div class="table-scroll"><table class="reference-table"><thead><tr>'
        f'<th>{"Paso" if spanish else "Stage"}</th><th>{"Título" if spanish else "Question"}</th>'
        f'<th>{"Objetivo pedagógico" if spanish else "Learning step"}</th>'
        f'<th>{"Tiempo" if spanish else "Time"}</th></tr></thead><tbody>{table_rows}</tbody></table></div>'
        + telematics_backup_section(root, lang) +
        f'<h3>{"Puesta en marcha del seminario" if spanish else "Seminar setup"}</h3>'
        f'<ol class="example-steps"><li>{"Crea el contexto «Seminario Subnetting IPv4» y copia su UUID." if spanish else "Create the “IPv4 Subnetting Seminar” context and copy its UUID."}</li>'
        f'<li>{"Crea las cuatro preguntas MAJPScript en la misma categoría y vincula a todas el contexto compartido." if spanish else "Create the four MAJPScript questions in one category and link each to the shared context."}</li>'
        f'<li>{"Añádelas al quiz en orden y configura una pregunta por página para guiar la progresión." if spanish else "Add them to the quiz in order and set one question per page to guide progression."}</li>'
        f'<li>{"Usa retroalimentación inmediata o modo adaptativo para revisar cada fase durante la sesión de 60 minutos." if spanish else "Use immediate feedback or adaptive mode to review each stage during the 60-minute session."}</li></ol>'
        f'</section>'
    )


def telematics_backup_section(root, lang):
    """Read the quiz, contexts and original Cloze fields directly from the Moodle backup."""
    spanish = lang == 'es'
    with tarfile.open(root / 'assets/backup-telematics.mbz', 'r:gz') as archive:
        questions = ET.fromstring(archive.extractfile('questions.xml').read())
        quiz = ET.fromstring(archive.extractfile('activities/quiz_1374/quiz.xml').read())

    entries = {}
    by_id = {}
    for entry in questions.findall('.//question_bank_entry'):
        for question in entry.findall('./question_version/question_versions/questions/question'):
            by_id[question.get('id')] = question
            if question.findtext('qtype') == 'majpscript':
                entries[entry.get('id')] = question
    slots = sorted(quiz.findall('.//question_instance'), key=lambda slot: int(slot.findtext('slot')))
    quiz_questions = [entries[slot.findtext('.//questionbankentryid')] for slot in slots]

    def cloze_source(question):
        sequence = question.findtext('.//majpscript/sequence', '').split(',')
        children = [by_id[child_id].findtext('questiontext', '') for child_id in sequence]
        def restore(match):
            index = int(match.group(1)) - 1
            if index < 0 or index >= len(children):
                raise ValueError(f'Invalid Cloze placeholder in question {question.get("id")}')
            return children[index]
        return re.sub(r'\{#(\d+)\}', restore, question.findtext('questiontext', ''))

    contexts = {}
    for question in quiz_questions:
        context = json.loads(question.findtext('.//majpscript/jpscontext/contextjson'))
        contexts.setdefault(context['uuid'], context)

    prefix = '../' if spanish else ''
    parts = [
        '<h3>' + ('Copia de seguridad de Moodle' if spanish else 'Moodle backup') + '</h3>',
        f'<div class="actions"><a class="button primary" href="{prefix}assets/backup-telematics.mbz" download>'
        + ('Descargar copia Moodle (.mbz)' if spanish else 'Download Moodle backup (.mbz)') + '</a></div>',
        '<p>' + ('Restaura la copia como actividad en un curso de Moodle con numericaljps y majpscript instalados. '
                'La copia procede de Moodle 5.3 y no contiene datos de usuario; comprueba la compatibilidad de restauración con tu instalación.'
                if spanish else 'Restore the backup as an activity in a Moodle course with numericaljps and majpscript installed. '
                'The backup comes from Moodle 5.3 and contains no user data; check restore compatibility with your installation.') + '</p>',
        '<h3>' + ('Scripts de los contextos' if spanish else 'Context scripts') + '</h3>',
    ]
    for context in contexts.values():
        parts.append(f'<details><summary>{escape(context["name"])} · JPScript</summary>'
                     f'<pre><code class="jps-code">{highlight_jps(context["script"])}</code></pre></details>')
    parts.append('<h3>' + ('Enunciados Cloze del backup' if spanish else 'Cloze question sources from the backup') + '</h3>')
    parts.append('<p>' + ('Los enunciados originales están en inglés. Los marcadores internos de Moodle se han sustituido por sus campos Cloze originales para poder copiar cada enunciado.'
                         if spanish else 'Moodle’s internal placeholders have been replaced with their original Cloze fields so each source can be copied.') + '</p>')
    for index, question in enumerate(quiz_questions, 1):
        parts.append(f'<details class="coordinated-question"><summary>{index}. {escape(question.findtext("name", ""))} · Quiz</summary>'
                     f'<pre><code>{escape(cloze_source(question))}</code></pre></details>')
    return ''.join(parts)


def examples_page(root, lang):
    spanish = lang == "es"
    enhanced_link = ("../" if spanish else "") + ENHANCED
    intro = ("Ocho ejemplos para comenzar: preguntas MAJPScript y numericaljps con contextos reutilizables, "
             "datos CSV, gráficos interactivos y un quiz coordinado de cuatro fases." if spanish else
             "Eight examples to get started: MAJPScript and numericaljps questions with reusable contexts, "
             "CSV data, interactive plots and a four-stage coordinated quiz.")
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
            if item.get("coordinated"):
                parts.append(coordinated_quiz_section(root, lang))
                continue
            title, subject, explanation = item[lang]
            source = read_example(bundle, item)
            previews = demo_plots(item, source, lang)
            title_label = f'{number:02d} · {title}'
            backup = f'{number:02d}_{item["folder"].split("_", 1)[1]}.mbz'
            backup_url = ('../' if spanish else '') + 'assets/backups/' + backup
            if not (root / 'assets/backups' / backup).is_file():
                raise FileNotFoundError(f'Missing Moodle backup: {backup}')
            step_heading = "Qué hace el script" if spanish else "How the script works"
            step_list = SCRIPT_STEPS[item["folder"]][lang]
            steps = "".join(f"<li>{step}</li>" for step in step_list)
            parts.append(f'<section class="example-tutorial" id="example-{item["folder"]}">'
                         f'<div class="example-heading"><span class="tag">{escape(subject)}</span>'
                         f'<h2>{escape(title_label)}</h2></div><p>{escape(explanation)}</p>'
                         f'<div class="actions"><a class="button primary" href="{backup_url}" download>'
                         f'{"Descargar quiz Moodle (.mbz)" if spanish else "Download Moodle quiz (.mbz)"}</a></div>'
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
                             f'alt="{("Esta pregunta numericaljps renderizada con cuatro plots" if spanish else "This numericaljps question rendered with four plots")}" loading="lazy">' +
                             '<figcaption>' + ('Previsualización real de esta pregunta' if spanish else
                                               'Real preview of this question') + '</figcaption></figure></div></details>')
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
                             ('Este es un ejemplo de <strong>numericaljps</strong>; el quiz descargable incluye la respuesta correcta <code>[test_var]</code>. '
                              'El enunciado descargable corrige el marcador del plot 3D a <code>[plot-trace3D]</code>.'
                              if spanish else 'This is a <strong>numericaljps</strong> example; the downloadable quiz includes the correct answer <code>[test_var]</code>. '
                              'The downloadable question corrects the 3D plot placeholder to <code>[plot-trace3D]</code>.') + '</p>')
            parts.append('</div></section>')
    parts.append('<p class="note">' + (
        'Para reutilizar un ejemplo, restaura su archivo MBZ como actividad en Moodle con numericaljps y majpscript instalados. Las copias se crearon en Moodle 5.3; comprueba la compatibilidad con tu instalación. '
        'También puedes importar el <code>contexto_importable.json</code> del ZIP ampliado en el gestor de contextos, '
        'crea una pregunta MAJPScript y pega <code>enunciado_con_plot.html</code> en el editor del enunciado. '
        'Los CSV, cuando se usan, y el plot están incluidos en el contexto importable. El ejemplo 7 usa una pregunta numericaljps y respuesta [test_var].' if spanish else
        'To reuse an example, restore its MBZ file as an activity in Moodle with numericaljps and majpscript installed. The backups were created with Moodle 5.3; check compatibility with your installation. '
        'Alternatively, import its <code>contexto_importable.json</code> from the enhanced ZIP in the context manager, '
        'create a MAJPScript question and paste <code>enunciado_con_plot.html</code> into the question editor. '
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
            if item.get('coordinated'):
                context = {
                    'name': 'Seminario Subnetting IPv4',
                    'description': 'Contexto compartido para cuatro preguntas MAJPScript de subnetting IPv4.',
                    'script': SUBNETTING_SCRIPT,
                    'files': {},
                    'plots': {},
                }
                add_file(base + 'contexto.jps', SUBNETTING_SCRIPT)
                add_file(base + 'contexto_importable.json', json.dumps(context, ensure_ascii=False, indent=2) + '\n')
                for index, (_title, question) in enumerate(SUBNETTING_QUESTIONS['es'], 1):
                    add_file(base + f'pregunta_{index}.html', question + '\n')
                add_file(base + 'LEEME.txt',
                         'Importa contexto_importable.json en el gestor de contextos y vincula su UUID a las cuatro preguntas MAJPScript.\n')
                continue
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
                'name': item['es'][0] + ' · MAJPScript',
                'description': 'Ejemplo MAJPScript con script, adjuntos opcionales y plot.',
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
                          'Los otros cinco ejercicios MAJPScript mantienen sus CSV y plots fijos. '
                          'El ejemplo 07 es una pregunta numericaljps real con cinco plots; importe su JSON y '
                          'configure la respuesta como [test_var].\n')
