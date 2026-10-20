/** Visual editor for external URL plots. */
/* eslint-disable jsdoc/require-jsdoc, jsdoc/require-param */
define([
    'qtype_numericaljps/jps/iframePlotRenderer',
    'qtype_numericaljps/jps/plotBindings'
], function(IframePlotRenderer, PlotBindings) {
    'use strict';

    const clone = value => JSON.parse(JSON.stringify(value));
    const refName = value => value && typeof value === 'object' && !Array.isArray(value) &&
        Object.keys(value).length === 1 && typeof value.ref === 'string' ? value.ref : '';

    function element(tag, className, content) {
        const node = document.createElement(tag);
        if (className) { node.className = className; }
        if (content !== undefined) { node.textContent = content; }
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
            choices.forEach(choice => {
                const option = element('option', '', choice.label);
                option.value = choice.value;
                control.appendChild(option);
            });
        } else {
            control.type = kind;
            if (kind === 'number') { control.step = 'any'; }
        }
        control.value = value === undefined || value === null ? '' : String(value);
        control.setAttribute('aria-label', label);
        control.addEventListener(kind === 'select' ? 'change' : 'input', () => changed(control.value));
        row.appendChild(control);
        if (help) {
            const info = element('span', 'jps-math-help', '?');
            info.title = help;
            info.setAttribute('role', 'img');
            info.setAttribute('aria-label', help);
            row.appendChild(info);
        }
        parent.appendChild(row);
        return control;
    }

    function card(parent, title, remove) {
        const section = element('section', 'jps-math-card');
        const heading = element('div', 'jps-math-card-heading');
        heading.appendChild(element('strong', '', title));
        if (remove) { button(heading, '×', remove, 'jps-math-remove').title = 'Eliminar parámetro'; }
        section.appendChild(heading);
        parent.appendChild(section);
        return section;
    }

    function open(definition, onApply, options) {
        options = options || {};
        const draft = clone(definition || {});
        const outputVars = options.outputVars || {};
        const names = Object.keys(outputVars).filter(name =>
            /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) && name !== 'plotdefs');
        const urlNames = names.filter(name => typeof outputVars[name] === 'string');
        let literalUrl = typeof draft.url === 'string' ? draft.url : '';
        const params = Object.entries(draft.params || {}).map(([name, value]) => ({
            name, value, literal: refName(value) ? '' : String(value === null ? '' : value)
        }));

        function extractUrlParams(overrideExisting) {
            if (typeof draft.url !== 'string') { return false; }
            const hashAt = draft.url.indexOf('#');
            const queryAt = draft.url.indexOf('?');
            if (queryAt < 0 || (hashAt >= 0 && queryAt > hashAt)) { return false; }
            const query = draft.url.slice(queryAt + 1, hashAt < 0 ? undefined : hashAt);
            if (!query) { return false; }
            const parsed = new URLSearchParams(query);
            if (!Array.from(parsed.keys()).length) { return false; }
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
        dialog.setAttribute('aria-label', 'Editor de URL externo');
        const toolbar = element('div', 'jps-math-toolbar');
        toolbar.appendChild(element('strong', '', 'URL externo — ' + (draft.name || 'Plot')));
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
            const values = {};
            params.forEach(param => {
                const key = param.name.trim();
                if (!key) { throw new Error('Indica el nombre de cada parámetro.'); }
                if (Object.prototype.hasOwnProperty.call(values, key)) {
                    throw new Error('El parámetro "' + key + '" está duplicado.');
                }
                values[key] = param.value;
            });
            const height = draft.height === undefined || draft.height === null || draft.height === '' ?
                400 : Number(draft.height);
            if (!Number.isFinite(height) || height < 150 || height > 2000) {
                throw new Error('El alto debe estar entre 150 y 2000 píxeles.');
            }
            const aspectRatio = String(draft['aspect-ratio'] || '16:9').trim();
            const ratioParts = aspectRatio.match(/^([0-9]+(?:\.[0-9]+)?)\s*[:/]\s*([0-9]+(?:\.[0-9]+)?)$/);
            if (!ratioParts || Number(ratioParts[1]) <= 0 || Number(ratioParts[2]) <= 0) {
                throw new Error('La proporción debe escribirse como ancho:alto, por ejemplo 16:9.');
            }
            return {url: draft.url || '', params: values, height, title: draft.title || '',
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
            const choices = [{label: 'Valor literal', value: ''}].concat(candidates.map(name =>
                ({label: name, value: name})));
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
                readout.setAttribute('aria-label', 'Valor actual de ' + label);
                const current = outputVars[selected];
                readout.value = current === undefined ? 'Variable no disponible' :
                    typeof current === 'string' ? current : JSON.stringify(current);
                row.appendChild(readout);
                parent.appendChild(row);
            }
        }

        function renderControls() {
            controls.replaceChildren();
            const settings = card(controls, 'Página externa');
            field(settings, 'Título', draft.title || '', 'text', null, value => {
                draft.title = value;
                queuePreview();
            }, 'Texto accesible que identifica el contenido del iframe.');
            field(settings, 'Alto máximo', draft.height === undefined ? 400 : draft.height, 'number', null, value => {
                draft.height = value;
                queuePreview();
            }, 'Altura máxima del iframe en píxeles, entre 150 y 2000. Se conserva la proporción indicada.');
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
            params.forEach((param, index) => {
                const section = card(parameters, param.name || 'Parámetro ' + (index + 1), () => {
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
            queuePreview();
        }
        renderControls();
        return {close};
    }

    return {open};
});
