/** Moodle translations for text shared by the plot editors. */
define([], function() {
    'use strict';

    const keys = {
        'Series': 'series', 'Funciones': 'functions', 'Estilo y ejes': 'styleaxes',
        'Etiqueta': 'label', 'Valores X': 'xvalues', 'Valores Y': 'yvalues',
        'Formato de datos': 'dataformat', 'Forma': 'shape', 'Color': 'color', 'Relleno': 'fill',
        'Tamaño': 'size', 'Grosor': 'width', 'Línea': 'line', 'Curva': 'curve',
        'Expresión': 'expression', 'Muestras': 'samples', 'Paso': 'step', 'Ancho': 'widthplot',
        'Alto': 'heightplot', 'Fondo': 'background', 'Cuadrícula': 'grid', 'Leyenda': 'legend',
        'Ninguna': 'none', 'Footer': 'footer', 'Header': 'header', 'Arriba a la derecha': 'topright',
        'Proporción 1:1': 'aspectratio', 'Etiquetas de puntos': 'pointlabels',
        'Coordenadas del cursor': 'cursorreadout', 'Zoom y desplazamiento': 'zoompan',
        'Resaltar ejes': 'highlightaxes', 'Escala automática X': 'autoscalex',
        'Escala automática Y': 'autoscaley', 'Etiqueta X': 'xlabel', 'Etiqueta Y': 'ylabel',
        'Fuente': 'font', 'Color etiquetas': 'labelcolor', 'Opacidad': 'opacity',
        'Vista': 'view', 'Escala y encuadre': 'scaleview', 'Cuadrícula y zoom': 'gridzoom',
        'Ejes': 'axes', 'Ejes resaltados': 'highlightedaxes', 'Márgenes': 'margins',
        'Dominio X': 'domainx', 'Dominio Y': 'domainy', 'Límites X': 'limitsx', 'Límites Y': 'limitsy',
        'Límites de zoom': 'zoomlimits', 'Paso cuadrícula': 'gridstep',
        'Serie inline': 'inlineseries', 'Serie de puntos': 'pointseries', 'Puntos XY': 'xypoints',
        'Arrays X/Y': 'xyarrays', 'Punto': 'point', 'Atributos': 'attributes',
        'Definiciones': 'definitions', 'Definiciones disponibles': 'availabledefinitions',
        'Cerrar': 'close', 'Cancelar': 'cancel', 'Aplicar': 'apply', 'Desde': 'from', 'Hasta': 'to',
        'URL externo': 'externalurl', 'Página externa': 'externalpage', 'Parámetros de URL': 'urlparams',
        'Clave / valor': 'keyvalue', 'Objeto': 'object', 'Título': 'title', 'Proporción': 'ratio',
        'URL': 'url', 'Valor literal': 'literalvalue', 'URL literal': 'literalurl',
        'Origen del objeto': 'objectsource', 'Objeto inline': 'inlineobject',
        'Objeto actual': 'currentobject', 'Valor actual': 'currentvalue',
        'Variable no disponible': 'unavailablevariable', 'Parámetro': 'parameter',
        'Parámetro de consulta': 'queryparameter', 'Editar': 'edit', 'Eliminar': 'delete',
        'Delete': 'delete', 'Plot': 'plot', 'Valor': 'value', 'Objeto JSON': 'jsonobject',
        '+ Parámetro': 'addparameter', 'Copiar encuadre actual': 'copycurrentframe',
        'Transformar los datos': 'transformdata', 'Se esperaba un array': 'invalidarray',
        'MathPlot Editor': 'matheditortitle',
        'Elige un valor literal o una variable final de outputvars.': 'help_value_source',
        'Selecciona una variable objeto de outputvars o edita un objeto JSON inline.': 'help_object_source',
        'Objeto JSON cuyas propiedades se convierten en parámetros de consulta.': 'help_object_params',
        'Dirección HTTP o HTTPS de la página.': 'help_page_url',
        'Texto que se añadirá a la URL.': 'help_query_value',
        'Alfa': 'alpha', 'Selecciona una variable': 'selectvariable',
        'Editor de URL externo': 'urleditortitle', 'Eliminar parámetro': 'deleteparameter',
        'Puedes llamar estas funciones desde la expresión de cada plot.': 'functiondefinitionshint',
        'No hay funciones JPScript convertibles disponibles para este plot.': 'nofunctiondefinitions',
        'Ayuda': 'help', 'Auto': 'auto', 'frame': 'frame', 'arrow': 'arrow',
        'solid': 'solid', 'dashed': 'dashed', 'dotted': 'dotted', 'linear': 'linear',
        'basis': 'basis', 'cardinal': 'cardinal', 'monotone': 'monotone', 'natural': 'natural',
        'step': 'step', 'step-before': 'stepbefore', 'step-after': 'stepafter',
        'circle': 'circle', 'square': 'square', 'triangle': 'triangle', 'cross': 'cross',
        'sample': 'sample', 'segment': 'segment', 'x': 'crossx', 'top': 'margintop',
        'right': 'marginright', 'bottom': 'marginbottom', 'left': 'marginleft'
    };

    /**
     * Translate editor UI text through Moodle's loaded language strings.
     * @param {string} value Source phrase to translate.
     * @returns {string} Localized phrase, or the original phrase if unmapped.
     */
    function text(value) {
        if (typeof value !== 'string' || !window.M || !M.util || !M.util.get_string) {
            return value;
        }
        if (/^Serie \d+$/.test(value)) {
            return M.util.get_string('jpside_editor_seriesnumber', 'qtype_numericaljps', value.slice(6));
        }
        if (/^Función \d+$/.test(value)) {
            return M.util.get_string('jpside_editor_functionnumber', 'qtype_numericaljps', value.slice(8));
        }
        if (!keys[value]) { return value; }
        return M.util.get_string('jpside_editor_' + keys[value], 'qtype_numericaljps');
    }

    /**
     * Read one localized editor string by its suffix.
     * @param {string} key Language string suffix.
     * @param {*} params Optional interpolation data.
     * @returns {string} Localized string.
     */
    function get(key, params) {
        return M.util.get_string('jpside_editor_' + key, 'qtype_numericaljps', params);
    }

    return {text: text, get: get};
});
