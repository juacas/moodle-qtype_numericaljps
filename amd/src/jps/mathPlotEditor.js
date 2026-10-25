define([
    'qtype_numericaljps/jps/mathPlotWidgetSafe',
    'qtype_numericaljps/jps/plotFullscreen',
    'qtype_numericaljps/jps/plotFunctionScope',
    'math'
], function(MathPlotWidget, PlotFullscreen, PlotFunctionScope, math) {
    'use strict';

    const shapes = ['circle', 'square', 'triangle', 'cross', 'x', 'sample', 'segment'];
    const lineStyles = ['solid', 'dashed', 'dotted', '.-'];
    const curves = ['linear', 'basis', 'cardinal', 'catmull-rom', 'monotone', 'natural',
        'step', 'step-before', 'step-after'];
    const clone = value => JSON.parse(JSON.stringify(value));
    const defaultMargin = {top: 20, right: 30, bottom: 40, left: 50};
    let activeHelp = null;

    /**
     * Check whether a value is a date recognized by MathPlot.
     * @param {*} value Candidate date string.
     * @returns {boolean} Whether the value is a valid ISO date.
     */
    function isIsoDateValue(value) {
        return typeof value === 'string' &&
            /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(value) &&
            Number.isFinite(Date.parse(value));
    }

    /**
     * Determine whether the plot's horizontal axis uses dates.
     * @param {Object} plot Draft plot definition.
     * @returns {boolean} Whether date controls should be shown for X limits.
     */
    function usesDateXDomain(plot) {
        if (plot.axes && plot.axes.xType === 'date') { return true; }
        const domains = [plot.xDomain, plot.axes && plot.axes.xDomain];
        if (domains.some(domain => Array.isArray(domain) && domain.some(isIsoDateValue))) { return true; }
        return plot.samples.some(sample => {
            if (Array.isArray(sample.x_data) && sample.x_data.some(isIsoDateValue)) { return true; }
            return Array.isArray(sample.points) && sample.points.some(point => isIsoDateValue(point.x));
        });
    }

    /**
     * @param {*} value Candidate plot reference.
     * @returns {boolean} Whether the value is a variable reference.
     */
    function isRef(value) {
        return value && typeof value === 'object' && !Array.isArray(value) &&
            Object.keys(value).length === 1 && typeof value.ref === 'string';
    }

    /**
     * Resolve a reference path in the variable context.
     * @param {string} path Dot separated variable path.
     * @param {Object} vars Output variables.
     * @returns {*} Referenced value, or undefined if absent.
     */
    function resolvePath(path, vars) {
        let value = vars;
        for (const key of path.split('.')) {
            if (!value || typeof value !== 'object' || !Object.prototype.hasOwnProperty.call(value, key)) {
                return undefined;
            }
            value = value[key];
        }
        return value;
    }

    /**
     * Resolve plot references for the live preview without changing the saved definition.
     * @param {*} value Plot value.
     * @param {Object} vars Output variables.
     * @returns {*} Value with references materialized.
     */
    function materialize(value, vars) {
        if (Array.isArray(value)) { return value.map(item => materialize(item, vars)); }
        if (isRef(value)) { return materialize(resolvePath(value.ref, vars), vars); }
        if (value && typeof value === 'object') {
            const result = {};
            Object.keys(value).forEach(key => { result[key] = materialize(value[key], vars); });
            return result;
        }
        return value;
    }

    /**
     * @param {Object} vars Output variables.
     * @returns {Array} Numeric variable names and object paths.
     */
    function numericVariableNames(vars) {
        const names = [];
        /**
         * Collect numeric leaf paths in output variables.
         * @param {*} value Current value.
         * @param {string} prefix Current path.
         * @param {number} depth Current nesting depth.
         */
        function visit(value, prefix, depth) {
            if (depth > 8 || !value || typeof value !== 'object' || Array.isArray(value)) { return; }
            Object.keys(value).forEach(key => {
                if (!prefix && key === 'plotdefs') { return; }
                const path = prefix ? prefix + '.' + key : key;
                if (typeof value[key] === 'number' && Number.isFinite(value[key])) { names.push(path); }
                else { visit(value[key], path, depth + 1); }
            });
        }
        visit(vars, '', 0);
        return names;
    }

    /**
     * Format a date domain value for a local date-time input.
     * @param {number|string|null} value Unix seconds or an ISO date string.
     * @returns {string} Local date-time input value, or an empty string.
     */
    function toLocalDateTimeInput(value) {
        const timestamp = typeof value === 'number' ? value * 1000 :
            isIsoDateValue(value) ? Date.parse(value) : NaN;
        if (!Number.isFinite(timestamp)) { return ''; }
        const date = new Date(timestamp);
        const local = new Date(timestamp - date.getTimezoneOffset() * 60000);
        return local.toISOString().slice(0, 23);
    }

    /**
     * Convert a local date-time input value to an ISO UTC timestamp.
     * @param {string} value Local date-time input value.
     * @returns {string|null} ISO timestamp, or null for an invalid value.
     */
    function fromLocalDateTimeInput(value) {
        const timestamp = new Date(value).getTime();
        return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
    }

    const help = {
        'Etiqueta': 'Nombre de la serie o función que aparece en la leyenda. ' +
            'Las etiquetas individuales de puntos se muestran junto al punto.',
        'Valores X': 'Vector de coordenadas horizontales. Elige un array de output_vars o conserva la serie inline.',
        'Valores Y': 'Vector de coordenadas verticales. Elige un array de output_vars o conserva la serie inline.',
        'Formato de datos': 'Edita pares X/Y como puntos con atributos o como dos vectores. Solo se dibuja el formato activo.',
        'Forma': 'Símbolo o forma con la que se dibuja esta serie.',
        'Color': 'Color del trazo. El deslizador Alfa ajusta su transparencia; también acepta valores CSS.',
        'Relleno': 'Color interior de los puntos o del área cerrada. El deslizador Alfa ajusta su transparencia.',
        'Tamaño': 'Tamaño de los puntos en píxeles.',
        'Grosor': 'Grosor del trazo en píxeles.',
        'Línea': 'Patrón de línea: continua, discontinua, punteada o punto y raya.',
        'Curva': 'Interpolación usada para unir los puntos de una serie de segmentos.',
        'Expresión': 'Expresión matemática en x evaluada por Math.js, por ejemplo sin(x).',
        'Muestras': 'Sin Paso, es el número de puntos. Con Paso, limita el máximo de puntos ' +
            'calculados. El máximo de seguridad es 20000.',
        'Paso': 'Separación exacta entre puntos. Si se define, tiene prioridad sobre Muestras; ' +
            'Muestras solo limita el máximo de puntos.',
        'Ancho': 'Ancho del plot en píxeles o auto para adaptarse al contenedor.',
        'Alto': 'Alto del plot en píxeles o auto para adaptarse al contenedor.',
        'Fondo': 'Color de fondo de la gráfica.',
        'Cuadrícula': 'Muestra u oculta las líneas de la cuadrícula.',
        'Leyenda': 'Muestra las etiquetas de las series y funciones en una caja situada en la posición elegida.',
        'Escala automática X': 'Calcula el encuadre horizontal inicial desde los datos. Desactívala para fijar ' +
            'el encuadre inicial X; los límites siguen restringiendo el zoom y el desplazamiento.',
        'Escala automática Y': 'Calcula el encuadre vertical inicial desde los datos. Desactívala para fijar ' +
            'el encuadre inicial Y; los límites siguen restringiendo el zoom y el desplazamiento.',
        'Proporción 1:1': 'Usa la misma escala visual por unidad en ambos ejes.',
        'Etiquetas de puntos': 'Muestra las etiquetas de los puntos cuando están definidas.',
        'Coordenadas del cursor': 'Muestra las coordenadas bajo el puntero.',
        'Zoom y desplazamiento': 'Rueda: escala Y; Shift+rueda: escala X. Pellizco horizontal: escala X; ' +
            'pellizco vertical: escala Y. Arrastra para desplazar la vista.',
        'Resaltar ejes': 'Destaca las líneas X=0 e Y=0.',
        'Estilo': 'Ejes en el marco o ejes con flechas que cruzan el origen.',
        'Etiqueta X': 'Texto del eje horizontal.',
        'Etiqueta Y': 'Texto del eje vertical.',
        'Fuente': 'Fuente CSS para etiquetas y valores de los ejes.',
        'Color etiquetas': 'Color del texto de etiquetas y valores de los ejes.',
        'Opacidad': 'Opacidad de los ejes resaltados entre 0 y 1.',
        'top': 'Margen superior del área de dibujo en píxeles.',
        'right': 'Margen derecho del área de dibujo en píxeles.',
        'bottom': 'Margen inferior del área de dibujo en píxeles.',
        'left': 'Margen izquierdo del área de dibujo en píxeles.'
    };

    /**
     * @param {string} label Field label.
     */
    function helpMessage(label) {
        if (help[label]) { return help[label]; }
        if (label.startsWith('Límites X') || label.startsWith('Encuadre inicial X')) {
            return 'Límite del eje X; acepta un número o una fecha ISO 8601, por ejemplo 2026-10-19.';
        }
        if (label.startsWith('Límites Y') || label.startsWith('Encuadre inicial Y')) {
            return 'Límite del eje Y. El encuadre inicial fija la vista al abrir; los límites restringen el zoom y desplazamiento.';
        }
        if (label.startsWith('Dominio X')) {
            return 'Intervalo de X donde se evalúa la función; admite valores negativos. ' +
                'Deja ambos extremos vacíos para usar todos los valores visibles.';
        }
        if (label.startsWith('Dominio')) { return 'Intervalo de valores del elemento indicado.'; }
        if (label.startsWith('Paso cuadrícula')) { return 'Separación entre líneas de la cuadrícula en unidades de datos.'; }
        if (label.startsWith('Límites zoom')) { return 'Escala mínima o máxima permitida durante el zoom.'; }
        return 'Configura esta propiedad de MathPlotWidget.';
    }

    /** @returns {void} No parameters. */
    function closeHelp() {
        if (!activeHelp) { return; }
        document.removeEventListener('click', activeHelp.onOutside, true);
        window.removeEventListener('scroll', activeHelp.onScroll, true);
        window.removeEventListener('resize', activeHelp.onScroll);
        activeHelp.popover.remove();
        activeHelp = null;
    }

    /**
     * @param {HTMLElement} button Help button.
     * @param {HTMLElement} popover Help tooltip element.
     */
    function placeHelp(button, popover) {
        const anchor = button.getBoundingClientRect();
        const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
        const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
        const width = Math.min(280, Math.max(120, viewportWidth - 16));
        popover.style.width = width + 'px';
        popover.style.left = Math.max(8, Math.min(anchor.right - width, viewportWidth - width - 8)) + 'px';
        const height = popover.getBoundingClientRect().height;
        let top = anchor.bottom + 6;
        if (top + height > viewportHeight - 8) { top = anchor.top - height - 6; }
        popover.style.top = Math.max(8, Math.min(top, viewportHeight - height - 8)) + 'px';
    }

    /**
     * @param {HTMLElement} row Field container.
     * @param {string} label Field label.
     * @param {string} message Help text.
     */
    function helpButton(row, label, message) {
        const button = element('button', 'jps-math-help', '?');
        button.type = 'button';
        button.title = message || helpMessage(label);
        button.setAttribute('aria-label', 'Ayuda: ' + label);
        button.addEventListener('click', event => {
            event.stopPropagation();
            if (activeHelp && activeHelp.button === button) { closeHelp(); return; }
            closeHelp();
            const popover = element('span', 'jps-math-help-popover', button.title);
            popover.setAttribute('role', 'tooltip');
            document.body.appendChild(popover);
            placeHelp(button, popover);
            const onOutside = outside => {
                if (outside.target !== button && !popover.contains(outside.target)) { closeHelp(); }
            };
            const onScroll = () => closeHelp();
            activeHelp = {button: button, popover: popover, onOutside: onOutside, onScroll: onScroll};
            document.addEventListener('click', onOutside, true);
            window.addEventListener('scroll', onScroll, true);
            window.addEventListener('resize', onScroll);
        });
        row.appendChild(button);
    }

    /**
     * @param {string} tag HTML tag name.
     * @param {string} className CSS class name.
     * @param {string} text Optional element text.
     */
    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) { node.className = className; }
        if (text !== undefined) { node.textContent = text; }
        return node;
    }

    /**
     * @param {HTMLElement} parent Field container.
     * @param {string} label Field label.
     * @param {*} value Initial value.
     * @param {string} kind Input type.
     * @param {Array|null} choices Select options.
     * @param {Function} changed Value change callback.
     */
    function field(parent, label, value, kind, choices, changed) {
        const row = element('div', 'jps-math-field');
        row.appendChild(element('span', '', label));
        let control;
        if (kind === 'select') {
            control = element('select');
            choices.forEach(choice => {
                const option = element('option', '', choice.label || choice);
                option.value = choice.value === undefined ? choice : choice.value;
                control.appendChild(option);
            });
        control.value = value === null || value === undefined ? '' : String(value);
        } else {
            control = element('input');
            control.type = kind === 'boolean' ? 'checkbox' : kind;
            if (kind === 'boolean') { control.checked = Boolean(value); }
        else { control.value = value === null || value === undefined ? '' : String(value); }
            if (kind === 'number') { control.step = 'any'; }
        }
        control.setAttribute('aria-label', label);
        const eventName = kind === 'boolean' || kind === 'select' || kind === 'datetime-local' ? 'change' : 'input';
        control.addEventListener(eventName, () => {
            const next = kind === 'boolean' ? control.checked :
                kind === 'number' ? (control.value === '' ? null : Number(control.value)) : control.value;
            if (kind === 'number' && next !== null && !Number.isFinite(next)) { return; }
            changed(next);
        });
        row.appendChild(control);
        helpButton(row, label);
        parent.appendChild(row);
        return control;
    }

    /**
     * Render an expression input with context-variable suggestions.
     * @param {HTMLElement} parent Parent form element.
     * @param {string} label Accessible and visible field label.
     * @param {string} value Current expression.
     * @param {string[]} names Available scalar variable names.
     * @param {Function} changed Callback for expression changes.
     * @returns {HTMLElement} The input control.
     */
    function expressionField(parent, label, value, names, changed) {
        const row = element('div', 'jps-math-field jps-math-expression-field');
        row.appendChild(element('span', '', label));
        const input = element('input');
        input.type = 'text';
        input.value = value === null || value === undefined ? '' : String(value);
        input.setAttribute('aria-label', label);
        const list = element('datalist');
        list.id = 'jps-math-expression-vars-' + Math.random().toString(36).slice(2);
        names.forEach(name => {
            const option = element('option');
            option.value = name;
            list.appendChild(option);
        });
        input.setAttribute('list', list.id);
        input.addEventListener('input', () => changed(input.value));
        row.append(input, list);
        row.appendChild(element('small', 'jps-math-expression-help',
            'Variables escalares del contexto; x es la variable independiente y pi, e son constantes.'));
        helpButton(row, label);
        parent.appendChild(row);
        return input;
    }

    /**
     * @param {string} value CSS color value.
     */
    function pickerValue(value) {
        if (typeof value !== 'string' || !value.trim()) { return '#000000'; }
        if (/^#[0-9a-f]{6}$/i.test(value)) { return value; }
        if (/^#[0-9a-f]{8}$/i.test(value)) { return value.slice(0, 7); }
        if (/^#[0-9a-f]{3}$/i.test(value)) {
            return '#' + value.slice(1).split('').map(part => part + part).join('');
        }
        if (/^#[0-9a-f]{4}$/i.test(value)) {
            return '#' + value.slice(1, 4).split('').map(part => part + part).join('');
        }
        const probe = element('span');
        probe.style.color = value;
        document.body.appendChild(probe);
        const rgb = window.getComputedStyle(probe).color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        probe.remove();
        return rgb ? '#' + rgb.slice(1, 4).map(number => Number(number).toString(16).padStart(2, '0')).join('') :
            '#000000';
    }

    /**
     * Read the opacity of a CSS color.
     * @param {string} value CSS color.
     * @returns {number} Percentage opacity.
     */
    function alphaValue(value) {
        if (typeof value !== 'string') { return 100; }
        const shortHex = value.trim().match(/^#[0-9a-f]{3}([0-9a-f])$/i);
        if (shortHex) { return Math.round(parseInt(shortHex[1], 16) / 15 * 100); }
        const hex = value.trim().match(/^#[0-9a-f]{6}([0-9a-f]{2})$/i);
        if (hex) { return Math.round(parseInt(hex[1], 16) / 255 * 100); }
        const rgba = value.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\s*\)/i);
        if (rgba) { return Math.round(Math.min(1, Math.max(0, Number(rgba[1]))) * 100); }
        const probe = element('span');
        probe.style.color = value;
        document.body.appendChild(probe);
        const computed = window.getComputedStyle(probe).color.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\s*\)/i);
        probe.remove();
        return computed ? Math.round(Math.min(1, Math.max(0, Number(computed[1]))) * 100) : 100;
    }

    /**
     * @param {HTMLElement} parent Field container.
     * @param {string} label Field label.
     * @param {string} value Initial color.
     * @param {Function} changed Value change callback.
     */
    function colorField(parent, label, value, changed) {
        const row = element('div', 'jps-math-field jps-math-color-field');
        row.appendChild(element('span', '', label));
        const controls = element('div', 'jps-math-color-controls');
        const text = element('input');
        text.type = 'text';
        text.value = value || '';
        text.setAttribute('aria-label', label);
        const picker = element('input');
        picker.type = 'color';
        picker.value = pickerValue(value);
        picker.setAttribute('aria-label', 'Elegir ' + label.toLowerCase());
        const alphaRow = element('div', 'jps-math-alpha-controls');
        const alphaLabel = element('label', '', 'Alfa');
        const alpha = element('input');
        alpha.type = 'range';
        alpha.min = '0';
        alpha.max = '100';
        alpha.step = '1';
        alpha.value = String(alphaValue(value));
        alpha.setAttribute('aria-label', 'Alfa de ' + label.toLowerCase());
        const alphaOutput = element('output', '', alpha.value + '%');
        alphaRow.append(alphaLabel, alpha, alphaOutput);
        /** Apply the RGB picker and alpha slider as a single CSS color. */
        function emitPickerColor() {
            const hex = picker.value;
            const opacity = Number(alpha.value) / 100;
            const channels = [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16));
            text.value = opacity === 1 ? hex : 'rgba(' + channels.join(', ') + ', ' + opacity + ')';
            alphaOutput.textContent = alpha.value + '%';
            changed(text.value);
        }
        text.addEventListener('input', () => {
            picker.value = pickerValue(text.value);
            alpha.value = String(alphaValue(text.value));
            alphaOutput.textContent = alpha.value + '%';
            changed(text.value);
        });
        picker.addEventListener('input', emitPickerColor);
        alpha.addEventListener('input', emitPickerColor);
        controls.append(text, picker, alphaRow);
        row.appendChild(controls);
        helpButton(row, label);
        parent.appendChild(row);
    }

    /**
     * @param {HTMLElement} parent Button container.
     * @param {string} label Button label.
     * @param {Function} action Click handler.
     * @param {string} className Optional CSS class.
     */
    function button(parent, label, action, className) {
        const node = element('button', className || 'jps-math-button', label);
        node.type = 'button';
        node.addEventListener('click', action);
        parent.appendChild(node);
        return node;
    }

    /**
     * @param {HTMLElement} parent Card container.
     * @param {string} title Card title.
     * @param {Function|null} onRemove Optional remove handler.
     */
    function card(parent, title, onRemove) {
        const wrapper = element('section', 'jps-math-card');
        const heading = element('div', 'jps-math-card-heading');
        heading.appendChild(element('strong', '', title));
        if (onRemove) { button(heading, '×', onRemove, 'jps-math-remove').title = 'Eliminar'; }
        wrapper.appendChild(heading);
        parent.appendChild(wrapper);
        return wrapper;
    }

    /**
     * @param {Object} definition Plot definition.
     * @param {Function} onApply Apply callback.
     * @param {Object} options Editor options.
     */
    function open(definition, onApply, options) {
        options = options || {};
        const draft = clone(definition);
        draft.samples = Array.isArray(draft.samples) ? draft.samples : [];
        draft.piecewiseFunctions = Array.isArray(draft.piecewiseFunctions) ? draft.piecewiseFunctions : [];
        draft.axes = draft.axes || {};
        draft.margin = draft.margin || {};
        const bindings = clone(options.bindings || []);
        const outputVars = options.outputVars || {};
        const functionDefinitions = Array.isArray(options.functionDefinitions) ? options.functionDefinitions : [];
        const availableMathFunctions = functionDefinitions.reduce((names, definition) => {
            const match = typeof definition === 'string' && definition.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*\(/);
            if (match && !/^\s*\/\//.test(definition)) { names.push(match[1]); }
            return names;
        }, []);
        const numericNames = numericVariableNames(outputVars);
        const pointNames = Object.keys(outputVars).filter(name => name !== 'plotdefs' &&
            Array.isArray(outputVars[name]) && outputVars[name].length > 0 &&
            outputVars[name].every(point => point && typeof point === 'object' && !Array.isArray(point) &&
                Object.prototype.hasOwnProperty.call(point, 'x') && Object.prototype.hasOwnProperty.call(point, 'y')));
        const inlinePoints = draft.samples.map(sample => Array.isArray(sample.points) ? clone(sample.points) : []);
        const hasInlinePoints = draft.samples.map(sample => Array.isArray(sample.points));
        draft.samples.forEach((sample, index) => {
            ['x_data', 'y_data'].forEach(key => {
                const bound = bindings[index] && bindings[index][key];
                const resolved = bound ? resolvePath(bound, outputVars) : undefined;
                if (Array.isArray(resolved)) {
                    sample[key] = clone(resolved);
                }
            });
        });
        const inlineValues = draft.samples.map(sample => ({
            x_data: clone(Array.isArray(sample.x_data) ? sample.x_data : []),
            y_data: clone(Array.isArray(sample.y_data) ? sample.y_data : [])
        }));
        const sampleModes = draft.samples.map(sample => {
            if (isRef(sample.points)) { return 'points'; }
            return Array.isArray(sample.points) ? 'points' : 'vectors';
        });
        const vectorNames = Object.keys(outputVars).filter(name =>
            /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) && name !== 'plotdefs' &&
            Array.isArray(outputVars[name]) && outputVars[name].every(item =>
                item === null || typeof item === 'number' || typeof item === 'string')
        );

        /**
         * Render a numeric value with a fixed value / output-variable selector.
         * @param {HTMLElement} parent Form container.
         * @param {string} label Field label.
         * @param {Object} owner Object that stores the value.
         * @param {string} key Property name.
         * @param {number|null} index Optional array index.
         * @param {Object} fieldOptions Field options.
         * @returns {Object} Controls for live enable/disable and value updates.
         */
        function numericField(parent, label, owner, key, index, fieldOptions) {
            fieldOptions = fieldOptions || {};
            const row = element('div', 'jps-math-field jps-math-number-ref-field');
            row.appendChild(element('span', '', label));
            let value = index === null ? owner[key] : (owner[key] || [])[index];
            if (fieldOptions.allowAuto && (value === null || value === undefined || value === '')) { value = 'auto'; }
            const refPath = isRef(value) ? value.ref : '';
            const choices = [{label: 'Valor literal', value: ''}];
            if (fieldOptions.allowAuto) { choices.push({label: 'Auto', value: '__auto__'}); }
            numericNames.forEach(name => choices.push({label: name, value: name}));
            if (refPath && !numericNames.includes(refPath)) { choices.push({label: refPath, value: refPath}); }
            const selector = element('select', 'jps-math-number-source');
            choices.forEach(choice => {
                const option = element('option', '', choice.label);
                option.value = choice.value;
                selector.appendChild(option);
            });
            selector.value = refPath || (value === 'auto' ? '__auto__' : '');

            const input = element('input');
            // Literal values may be Math.js expressions using context scalars.
            input.type = 'text';
            input.inputMode = 'decimal';
            if (!fieldOptions.allowAuto) {
                input.autocomplete = 'off';
            }
            const resolved = refPath ? resolvePath(refPath, outputVars) : value;
            let literal = typeof resolved === 'number' && Number.isFinite(resolved) ? resolved :
                typeof resolved === 'string' ? resolved :
                    fieldOptions.defaultValue === undefined ? null : fieldOptions.defaultValue;
            input.value = literal === null ? '' : String(literal);
            input.disabled = Boolean(refPath || value === 'auto');
            input.setAttribute('aria-label', label);
            selector.setAttribute('aria-label', label + ' fuente');

            const store = next => {
                if (index === null) { owner[key] = next; }
                else {
                    owner[key] = owner[key] || [null, null];
                    owner[key][index] = next;
                }
            };
            selector.addEventListener('change', () => {
                const selected = selector.value;
                if (selected === '__auto__') {
                    input.disabled = true;
                    store('auto');
                } else if (selected) {
                    input.disabled = true;
                    const next = resolvePath(selected, outputVars);
                    if (typeof next === 'number' && Number.isFinite(next)) {
                        literal = next;
                        input.value = String(next);
                    }
                    store({ref: selected});
                } else {
                    input.disabled = false;
                    const current = index === null ? owner[key] : owner[key] && owner[key][index];
                    if (isRef(current) || current === 'auto') { store(literal); }
                }
                refreshPreview();
            });
            input.addEventListener('input', () => {
                const raw = input.value.trim();
                let next = null;
                if (fieldOptions.allowAuto && raw.toLowerCase() === 'auto') {
                    next = 'auto';
                } else if (raw !== '') {
                    const scope = PlotFunctionScope.scopeForVariables(outputVars);
                    let evaluated;
                    try {
                        evaluated = math.evaluate(raw, scope);
                    } catch (e) {
                        return;
                    }
                    if (typeof evaluated !== 'number' || !Number.isFinite(evaluated) ||
                            (fieldOptions.maxValue !== undefined && evaluated > fieldOptions.maxValue)) { return; }
                    // Store source expressions so plots use current context values when rendered.
                    next = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw) ? evaluated : raw;
                }
                literal = next;
                store(next);
                if (next === 'auto') { selector.value = '__auto__'; input.disabled = true; }
                refreshPreview();
            });
            row.append(selector, input);
            helpButton(row, label, 'El valor literal acepta expresiones Math.js y variables escalares del contexto, ' +
                'por ejemplo Ac / 2. El selector permite usar una referencia directa.');
            parent.appendChild(row);
            return {
                input: input,
                selector: selector,
                disable: disabled => {
                    input.disabled = disabled || Boolean(selector.value);
                    selector.disabled = disabled;
                },
                setValue: next => {
                    store(next);
                    selector.value = '';
                    input.disabled = selector.disabled;
                    input.value = next === null || next === undefined ? '' : String(next);
                    literal = next;
                }
            };
        }

        /**
         * Group lower and upper controls for a numeric range.
         * @param {HTMLElement} parent Form container.
         * @param {string} title Visible range title.
         * @param {Object} owner Object containing the range array.
         * @param {string} key Range property name.
         * @param {string} rangeId Stable range identifier for styling and tests.
         * @param {Object} options Range control options.
         * @returns {Object[]} Controls for the two endpoints.
         */
        function rangeGroup(parent, title, owner, key, rangeId, options) {
            options = options || {};
            const group = element('div', 'jps-math-range-group');
            group.dataset.range = rangeId;
            group.appendChild(element('strong', 'jps-math-range-title', title));
            const endpoints = element('div', 'jps-math-range-endpoints');
            const controls = ['Desde', 'Hasta'].map((label, index) => {
                const value = (owner[key] || [])[index];
                if (!options.dateDomain || isRef(value)) {
                    return numericField(endpoints, label, owner, key, index, options.numericFieldOptions);
                }
                const input = field(endpoints, label, toLocalDateTimeInput(value), 'datetime-local', null, next => {
                    owner[key] = owner[key] || [null, null];
                    owner[key][index] = next === '' ? null : fromLocalDateTimeInput(next);
                    refreshPreview();
                });
                input.step = '0.001';
                return {
                    input: input,
                    disable: disabled => { input.disabled = disabled; },
                    setValue: next => { input.value = toLocalDateTimeInput(next); }
                };
            });
            group.appendChild(endpoints);
            parent.appendChild(group);
            return controls;
        }

        const overlay = element('div', 'jps-math-editor-overlay');
        const dialog = element('div', 'jps-math-editor-dialog');
        const toolbar = element('div', 'jps-math-toolbar');
        toolbar.appendChild(element('strong', '', 'MathPlot Editor — ' + (definition.name || 'Plot')));
        const actions = element('div', 'jps-math-actions');
        const body = element('div', 'jps-math-body');
        const nav = element('nav', 'jps-math-nav');
        const controls = element('div', 'jps-math-controls');
        const preview = element('div', 'jps-math-preview');
        body.append(nav, controls, preview);
        toolbar.appendChild(actions);
        dialog.append(toolbar, body);
        overlay.appendChild(dialog);
        document.body.appendChild(overlay);

        let widget;
        let initialFrameControls = [];
        let tab = 'samples';
        let validationError = null;
        let previewError = null;
        let resizeFrame = null;
        const error = element('div', 'jps-math-error');
        actions.prepend(error);

        /**
         * Copy the interactive preview extent into the saved initial frame.
         * @param {Object} view Current visible X and Y domains.
         * @returns {void} No return value.
         */
        function updateInitialFrameFromView(view) {
            const isDateX = usesDateXDomain(draft);
            const toFrame = (values, dateAxis) => values.map(value =>
                dateAxis ? new Date(value * 1000).toISOString() : value);
            draft.initialFrame = draft.initialFrame || {};
            draft.initialFrame.xDomain = toFrame(view.xDomain, isDateX);
            draft.initialFrame.yDomain = view.yDomain.slice();
            initialFrameControls.forEach((control, index) => {
                const key = index < 2 ? 'xDomain' : 'yDomain';
                const endpoint = index % 2;
                control.setValue(draft.initialFrame[key][endpoint]);
            });
        }

        /** @returns {void} No parameters. */
        function refreshPreview() {
            error.textContent = validationError || '';
            if (validationError) { return; }
            try {
                const view = Object.assign({}, draft, {
                    width: 'auto', height: 'auto',
                    margin: Object.assign({}, defaultMargin, draft.margin)
                });
                const previewDefinition = materialize(view, outputVars);
                previewDefinition.jpsFunctionDefinitions =
                    PlotFunctionScope.functionDefinitionsForPlot(previewDefinition, functionDefinitions);
                previewDefinition.onViewChange = updateInitialFrameFromView;
                const functionScope = PlotFunctionScope.forPlot(outputVars, previewDefinition, functionDefinitions);
                if (widget) {
                    widget.functionScope = functionScope;
                    widget.update(previewDefinition);
                }
                else {
                    widget = new MathPlotWidget(preview, previewDefinition, functionScope);
                    PlotFullscreen.attach(preview, () => widget.render());
                }
                const functionErrors = widget.functionErrors || [];
                previewError = functionErrors.length ? functionErrors[0] : null;
                error.textContent = previewError || '';
            } catch (ex) {
                previewError = ex.message;
                error.textContent = previewError;
            }
        }

        /** @returns {void} No parameters. */
        function close() {
            closeHelp();
            PlotFullscreen.destroy(preview);
            if (widget && widget._resizeObserver) { widget._resizeObserver.disconnect(); }
            if (resizeFrame !== null && window.cancelAnimationFrame) {
                window.cancelAnimationFrame(resizeFrame);
            }
            document.removeEventListener('keydown', escape);
            overlay.remove();
        }

        /**
         * @param {KeyboardEvent} event Keyboard event.
         */
        function escape(event) {
            if (event.key === 'Escape') {
                event.preventDefault();
                if (activeHelp) { closeHelp(); }
                else { close(); }
            }
        }
        document.addEventListener('keydown', escape);
        button(actions, 'Cancelar', close, 'btn btn-outline-secondary');
        button(actions, 'Aplicar', () => {
            if (validationError || previewError) { error.textContent = validationError || previewError; return; }
            try {
                ['samples', 'piecewiseFunctions', 'axes', 'margin'].forEach(key => {
                    if (!Object.prototype.hasOwnProperty.call(definition, key) &&
                            draft[key] && Object.keys(draft[key]).length === 0) {
                        delete draft[key];
                    }
                });
                onApply(draft, bindings);
                close();
            }
            catch (ex) { error.textContent = ex.message; }
        }, 'btn btn-primary');

        /**
         * @param {Object} object Target object.
         * @param {string} key Property name.
         * @param {*} value New property value.
         */
        function setValue(object, key, value) {
            object[key] = value;
            refreshPreview();
        }

        /**
         * @param {HTMLElement} parent Field container.
         * @param {Object} sample Plot sample.
         * @param {number} index Sample index.
         * @param {string} key Vector property name.
         */
        function vectorField(parent, sample, index, key) {
            const holder = element('div', 'jps-math-vector');
            const current = bindings[index] && bindings[index][key];
            const choices = [{label: 'Serie inline', value: ''}].concat(vectorNames.map(name =>
                ({label: name, value: name})));
            const select = field(holder, key === 'x_data' ? 'Valores X' : 'Valores Y', current || '',
                'select', choices, name => {
                    bindings[index] = bindings[index] || {};
                    validationError = null;
                    if (name) {
                        bindings[index][key] = name;
                        sample[key] = clone(outputVars[name]);
                    } else {
                        delete bindings[index][key];
                        sample[key] = clone(inlineValues[index][key]);
                    }
                    inlineRow.style.display = name ? 'none' : '';
                    inline.value = JSON.stringify(sample[key] || []);
                    refreshPreview();
                });
            if (current && !vectorNames.includes(current)) {
                const option = element('option', '', current);
                option.value = current;
                select.appendChild(option);
                select.value = current;
            }
            const inline = element('input', 'jps-math-inline');
            inline.type = 'text';
            inline.placeholder = '[0, 1, 2]';
            inline.title = 'Array JSON de valores';
            inline.value = JSON.stringify(Array.isArray(sample[key]) ? sample[key] : []);
            inline.addEventListener('change', () => {
                try {
                    const values = JSON.parse(inline.value);
                    if (!Array.isArray(values)) { throw new Error('Se esperaba un array'); }
                    validationError = null;
                    sample[key] = values;
                    inlineValues[index][key] = clone(values);
                    refreshPreview();
                } catch (ex) {
                    validationError = key + ': ' + ex.message;
                    error.textContent = validationError;
                }
            });
            const inlineRow = element('div', 'jps-math-inline-row');
            inlineRow.style.display = current ? 'none' : '';
            inlineRow.appendChild(inline);
            helpButton(inlineRow, key, 'Array JSON de valores inline. Se conserva al cambiar temporalmente a una variable.');
            holder.appendChild(inlineRow);
            parent.appendChild(holder);
        }

        /**
         * @param {HTMLElement} parent Table container.
         * @param {Object} sample Plot sample.
         * @param {number} index Sample index.
         */
        function pointsTable(parent, sample, index) {
            const points = Array.isArray(sample.points) ? sample.points : [];
            const pointChoices = [{label: 'Serie inline', value: ''}].concat(pointNames.map(name =>
                ({label: name, value: name})));
            const pointsRef = isRef(sample.points) ? sample.points.ref : '';
            const pointsSelect = field(parent, 'Serie de puntos', pointsRef, 'select', pointChoices, name => {
                validationError = null;
                if (name) {
                    sample.points = {ref: name};
                } else {
                    const resolved = pointsRef ? resolvePath(pointsRef, outputVars) : undefined;
                    if (!hasInlinePoints[index]) {
                        inlinePoints[index] = Array.isArray(resolved) ? clone(resolved) : [];
                        hasInlinePoints[index] = true;
                    }
                    sample.points = clone(inlinePoints[index]);
                }
                refreshPreview();
                renderControls();
            });
            if (pointsRef && !pointNames.includes(pointsRef)) {
                const option = element('option', '', pointsRef);
                option.value = pointsRef;
                pointsSelect.appendChild(option);
                pointsSelect.value = pointsRef;
            }
            if (pointsRef) { return; }
            const table = element('table', 'jps-math-points');
            const head = element('tr');
            ['X', 'Y', 'Etiqueta', 'Atributos', ''].forEach(text => {
                const cell = element('th', '', text);
                if (text) {
                    const message = text === 'Etiqueta' ? 'Nombre opcional del punto.' :
                        text === 'Atributos' ? 'Objeto JSON con atributos adicionales del punto.' :
                            'Coordenada ' + text + ' del punto.';
                    helpButton(cell, text, message);
                }
                head.appendChild(cell);
            });
            table.appendChild(head);
            points.forEach((point, index) => {
                const row = element('tr');
                ['x', 'y', 'label'].forEach(key => {
                    const cell = element('td');
                    if (key === 'label') {
                        const input = element('input');
                        input.type = 'text';
                        input.value = point[key] === null || point[key] === undefined ? '' : String(point[key]);
                        input.addEventListener('input', () => {
                            point[key] = input.value;
                            refreshPreview();
                        });
                        cell.appendChild(input);
                    } else {
                        numericField(cell, key.toUpperCase(), point, key, null, {allowNegative: true});
                    }
                    row.appendChild(cell);
                });
                const attributesCell = element('td');
                const attributes = element('input', 'jps-math-point-attributes');
                attributes.type = 'text';
                attributes.setAttribute('aria-label', 'Atributos del punto ' + (index + 1));
                attributes.placeholder = '{"color":"red"}';
                attributes.value = JSON.stringify(Object.fromEntries(Object.entries(point).filter(([key]) =>
                    !['x', 'y', 'label'].includes(key))));
                attributes.addEventListener('change', () => {
                    try {
                        const next = JSON.parse(attributes.value);
                        if (!next || Array.isArray(next) || typeof next !== 'object' ||
                                ['x', 'y', 'label', '__proto__', 'constructor', 'prototype'].some(key =>
                                    Object.prototype.hasOwnProperty.call(next, key))) {
                            throw new Error('Se esperaba un objeto JSON sin x, y ni label');
                        }
                        Object.keys(point).filter(key => !['x', 'y', 'label'].includes(key)).forEach(key => delete point[key]);
                        Object.assign(point, next);
                        validationError = null;
                        refreshPreview();
                    } catch (ex) {
                        validationError = 'Atributos del punto ' + (index + 1) + ': ' + ex.message;
                        error.textContent = validationError;
                    }
                });
                attributesCell.appendChild(attributes);
                row.appendChild(attributesCell);
                const remove = element('td');
                button(remove, '×', () => { points.splice(index, 1); renderControls(); }, 'jps-math-remove');
                row.appendChild(remove);
                table.appendChild(row);
            });
            const scroll = element('div', 'jps-math-points-scroll');
            scroll.appendChild(table);
            parent.appendChild(scroll);
            button(parent, '+ Punto', () => {
                sample.points = points;
                points.push({x: 0, y: 0});
                inlinePoints[index] = points;
                hasInlinePoints[index] = true;
                renderControls();
            });
        }

        /**
         * Ask how to handle data in the other representation before switching tabs.
         * @param {string} sourceLabel Existing data format label.
         * @param {Function} choose Callback receiving transform, ignore, or cancel.
         */
        function confirmFormatChange(sourceLabel, choose) {
            const overlay = element('div', 'jps-math-format-warning-overlay');
            const dialog = element('section', 'jps-math-format-warning');
            dialog.setAttribute('role', 'dialog');
            dialog.setAttribute('aria-modal', 'true');
            const heading = element('h2', '', 'Hay datos en ' + sourceLabel);
            const text = 'La serie solo puede usar un formato de datos. Puedes transformar los datos al formato ' +
                'de la pestaña seleccionada o descartar los datos de ' + sourceLabel + '.';
            const message = element('p', '', text);
            const actions = element('div', 'jps-math-format-warning-actions');
            const previous = document.activeElement;
            let settled = false;
            const finish = action => {
                if (settled) { return; }
                settled = true;
                document.removeEventListener('keydown', onKeyDown, true);
                overlay.remove();
                if (previous && previous.focus) { previous.focus(); }
                choose(action);
            };
            const onKeyDown = event => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    finish('cancel');
                }
            };
            button(actions, 'Cancelar', () => finish('cancel'), 'btn btn-outline-secondary');
            button(actions, 'Transformar los datos', () => finish('transform'), 'btn btn-primary');
            const ignoredFormat = sourceLabel === 'Puntos X/Y' ? 'puntos' : 'arrays X/Y';
            button(actions, 'Ignorar ' + ignoredFormat, () => finish('ignore'), 'btn btn-secondary');
            dialog.append(heading, message, actions);
            overlay.appendChild(dialog);
            overlay.addEventListener('click', event => {
                if (event.target === overlay) { finish('cancel'); }
            });
            document.addEventListener('keydown', onKeyDown, true);
            document.body.appendChild(overlay);
            actions.querySelector('button').focus();
        }

        /**
         * Change the active data representation, converting or discarding the other data when needed.
         * @param {object} sample Series definition.
         * @param {number} index Series index.
         * @param {string} mode Target representation.
         * @param {Function} onCancel Optional cancel callback.
         */
        function switchSampleMode(sample, index, mode, onCancel) {
            const targetPoints = mode === 'points';
            const pointValue = sample.points;
            const resolvedPoints = isRef(pointValue) ? resolvePath(pointValue.ref, outputVars) : pointValue;
            const points = Array.isArray(resolvedPoints) ? resolvedPoints : [];
            const xValues = Array.isArray(sample.x_data) ? sample.x_data : [];
            const yValues = Array.isArray(sample.y_data) ? sample.y_data : [];
            const hasPoints = isRef(pointValue) || (Array.isArray(pointValue) && pointValue.length > 0);
            const hasVectors = xValues.length > 0 || yValues.length > 0 ||
                Boolean(bindings[index] && (bindings[index].x_data || bindings[index].y_data));
            const sourceHasData = targetPoints ? hasVectors : hasPoints;
            const sourceLabel = targetPoints ? 'Arrays X/Y' : 'Puntos X/Y';

            const applySwitch = action => {
                if (targetPoints) {
                    if (action === 'transform') {
                        sample.points = Array.from({length: Math.min(xValues.length, yValues.length)}, (_, i) =>
                            ({x: xValues[i], y: yValues[i]}));
                        inlinePoints[index] = clone(sample.points);
                        hasInlinePoints[index] = true;
                    } else if (action === 'ignore') {
                        if (Array.isArray(pointValue)) {
                            sample.points = pointValue;
                            inlinePoints[index] = clone(pointValue);
                            hasInlinePoints[index] = true;
                        } else if (!isRef(pointValue)) {
                            sample.points = [];
                            inlinePoints[index] = [];
                            hasInlinePoints[index] = true;
                        }
                    } else if (!hasPoints) {
                        sample.points = [];
                        inlinePoints[index] = [];
                        hasInlinePoints[index] = true;
                    }
                    delete sample.x_data;
                    delete sample.y_data;
                    bindings[index] = {};
                } else {
                    if (action === 'transform') {
                        sample.x_data = points.map(point => point && point.x);
                        sample.y_data = points.map(point => point && point.y);
                    } else if (action === 'ignore') {
                        sample.x_data = Array.isArray(sample.x_data) ? sample.x_data : [];
                        sample.y_data = Array.isArray(sample.y_data) ? sample.y_data : [];
                    } else if (!hasVectors) {
                        sample.x_data = [];
                        sample.y_data = [];
                    }
                    inlineValues[index] = {x_data: clone(sample.x_data), y_data: clone(sample.y_data)};
                    delete sample.points;
                    if (action === 'transform') { bindings[index] = {}; }
                }
                sampleModes[index] = mode;
                validationError = null;
                renderControls();
            };

            if (sampleModes[index] === mode && !sourceHasData) { return; }
            if (sourceHasData) {
                confirmFormatChange(sourceLabel, action => {
                    if (action !== 'cancel') { applySwitch(action); }
                    else if (onCancel) { onCancel(); }
                });
            } else {
                applySwitch('switch');
            }
        }

        /** @returns {void} No parameters. */
        function renderSamples() {
            button(controls, '+ Serie', () => {
                draft.samples.push({label: 'Serie ' + (draft.samples.length + 1),
                    x_data: [0, 1, 2], y_data: [0, 1, 4], style: {shape: 'segment', color: '#2176bd'}});
                bindings.push({});
                inlineValues.push({x_data: [0, 1, 2], y_data: [0, 1, 4]});
                sampleModes.push('vectors');
                inlinePoints.push([]);
                hasInlinePoints.push(false);
                renderControls();
            }, 'jps-math-add');
            draft.samples.forEach((sample, index) => {
                sample.style = sample.style || {};
                const panel = card(controls, sample.label || 'Serie ' + (index + 1), () => {
                    draft.samples.splice(index, 1);
                    bindings.splice(index, 1);
                    inlineValues.splice(index, 1);
                    sampleModes.splice(index, 1);
                    inlinePoints.splice(index, 1);
                    hasInlinePoints.splice(index, 1);
                    renderControls();
                });
                field(panel, 'Etiqueta', sample.label, 'text', null, value => setValue(sample, 'label', value));
                const dataControls = element('div', 'jps-math-series-data');
                const hasPointData = isRef(sample.points) ||
                    (Array.isArray(sample.points) && sample.points.length > 0);
                const hasVectorData = (Array.isArray(sample.x_data) && sample.x_data.length > 0) ||
                    (Array.isArray(sample.y_data) && sample.y_data.length > 0) ||
                    Boolean(bindings[index] && (bindings[index].x_data || bindings[index].y_data));
                if (hasPointData && hasVectorData) {
                    dataControls.appendChild(element('small', 'jps-math-series-note',
                        'Esta serie contiene datos en Puntos X/Y y Arrays X/Y. Al cambiar de formato, elige cómo resolverlos.'));
                }
                const tabs = element('div', 'jps-math-series-tabs');
                tabs.setAttribute('role', 'tablist');
                [['points', 'Puntos XY'], ['vectors', 'Arrays X/Y']].forEach(([mode, label]) => {
                    const tabButton = button(tabs, label, () => switchSampleMode(sample, index, mode),
                        'jps-math-series-tab' + (sampleModes[index] === mode ? ' active' : ''));
                    tabButton.setAttribute('role', 'tab');
                    tabButton.setAttribute('aria-selected', sampleModes[index] === mode ? 'true' : 'false');
                    tabButton.title = help['Formato de datos'];
                });
                helpButton(tabs, 'Formato de datos');
                dataControls.appendChild(tabs);
                if (sampleModes[index] === 'points') {
                    pointsTable(dataControls, sample, index);
                } else {
                    vectorField(dataControls, sample, index, 'x_data');
                    vectorField(dataControls, sample, index, 'y_data');
                }
                dataControls.addEventListener('focusin', event => {
                    if (event.target.closest('.jps-math-series-tabs, .jps-math-help')) { return; }
                    const hasPointData = isRef(sample.points) ||
                        (Array.isArray(sample.points) && sample.points.length > 0);
                    const hasVectorData = (Array.isArray(sample.x_data) && sample.x_data.length > 0) ||
                        (Array.isArray(sample.y_data) && sample.y_data.length > 0) ||
                        Boolean(bindings[index] && (bindings[index].x_data || bindings[index].y_data));
                    const hasOtherData = sampleModes[index] === 'points' ? hasVectorData : hasPointData;
                    if (hasOtherData) {
                        const focusedControl = event.target;
                        switchSampleMode(sample, index, sampleModes[index], () => focusedControl.blur());
                    }
                });
                panel.appendChild(dataControls);
                const style = sample.style;
                field(panel, 'Forma', style.shape || 'circle', 'select', shapes,
                    value => setValue(style, 'shape', value));
                colorField(panel, 'Color', style.color || '#2176bd',
                    value => setValue(style, 'color', value));
                colorField(panel, 'Relleno', style.fill || '',
                    value => setValue(style, 'fill', value));
                numericField(panel, 'Tamaño', style, 'size', null, {defaultValue: 5});
                numericField(panel, 'Grosor', style, 'width', null, {defaultValue: 2});
                field(panel, 'Línea', style.lineStyle || 'solid', 'select', lineStyles,
                    value => setValue(style, 'lineStyle', value));
                field(panel, 'Curva', style.curveType || 'linear', 'select', curves,
                    value => setValue(style, 'curveType', value));
            });
        }

        /** @returns {void} No parameters. */
        function renderFunctions() {
            button(controls, 'Definiciones', () => showFunctionDefinitions(), 'jps-math-definitions-button');
            button(controls, '+ Función', () => {
                draft.piecewiseFunctions.push({expr: 'sin(x)', domain: [-5, 5], samples: 100,
                    color: '#2176bd', width: 2, lineStyle: 'solid'});
                renderControls();
            }, 'jps-math-add');
            draft.piecewiseFunctions.forEach((fn, index) => {
                fn.domain = Array.isArray(fn.domain) ? fn.domain : [-5, 5];
                const panel = card(controls, fn.label || 'Función ' + (index + 1), () => {
                    draft.piecewiseFunctions.splice(index, 1); renderControls();
                });
                expressionField(panel, 'Expresión', fn.expr,
                    [...new Set([...PlotFunctionScope.variableNames(outputVars), ...availableMathFunctions])],
                    value => setValue(fn, 'expr', value));
                field(panel, 'Etiqueta', fn.label, 'text', null, value => setValue(fn, 'label', value));
                rangeGroup(panel, 'Dominio X', fn, 'domain', 'function-x-domain', {
                    numericFieldOptions: {allowNegative: true}
                });
                const sampling = element('div', 'jps-math-sampling-group');
                numericField(sampling, 'Paso', fn, 'step', null);
                numericField(sampling, 'Muestras', fn, 'samples', null,
                    {defaultValue: 100, maxValue: 20000});
                panel.appendChild(sampling);
                colorField(panel, 'Color', fn.color || '#2176bd',
                    value => setValue(fn, 'color', value));
                numericField(panel, 'Grosor', fn, 'width', null, {defaultValue: 2});
                field(panel, 'Línea', fn.lineStyle || 'solid', 'select', lineStyles,
                    value => setValue(fn, 'lineStyle', value));
            });
        }

        /** Show generated Math.js functions in a separate dialog. */
        function showFunctionDefinitions() {
            const backdrop = element('div', 'jps-math-function-dialog-overlay');
            const panel = element('section', 'jps-math-function-dialog');
            panel.setAttribute('role', 'dialog');
            panel.setAttribute('aria-modal', 'true');
            const heading = element('h2', '', 'Definiciones disponibles');
            const description = element('p', '', functionDefinitions.length ?
                'Puedes llamar estas funciones desde la expresión de cada plot.' :
                'No hay funciones JPScript convertibles disponibles para este plot.');
            const source = element('textarea', 'form-control');
            source.readOnly = true;
            source.rows = Math.min(18, Math.max(5, functionDefinitions.length * 2));
            source.setAttribute('aria-label', 'Definiciones Math.js');
            source.value = functionDefinitions.length ? functionDefinitions.join('\n') : '';
            const close = button(panel, 'Cerrar', () => {
                document.removeEventListener('keydown', onKeydown);
                backdrop.remove();
            }, 'jps-math-button');
            /**
             * Close the dialog on Escape.
             * @param {KeyboardEvent} event Keyboard event.
             */
            function onKeydown(event) {
                if (event.key === 'Escape' && backdrop.isConnected) { close.click(); }
            }
            panel.prepend(heading, description, source);
            backdrop.appendChild(panel);
            backdrop.addEventListener('click', event => {
                if (event.target === backdrop) { close.click(); }
            });
            document.addEventListener('keydown', onKeydown);
            document.body.appendChild(backdrop);
            close.focus();
        }

        /** @returns {void} No parameters. */
        function renderStyle() {
            const view = card(controls, 'Vista');
            numericField(view, 'Ancho', draft, 'width', null, {allowAuto: true});
            numericField(view, 'Alto', draft, 'height', null, {allowAuto: true});
            field(view, 'Fondo', draft.backgroundColor || '#ffffff', 'text', null,
                value => setValue(draft, 'backgroundColor', value));
            field(view, 'Cuadrícula', draft.showGrid === null || draft.showGrid === undefined ? true : draft.showGrid,
                'boolean', null, value => setValue(draft, 'showGrid', value));
            field(view, 'Leyenda', draft.legendPosition || 'none', 'select', [
                {value: 'none', label: 'Ninguna'},
                {value: 'footer', label: 'Footer'},
                {value: 'header', label: 'Header'},
                {value: 'top-right', label: 'Arriba a la derecha'}
            ], value => setValue(draft, 'legendPosition', value));
            [['forceAspectRatio', 'Proporción 1:1'],
                ['showPointLabels', 'Etiquetas de puntos'],
                ['showCursorReadout', 'Coordenadas del cursor'], ['enableZoomPan', 'Zoom y desplazamiento'],
                ['highlightAxes', 'Resaltar ejes']].forEach(([key, label]) =>
                field(view, label, draft[key], 'boolean', null, value => setValue(draft, key, value)));
            const domains = card(view, 'Escala y encuadre');
            const legacyXDomain = Array.isArray(draft.xDomain) ? draft.xDomain :
                Array.isArray(draft.axes.xDomain) ? draft.axes.xDomain : [-5, 5];
            const legacyYDomain = Array.isArray(draft.yDomain) ? draft.yDomain :
                Array.isArray(draft.axes.yDomain) ? draft.axes.yDomain : [-5, 5];
            draft.initialFrame = draft.initialFrame || {
                xDomain: clone(legacyXDomain),
                yDomain: clone(legacyYDomain)
            };
            const frameControls = {x: [], y: []};
            let autoScaleX = draft.autoScaleX === undefined ? Boolean(draft.autoScale) : Boolean(draft.autoScaleX);
            let autoScaleY = draft.autoScaleY === undefined ? Boolean(draft.autoScale) : Boolean(draft.autoScaleY);
            const updateFrameControls = () => {
                frameControls.x.forEach(control => control.disable(autoScaleX));
                frameControls.y.forEach(control => control.disable(autoScaleY));
            };
            const setAutoScale = (axis, value) => {
                const key = axis === 'x' ? 'xDomain' : 'yDomain';
                if (!value && widget && Array.isArray(widget[axis === 'x' ? 'currentXDomain' : 'currentYDomain'])) {
                    const visibleDomain = widget[axis === 'x' ? 'currentXDomain' : 'currentYDomain'];
                    const dateDomain = axis === 'x' && usesDateXDomain(draft);
                    draft.initialFrame[key] = visibleDomain.map(endpoint =>
                        dateDomain ? new Date(endpoint * 1000).toISOString() : endpoint);
                    const controlsForAxis = frameControls[axis];
                    controlsForAxis.forEach((control, index) => control.setValue(draft.initialFrame[key][index]));
                }
                if (axis === 'x') {
                    autoScaleX = value;
                    setValue(draft, 'autoScaleX', value);
                } else {
                    autoScaleY = value;
                    setValue(draft, 'autoScaleY', value);
                }
                updateFrameControls();
            };
            field(domains, 'Escala automática X', autoScaleX, 'boolean', null, value => {
                setAutoScale('x', value);
            });
            field(domains, 'Escala automática Y', autoScaleY, 'boolean', null, value => {
                setAutoScale('y', value);
            });
            const dateDomain = usesDateXDomain(draft);
            frameControls.x.push(...rangeGroup(domains, 'Encuadre inicial X', draft.initialFrame, 'xDomain',
                'initial-frame-x', {dateDomain: dateDomain, numericFieldOptions: {allowNegative: true}}));
            frameControls.y.push(...rangeGroup(domains, 'Encuadre inicial Y', draft.initialFrame, 'yDomain',
                'initial-frame-y', {numericFieldOptions: {allowNegative: true}}));
            initialFrameControls = [...frameControls.x, ...frameControls.y];
            updateFrameControls();
            const grid = card(controls, 'Cuadrícula y zoom');
            rangeGroup(grid, 'Límites X', draft, 'xDomain', 'limits-x', {
                dateDomain: dateDomain, numericFieldOptions: {allowNegative: true}
            });
            rangeGroup(grid, 'Límites Y', draft, 'yDomain', 'limits-y', {
                numericFieldOptions: {allowNegative: true}
            });
            const tickGroup = element('div', 'jps-math-range-group');
            tickGroup.appendChild(element('strong', 'jps-math-range-title', 'Paso cuadrícula'));
            const tickEndpoints = element('div', 'jps-math-range-endpoints');
            numericField(tickEndpoints, 'X', draft, 'gridTickSize', 0);
            numericField(tickEndpoints, 'Y', draft, 'gridTickSize', 1);
            grid.appendChild(tickGroup);
            tickGroup.appendChild(tickEndpoints);
            rangeGroup(grid, 'Límites de zoom', draft, 'zoomScaleExtent', 'zoom-scale');
            const axes = card(controls, 'Ejes');
            field(axes, 'Estilo', draft.axes.style || 'frame', 'select', ['frame', 'arrow'],
                value => setValue(draft.axes, 'style', value));
            [['xLabel', 'Etiqueta X'], ['yLabel', 'Etiqueta Y'], ['font', 'Fuente'],
                ['labelColor', 'Color etiquetas']].forEach(([key, label]) =>
                field(axes, label, draft.axes[key], 'text', null, value => setValue(draft.axes, key, value)));
            field(axes, 'Color', draft.axes.color || '#000000', 'text', null,
                value => setValue(draft.axes, 'color', value));
            numericField(axes, 'Grosor', draft.axes, 'width', null, {defaultValue: 1});
            field(axes, 'Línea', draft.axes.lineStyle || 'solid', 'select', lineStyles,
                value => setValue(draft.axes, 'lineStyle', value));
            const highlight = card(controls, 'Ejes resaltados');
            field(highlight, 'Color', draft.highlightAxesColor || '#000000', 'text', null,
                value => setValue(draft, 'highlightAxesColor', value));
            numericField(highlight, 'Grosor', draft, 'highlightAxesWidth', null, {defaultValue: 2});
            numericField(highlight, 'Opacidad', draft, 'highlightAxesOpacity', null, {defaultValue: 1});
            const margins = card(controls, 'Márgenes');
            ['top', 'right', 'bottom', 'left'].forEach(side =>
                numericField(margins, side, draft.margin, side, null));
        }

        /** @returns {void} No parameters. */
        function renderControls() {
            closeHelp();
            nav.replaceChildren();
            controls.replaceChildren();
            [['samples', 'Series'], ['functions', 'Funciones'], ['style', 'Estilo y ejes']].forEach(([id, label]) =>
                button(nav, label, () => { tab = id; renderControls(); },
                    'jps-math-nav-button' + (tab === id ? ' active' : '')));
            if (tab === 'samples') { renderSamples(); }
            else if (tab === 'functions') { renderFunctions(); }
            else { renderStyle(); }
            refreshPreview();
        }

        renderControls();
        if (window.requestAnimationFrame) {
            resizeFrame = window.requestAnimationFrame(() => {
                resizeFrame = null;
                if (widget) { widget.resize(); }
            });
        }
        return {close: close};
    }

    return {open: open};
});
