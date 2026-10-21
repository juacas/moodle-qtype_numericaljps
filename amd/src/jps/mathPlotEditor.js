define([
    'qtype_numericaljps/jps/mathPlotWidgetSafe',
    'qtype_numericaljps/jps/plotFullscreen'
], function(MathPlotWidget, PlotFullscreen) {
    'use strict';

    const shapes = ['circle', 'square', 'triangle', 'cross', 'x', 'sample', 'segment'];
    const lineStyles = ['solid', 'dashed', 'dotted', '.-'];
    const curves = ['linear', 'basis', 'cardinal', 'catmull-rom', 'monotone', 'natural',
        'step', 'step-before', 'step-after'];
    const clone = value => JSON.parse(JSON.stringify(value));
    const defaultMargin = {top: 20, right: 30, bottom: 40, left: 50};
    let activeHelp = null;
    const help = {
        'Etiqueta': 'Nombre de la serie, función o punto que aparece en la gráfica.',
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
        'Muestras': 'Sin Paso, es el número de puntos. Con Paso, limita el máximo de puntos calculados.',
        'Paso': 'Separación exacta entre puntos. Si se define, tiene prioridad sobre Muestras; Muestras solo limita el máximo de puntos.',
        'Ancho': 'Ancho del plot en píxeles o auto para adaptarse al contenedor.',
        'Alto': 'Alto del plot en píxeles o auto para adaptarse al contenedor.',
        'Fondo': 'Color de fondo de la gráfica.',
        'Cuadrícula': 'Muestra u oculta las líneas de la cuadrícula.',
        'Escala automática': 'Calcula los límites de los ejes a partir de los datos.',
        'Proporción 1:1': 'Usa la misma escala visual por unidad en ambos ejes.',
        'Etiquetas de puntos': 'Muestra las etiquetas de los puntos cuando están definidas.',
        'Coordenadas del cursor': 'Muestra las coordenadas bajo el puntero.',
        'Zoom y desplazamiento': 'Permite ampliar y desplazar la gráfica con el ratón.',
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

    function helpMessage(label) {
        if (help[label]) { return help[label]; }
        if (label.startsWith('Dominio')) { return 'Límite del intervalo visible o calculado en el eje indicado.'; }
        if (label.startsWith('Paso cuadrícula')) { return 'Separación entre líneas de la cuadrícula en unidades de datos.'; }
        if (label.startsWith('Límites zoom')) { return 'Escala mínima o máxima permitida durante el zoom.'; }
        return 'Configura esta propiedad de MathPlotWidget.';
    }

    function closeHelp() {
        if (!activeHelp) { return; }
        document.removeEventListener('click', activeHelp.onOutside, true);
        window.removeEventListener('scroll', activeHelp.onScroll, true);
        window.removeEventListener('resize', activeHelp.onScroll);
        activeHelp.popover.remove();
        activeHelp = null;
    }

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

    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) { node.className = className; }
        if (text !== undefined) { node.textContent = text; }
        return node;
    }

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
            control.value = value == null ? '' : String(value);
        } else {
            control = element('input');
            control.type = kind === 'boolean' ? 'checkbox' : kind;
            if (kind === 'boolean') { control.checked = Boolean(value); }
            else { control.value = value == null ? '' : String(value); }
            if (kind === 'number') { control.step = 'any'; }
        }
        control.setAttribute('aria-label', label);
        control.addEventListener(kind === 'boolean' || kind === 'select' ? 'change' : 'input', () => {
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

    function button(parent, label, action, className) {
        const node = element('button', className || 'jps-math-button', label);
        node.type = 'button';
        node.addEventListener('click', action);
        parent.appendChild(node);
        return node;
    }

    function card(parent, title, onRemove) {
        const wrapper = element('section', 'jps-math-card');
        const heading = element('div', 'jps-math-card-heading');
        heading.appendChild(element('strong', '', title));
        if (onRemove) { button(heading, '×', onRemove, 'jps-math-remove').title = 'Eliminar'; }
        wrapper.appendChild(heading);
        parent.appendChild(wrapper);
        return wrapper;
    }

    function open(definition, onApply, options) {
        options = options || {};
        const draft = clone(definition);
        draft.samples = Array.isArray(draft.samples) ? draft.samples : [];
        draft.piecewiseFunctions = Array.isArray(draft.piecewiseFunctions) ? draft.piecewiseFunctions : [];
        draft.axes = draft.axes || {};
        draft.margin = draft.margin || {};
        const bindings = clone(options.bindings || []);
        const inlineValues = draft.samples.map(sample => ({
            x_data: clone(Array.isArray(sample.x_data) ? sample.x_data : []),
            y_data: clone(Array.isArray(sample.y_data) ? sample.y_data : [])
        }));
        const sampleModes = draft.samples.map(sample => {
            if (Array.isArray(sample.points) && (Array.isArray(sample.x_data) || Array.isArray(sample.y_data))) {
                return 'both';
            }
            return Array.isArray(sample.points) ? 'points' : 'vectors';
        });
        const alternateData = draft.samples.map(() => ({}));
        const outputVars = options.outputVars || {};
        const vectorNames = Object.keys(outputVars).filter(name =>
            /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) && name !== 'plotdefs' &&
            Array.isArray(outputVars[name]) && outputVars[name].every(item =>
                item === null || typeof item === 'number' || typeof item === 'string')
        );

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
        let tab = 'samples';
        let validationError = null;
        let previewError = null;
        let resizeFrame = null;
        const error = element('div', 'jps-math-error');
        actions.prepend(error);

        function refreshPreview() {
            error.textContent = validationError || '';
            if (validationError) { return; }
            try {
                const view = Object.assign({}, draft, {
                    width: 'auto', height: 'auto',
                    margin: Object.assign({}, defaultMargin, draft.margin)
                });
                if (widget) { widget.update(view); }
                else {
                    widget = new MathPlotWidget(preview, view);
                    PlotFullscreen.attach(preview, () => widget.render());
                }
                previewError = null;
            } catch (ex) {
                previewError = ex.message;
                error.textContent = previewError;
            }
        }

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

        function setValue(object, key, value) {
            object[key] = value;
            refreshPreview();
        }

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
            inline.value = JSON.stringify(sample[key] || []);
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

        function pointsTable(parent, sample) {
            const points = sample.points || [];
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
                    const input = element('input');
                    input.type = key === 'label' ? 'text' : 'number';
                    if (key !== 'label') { input.step = 'any'; }
                    input.value = point[key] == null ? '' :
                        typeof point[key] === 'object' ? JSON.stringify(point[key]) : String(point[key]);
                    input.addEventListener('input', () => {
                        point[key] = key === 'label' ? input.value : Number(input.value);
                        refreshPreview();
                    });
                    cell.appendChild(input);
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
                renderControls();
            });
        }

        /**
         * Change the active data representation while keeping the other draft available.
         * @param {object} sample Series definition.
         * @param {number} index Series index.
         * @param {string} mode Target representation.
         */
        function switchSampleMode(sample, index, mode) {
            if (sampleModes[index] === mode) { return; }
            const alternate = alternateData[index];
            if (mode === 'points') {
                alternate.vectors = {
                    x_data: clone(sample.x_data || []), y_data: clone(sample.y_data || []),
                    bindings: clone(bindings[index] || {})
                };
                const x = sample.x_data || [];
                const y = sample.y_data || [];
                if (sampleModes[index] !== 'both') {
                    sample.points = alternate.points ? clone(alternate.points) :
                        Array.from({length: Math.min(x.length, y.length)}, (_, i) => ({x: x[i], y: y[i]}));
                }
                delete sample.x_data;
                delete sample.y_data;
                bindings[index] = {};
            } else {
                alternate.points = clone(sample.points || []);
                const vectors = sampleModes[index] === 'both' ? {
                    x_data: sample.x_data || [], y_data: sample.y_data || [], bindings: bindings[index] || {}
                } : alternate.vectors || {
                    x_data: sample.points.map(point => point.x),
                    y_data: sample.points.map(point => point.y), bindings: {}
                };
                sample.x_data = clone(vectors.x_data);
                sample.y_data = clone(vectors.y_data);
                bindings[index] = clone(vectors.bindings);
                inlineValues[index] = {x_data: clone(vectors.x_data), y_data: clone(vectors.y_data)};
                delete sample.points;
            }
            sampleModes[index] = mode;
            validationError = null;
            renderControls();
        }

        function renderSamples() {
            button(controls, '+ Serie', () => {
                draft.samples.push({label: 'Serie ' + (draft.samples.length + 1),
                    x_data: [0, 1, 2], y_data: [0, 1, 4], style: {shape: 'segment', color: '#2176bd'}});
                bindings.push({});
                inlineValues.push({x_data: [0, 1, 2], y_data: [0, 1, 4]});
                sampleModes.push('vectors');
                alternateData.push({});
                renderControls();
            }, 'jps-math-add');
            draft.samples.forEach((sample, index) => {
                sample.style = sample.style || {};
                const panel = card(controls, sample.label || 'Serie ' + (index + 1), () => {
                    draft.samples.splice(index, 1);
                    bindings.splice(index, 1);
                    inlineValues.splice(index, 1);
                    sampleModes.splice(index, 1);
                    alternateData.splice(index, 1);
                    renderControls();
                });
                field(panel, 'Etiqueta', sample.label, 'text', null, value => setValue(sample, 'label', value));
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
                panel.appendChild(tabs);
                if (sampleModes[index] === 'both') {
                    panel.appendChild(element('p', 'jps-math-series-note',
                        'Esta serie combina puntos y arrays. Elige una pestaña para usar solo ese formato.'));
                }
                if (sampleModes[index] === 'points' || sampleModes[index] === 'both') { pointsTable(panel, sample); }
                if (sampleModes[index] === 'vectors' || sampleModes[index] === 'both') {
                    vectorField(panel, sample, index, 'x_data');
                    vectorField(panel, sample, index, 'y_data');
                }
                const style = sample.style;
                field(panel, 'Forma', style.shape || 'circle', 'select', shapes,
                    value => setValue(style, 'shape', value));
                colorField(panel, 'Color', style.color || '#2176bd',
                    value => setValue(style, 'color', value));
                colorField(panel, 'Relleno', style.fill || '',
                    value => setValue(style, 'fill', value));
                field(panel, 'Tamaño', style.size || 5, 'number', null,
                    value => setValue(style, 'size', value));
                field(panel, 'Grosor', style.width || 2, 'number', null,
                    value => setValue(style, 'width', value));
                field(panel, 'Línea', style.lineStyle || 'solid', 'select', lineStyles,
                    value => setValue(style, 'lineStyle', value));
                field(panel, 'Curva', style.curveType || 'linear', 'select', curves,
                    value => setValue(style, 'curveType', value));
            });
        }

        function renderFunctions() {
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
                field(panel, 'Expresión', fn.expr, 'text', null, value => setValue(fn, 'expr', value));
                field(panel, 'Etiqueta', fn.label, 'text', null, value => setValue(fn, 'label', value));
                field(panel, 'Dominio desde', fn.domain[0], 'number', null,
                    value => { fn.domain[0] = value; refreshPreview(); });
                field(panel, 'Dominio hasta', fn.domain[1], 'number', null,
                    value => { fn.domain[1] = value; refreshPreview(); });
                const sampling = element('div', 'jps-math-sampling-group');
                field(sampling, 'Paso', fn.step, 'number', null,
                    value => setValue(fn, 'step', value));
                field(sampling, 'Muestras', fn.samples || 100, 'number', null,
                    value => setValue(fn, 'samples', value));
                panel.appendChild(sampling);
                colorField(panel, 'Color', fn.color || '#2176bd',
                    value => setValue(fn, 'color', value));
                field(panel, 'Grosor', fn.width || 2, 'number', null,
                    value => setValue(fn, 'width', value));
                field(panel, 'Línea', fn.lineStyle || 'solid', 'select', lineStyles,
                    value => setValue(fn, 'lineStyle', value));
            });
        }

        function renderStyle() {
            const view = card(controls, 'Vista');
            field(view, 'Ancho', draft.width == null ? 'auto' : draft.width, 'text', null,
                value => setValue(draft, 'width', value === 'auto' ? value : Number(value)));
            field(view, 'Alto', draft.height == null ? 'auto' : draft.height, 'text', null,
                value => setValue(draft, 'height', value === 'auto' ? value : Number(value)));
            field(view, 'Fondo', draft.backgroundColor || '#ffffff', 'text', null,
                value => setValue(draft, 'backgroundColor', value));
            field(view, 'Cuadrícula', draft.showGrid == null ? true : draft.showGrid,
                'boolean', null, value => setValue(draft, 'showGrid', value));
            [['forceAspectRatio', 'Proporción 1:1'],
                ['showPointLabels', 'Etiquetas de puntos'],
                ['showCursorReadout', 'Coordenadas del cursor'], ['enableZoomPan', 'Zoom y desplazamiento'],
                ['highlightAxes', 'Resaltar ejes']].forEach(([key, label]) =>
                field(view, label, draft[key], 'boolean', null, value => setValue(draft, key, value)));
            const domains = card(view, 'Escala y dominios');
            const domainControls = [];
            const updateDomainControls = autoScale => domainControls.forEach(control => {
                control.disabled = autoScale;
            });
            field(domains, 'Escala automática', draft.autoScale, 'boolean', null, value => {
                setValue(draft, 'autoScale', value);
                updateDomainControls(value);
            });
            [['xDomain', 0, 'Dominio X desde'], ['yDomain', 0, 'Dominio Y desde'],
                ['xDomain', 1, 'Dominio X hasta'], ['yDomain', 1, 'Dominio Y hasta']]
                .forEach(([key, index, label]) => {
                    const domain = draft[key] || [null, null];
                    const control = field(domains, label, domain[index], 'number', null, value => {
                        draft[key] = draft[key] || [null, null];
                        draft[key][index] = value;
                        refreshPreview();
                    });
                    domainControls.push(control);
                });
            updateDomainControls(Boolean(draft.autoScale));
            const grid = card(controls, 'Cuadrícula y zoom');
            [['gridTickSize', 'Paso cuadrícula'], ['zoomScaleExtent', 'Límites zoom']]
                .forEach(([key, label]) => {
                    const values = draft[key] || [null, null];
                    field(grid, label + ' X / mín.', values[0], 'number', null, value => {
                        draft[key] = draft[key] || [null, null]; draft[key][0] = value; refreshPreview();
                    });
                    field(grid, label + ' Y / máx.', values[1], 'number', null, value => {
                        draft[key] = draft[key] || [null, null]; draft[key][1] = value; refreshPreview();
                    });
                });
            const axes = card(controls, 'Ejes');
            field(axes, 'Estilo', draft.axes.style || 'frame', 'select', ['frame', 'arrow'],
                value => setValue(draft.axes, 'style', value));
            [['xLabel', 'Etiqueta X'], ['yLabel', 'Etiqueta Y'], ['font', 'Fuente'],
                ['labelColor', 'Color etiquetas']].forEach(([key, label]) =>
                field(axes, label, draft.axes[key], 'text', null, value => setValue(draft.axes, key, value)));
            field(axes, 'Color', draft.axes.color || '#000000', 'text', null,
                value => setValue(draft.axes, 'color', value));
            field(axes, 'Grosor', draft.axes.width || 1, 'number', null,
                value => setValue(draft.axes, 'width', value));
            field(axes, 'Línea', draft.axes.lineStyle || 'solid', 'select', lineStyles,
                value => setValue(draft.axes, 'lineStyle', value));
            const highlight = card(controls, 'Ejes resaltados');
            field(highlight, 'Color', draft.highlightAxesColor || '#000000', 'text', null,
                value => setValue(draft, 'highlightAxesColor', value));
            field(highlight, 'Grosor', draft.highlightAxesWidth || 2, 'number', null,
                value => setValue(draft, 'highlightAxesWidth', value));
            field(highlight, 'Opacidad', draft.highlightAxesOpacity == null ? 1 :
                draft.highlightAxesOpacity, 'number', null,
            value => setValue(draft, 'highlightAxesOpacity', value));
            const margins = card(controls, 'Márgenes');
            ['top', 'right', 'bottom', 'left'].forEach(side =>
                field(margins, side, draft.margin[side], 'number', null,
                    value => setValue(draft.margin, side, value)));
        }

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
