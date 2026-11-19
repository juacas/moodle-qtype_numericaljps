/** Visual editor for external URL plots. */
/* eslint-disable jsdoc/require-jsdoc, jsdoc/require-param */
define([
    'qtype_numericaljps/jps/iframePlotRenderer',
    'qtype_numericaljps/jps/plotBindings',
    'qtype_numericaljps/jps/editorStrings'
], function(IframePlotRenderer, PlotBindings, EditorStrings) {
    'use strict';

    const clone = value => JSON.parse(JSON.stringify(value));
    const refName = value => value && typeof value === 'object' && !Array.isArray(value) &&
        Object.keys(value).length === 1 && typeof value.ref === 'string' ? value.ref : '';

    function element(tag, className, content) {
        const node = document.createElement(tag);
        if (className) { node.className = className; }
        if (content !== undefined) { node.textContent = EditorStrings.text(content); }
        return node;
    }

    function button(parent, label, action, className) {
        const control = element('button', className, label);
        control.type = 'button';
        control.onclick = action;
        parent.appendChild(control);
        return control;
    }

    function field(parent, label, value, kind, choices, changed, help) {
        const row = element('div', 'jps-math-field');
        row.appendChild(element('span', '', label));
        const control = element(kind === 'select' ? 'select' : 'input');
        if (kind === 'select') {
            const groups = Object.create(null);
            choices.forEach(choice => {
                const option = element('option', '', choice.label);
                option.value = choice.value;
                if (choice.group) {
                    if (!groups[choice.group]) {
                        groups[choice.group] = element('optgroup');
                        groups[choice.group].label = choice.group;
                        control.appendChild(groups[choice.group]);
                    }
                    groups[choice.group].appendChild(option);
                } else {
                    control.appendChild(option);
                }
            });
        } else {
            control.type = kind;
            if (kind === 'number') { control.step = 'any'; }
        }
        control.value = value === undefined || value === null ? '' : String(value);
        control.setAttribute('aria-label', EditorStrings.text(label));
        control.addEventListener(kind === 'select' ? 'change' : 'input', () => changed(control.value));
        row.appendChild(control);
        if (help) {
            const info = element('span', 'jps-math-help', '?');
            info.title = EditorStrings.text(help);
            info.setAttribute('role', 'img');
            info.setAttribute('aria-label', EditorStrings.text(help));
            row.appendChild(info);
        }
        parent.appendChild(row);
        return control;
    }

    function card(parent, title, remove) {
        const section = element('section', 'jps-math-card');
        const heading = element('div', 'jps-math-card-heading');
        heading.appendChild(element('strong', '', title));
        if (remove) { button(heading, '×', remove, 'jps-math-remove').title = EditorStrings.text('Eliminar parámetro'); }
        section.appendChild(heading);
        parent.appendChild(section);
        return section;
    }

    function open(definition, onApply, options) {
        options = options || {};
        const draft = clone(definition || {});
        const outputVars = options.outputVars || {};
        function outputValue(path) {
            return String(path).split('.').reduce((value, segment) => {
                if (!value || typeof value !== 'object' || !Object.prototype.hasOwnProperty.call(value, segment)) {
                    return undefined;
                }
                return value[segment];
            }, outputVars);
        }
        const names = [];
        function addOutputPaths(name, value, depth) {
            if (depth > 8 || !value || typeof value !== 'object' || Array.isArray(value)) { return; }
            Object.keys(value).forEach(key => {
                if (!key || key.includes('.')) { return; }
                const path = name + '.' + key;
                names.push(path);
                addOutputPaths(path, value[key], depth + 1);
            });
        }
        Object.keys(outputVars).filter(name =>
            /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) && name !== 'plotdefs').forEach(name => {
            names.push(name);
            addOutputPaths(name, outputVars[name], 0);
        });
        const variableChoices = candidates => candidates.map(name => {
            const separator = name.indexOf('.');
            return separator < 0 ? {label: name, value: name} : {
                label: name.slice(separator + 1), value: name, group: name.slice(0, separator)
            };
        });
        const urlNames = names.filter(name => typeof outputValue(name) === 'string');
        const objectNames = names.filter(name => outputValue(name) && typeof outputValue(name) === 'object' &&
            !Array.isArray(outputValue(name)));
        let literalUrl = typeof draft.url === 'string' ? draft.url : '';
        let paramsMode = refName(draft.params) ? 'object' : 'keyvalue';
        let paramsObjectRef = refName(draft.params);
        let paramsObjectLiteral = paramsMode === 'object' ? '{}' : JSON.stringify(draft.params || {}, null, 2);
        const params = Object.entries(paramsMode === 'object' ? {} : draft.params || {}).map(([name, value]) => ({
            name, value, literal: refName(value) ? '' : String(value === null ? '' : value)
        }));

        function resolvedObjectParams() {
            if (paramsObjectRef) { return outputValue(paramsObjectRef); }
            try { return JSON.parse(paramsObjectLiteral || '{}'); }
            catch (error) { throw new Error(EditorStrings.get('paramsjsoninvalid')); }
        }

        function rowsFromObject(object, reference) {
            if (!object || typeof object !== 'object' || Array.isArray(object)) {
                throw new Error(EditorStrings.get('paramsobjectrequired'));
            }
            return Object.entries(object).map(([name, value]) => ({
                name,
                value: reference && !name.includes('.') ? {ref: reference + '.' + name} : value,
                literal: value === null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value)
            }));
        }

        function extractUrlParams(overrideExisting) {
            if (typeof draft.url !== 'string') { return false; }
            const hashAt = draft.url.indexOf('#');
            const queryAt = draft.url.indexOf('?');
            if (queryAt < 0 || (hashAt >= 0 && queryAt > hashAt)) { return false; }
            const query = draft.url.slice(queryAt + 1, hashAt < 0 ? undefined : hashAt);
            if (!query) { return false; }
            const parsed = new URLSearchParams(query);
            if (!Array.from(parsed.keys()).length) { return false; }
            if (paramsMode === 'object') {
                const reference = paramsObjectRef;
                let object;
                try { object = resolvedObjectParams(); }
                catch (error) { return false; }
                if (!object || typeof object !== 'object' || Array.isArray(object)) { return false; }
                params.splice(0, params.length, ...rowsFromObject(object, reference));
                paramsObjectRef = '';
                paramsMode = 'keyvalue';
            }
            literalUrl = draft.url.slice(0, queryAt) + (hashAt < 0 ? '' : draft.url.slice(hashAt));
            draft.url = literalUrl;
            parsed.forEach((value, name) => {
                const existing = params.find(param => param.name === name);
                if (existing) {
                    if (overrideExisting) { existing.value = value; existing.literal = value; }
                } else {
                    params.push({name, value, literal: value});
                }
            });
            return true;
        }
        extractUrlParams(false);

        const overlay = element('div', 'jps-math-editor-overlay');
        const dialog = element('div', 'jps-math-editor-dialog');
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
            dialog.setAttribute('aria-label', EditorStrings.text('Editor de URL externo'));
        const toolbar = element('div', 'jps-math-toolbar');
        toolbar.appendChild(element('strong', '', EditorStrings.text('URL externo') + ' — ' + (draft.name || 'Plot')));
        const actions = element('div', 'jps-math-actions');
        const error = element('div', 'jps-math-error');
        error.setAttribute('role', 'alert');
        actions.appendChild(error);
        toolbar.appendChild(actions);
        const body = element('div', 'jps-math-body');
        const controls = element('div', 'jps-math-controls');
        const preview = element('div', 'jps-math-preview');
        body.append(controls, preview);
        dialog.append(toolbar, body);
        overlay.appendChild(dialog);
        document.body.appendChild(overlay);
        let previewTimer = null;

        function storedDefinition() {
            let values;
            if (paramsMode === 'object') {
                values = paramsObjectRef ? {ref: paramsObjectRef} : resolvedObjectParams();
                if (!values || typeof values !== 'object' || Array.isArray(values)) {
                    throw new Error(EditorStrings.get('paramsjsoninvalid'));
                }
            } else {
                values = {};
                params.forEach(param => {
                    const key = param.name.trim();
                    if (!key) { throw new Error(EditorStrings.get('paramnamerequired')); }
                    if (Object.prototype.hasOwnProperty.call(values, key)) {
                        throw new Error(EditorStrings.get('paramduplicate', key));
                    }
                    values[key] = param.value;
                });
            }
            const aspectRatio = String(draft['aspect-ratio'] || '16:9').trim();
            const ratioParts = aspectRatio.match(/^([0-9]+(?:\.[0-9]+)?)\s*[:/]\s*([0-9]+(?:\.[0-9]+)?)$/);
            if (!ratioParts || Number(ratioParts[1]) <= 0 || Number(ratioParts[2]) <= 0) {
                throw new Error(EditorStrings.get('ratioformatinvalid'));
            }
            return {url: draft.url || '', params: values, title: draft.title || '',
                'aspect-ratio': aspectRatio};
        }

        function resolvedDefinition() {
            return PlotBindings.materialize(storedDefinition(), outputVars);
        }

        function updatePreview() {
            previewTimer = null;
            try {
                IframePlotRenderer.render(preview, resolvedDefinition());
                error.textContent = '';
            } catch (ex) {
                IframePlotRenderer.destroy(preview);
                error.textContent = ex.message;
            }
        }

        function queuePreview() {
            if (previewTimer !== null) { window.clearTimeout(previewTimer); }
            previewTimer = window.setTimeout(updatePreview, 350);
        }

        function close() {
            if (previewTimer !== null) { window.clearTimeout(previewTimer); }
            IframePlotRenderer.destroy(preview);
            document.removeEventListener('keydown', onKeydown);
            overlay.remove();
        }

        function onKeydown(event) {
            if (event.key === 'Escape') { event.preventDefault(); close(); }
        }
        document.addEventListener('keydown', onKeydown);
        button(actions, 'Cancelar', close, 'btn btn-outline-secondary');
        button(actions, 'Aplicar', () => {
            try {
                const stored = storedDefinition();
                IframePlotRenderer.urlFor(PlotBindings.materialize(stored, outputVars));
                onApply(stored);
                close();
            } catch (ex) { error.textContent = ex.message; }
        }, 'btn btn-primary');

        function sourceField(parent, label, value, literal, candidates, changed, onLiteralCommit) {
            const selected = refName(value);
            const choices = [{label: 'Valor literal', value: ''}].concat(variableChoices(candidates));
            if (selected && !candidates.includes(selected)) {
                choices.push({label: selected, value: selected});
            }
            field(parent, label, selected, 'select', choices, name => {
                changed(name ? {ref: name} : literal);
                renderControls();
            }, 'Elige un valor literal o una variable final de outputvars.');
            if (!selected) {
                const literalInput = field(parent, label === 'URL' ? 'URL literal' : 'Valor literal', literal, 'text', null,
                    text => { changed(text); queuePreview(); },
                    label === 'URL' ? 'Dirección HTTP o HTTPS de la página.' : 'Texto que se añadirá a la URL.');
                if (onLiteralCommit) {
                    literalInput.addEventListener('change', onLiteralCommit);
                    literalInput.addEventListener('paste', () => window.setTimeout(onLiteralCommit, 0));
                }
            } else {
                const row = element('div', 'jps-math-field');
                row.appendChild(element('span', '', 'Valor actual'));
                const readout = element('input');
                readout.type = 'text';
                readout.readOnly = true;
                const current = outputValue(selected);
                readout.setAttribute('aria-label', EditorStrings.get('currentvaluefor', EditorStrings.text(label)));
                readout.value = current === undefined ? EditorStrings.text('Variable no disponible') :
                    typeof current === 'string' ? current : JSON.stringify(current);
                row.appendChild(readout);
                parent.appendChild(row);
            }
        }

        function switchParamsMode(mode) {
            if (mode === paramsMode) { return; }
            try {
                if (mode === 'object') {
                    const object = {};
                    params.forEach(param => {
                        const key = param.name.trim();
                        if (!key) { throw new Error('Indica el nombre de cada parámetro.'); }
                        if (Object.prototype.hasOwnProperty.call(object, key)) {
                            throw new Error('El parámetro "' + key + '" está duplicado.');
                        }
                        object[key] = param.value;
                    });
                    paramsObjectRef = '';
                    paramsObjectLiteral = JSON.stringify(object, null, 2);
                    paramsMode = 'object';
                } else {
                    const object = resolvedObjectParams();
                    const rows = rowsFromObject(object, paramsObjectRef);
                    params.splice(0, params.length, ...rows);
                    paramsObjectRef = '';
                    paramsMode = 'keyvalue';
                }
                renderControls();
            } catch (ex) { error.textContent = ex.message; }
        }

        function renderControls() {
            controls.replaceChildren();
            const settings = card(controls, 'Página externa');
            field(settings, 'Título', draft.title || '', 'text', null, value => {
                draft.title = value;
                queuePreview();
            }, 'Texto accesible que identifica el contenido del iframe.');
            field(settings, 'Proporción', draft['aspect-ratio'] || '16:9', 'text', null, value => {
                draft['aspect-ratio'] = value;
                queuePreview();
            }, 'Relación ancho:alto del iframe, por ejemplo 16:9 o 4:3.');
            sourceField(settings, 'URL', draft.url, literalUrl, urlNames, value => {
                draft.url = value;
                if (typeof value === 'string') { literalUrl = value; }
                queuePreview();
            }, () => {
                if (extractUrlParams(true)) { renderControls(); }
            });
            const parameters = card(controls, 'Parámetros de URL');
            const tabs = element('div', 'jps-math-series-tabs');
            tabs.setAttribute('role', 'tablist');
            [['keyvalue', 'Clave / valor'], ['object', 'Objeto']].forEach(([mode, label]) => {
                const tab = button(tabs, label, () => switchParamsMode(mode),
                    'jps-math-series-tab' + (paramsMode === mode ? ' active' : ''));
                tab.setAttribute('role', 'tab');
                tab.setAttribute('aria-selected', paramsMode === mode ? 'true' : 'false');
            });
            parameters.appendChild(tabs);
            if (paramsMode === 'object') {
                const choices = [{label: 'Objeto inline', value: ''}].concat(variableChoices(objectNames));
                if (paramsObjectRef && !objectNames.includes(paramsObjectRef)) {
                    choices.push({label: paramsObjectRef, value: paramsObjectRef});
                }
                field(parameters, 'Origen del objeto', paramsObjectRef, 'select', choices, name => {
                    paramsObjectRef = name;
                    renderControls();
                }, 'Selecciona una variable objeto de outputvars o edita un objeto JSON inline.');
                if (paramsObjectRef) {
                    const row = element('div', 'jps-math-field');
                    row.appendChild(element('span', '', 'Objeto actual'));
                    const readout = element('textarea', 'jps-math-inline');
                    readout.readOnly = true;
                    readout.setAttribute('aria-label', EditorStrings.text('Objeto actual'));
                    readout.value = outputValue(paramsObjectRef) === undefined ? EditorStrings.text('Variable no disponible') :
                        JSON.stringify(outputValue(paramsObjectRef), null, 2);
                    readout.style.minHeight = '90px';
                    row.appendChild(readout);
                    parameters.appendChild(row);
                } else {
                    const row = element('div', 'jps-math-field');
                    row.appendChild(element('span', '', 'Objeto JSON'));
                    const input = element('textarea', 'jps-math-inline');
                    input.setAttribute('aria-label', EditorStrings.text('Objeto JSON'));
                    input.value = paramsObjectLiteral;
                    input.style.minHeight = '120px';
                    input.addEventListener('input', () => {
                        paramsObjectLiteral = input.value;
                        queuePreview();
                    });
                    row.appendChild(input);
                    row.appendChild(element('span', 'jps-math-help', '?'));
                    row.lastChild.title = EditorStrings.text(
                        'Objeto JSON cuyas propiedades se convierten en parámetros de consulta.');
                    parameters.appendChild(row);
                }
            } else {
                params.forEach((param, index) => {
                    const section = card(parameters, param.name || EditorStrings.get('parameternumber', index + 1), () => {
                        params.splice(index, 1);
                        renderControls();
                    });
                    field(section, 'Parámetro', param.name, 'text', null, value => {
                        param.name = value;
                        queuePreview();
                    }, 'Nombre del parámetro de consulta.');
                    sourceField(section, 'Valor', param.value, param.literal, names, value => {
                        param.value = value;
                        if (typeof value === 'string') { param.literal = value; }
                        queuePreview();
                    });
                });
                button(parameters, '+ Parámetro', () => {
                    params.push({name: '', value: '', literal: ''});
                    renderControls();
                }, 'jps-math-button');
            }
            queuePreview();
        }
        renderControls();
        return {close};
    }

    return {open};
});
