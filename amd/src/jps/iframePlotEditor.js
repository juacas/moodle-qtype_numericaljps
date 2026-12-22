// This file is part of Moodle - https://moodle.org/.
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

/**
 * JPScript editor and plot support.
 *
 * @module     qtype_numericaljps/jps/iframePlotEditor
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/** Visual editor for external URL plots. */
/* eslint-disable jsdoc/require-jsdoc */
define(['qtype_numericaljps/jps/iframePlotRenderer', 'qtype_numericaljps/jps/plotBindings'], function (
    IframePlotRenderer,
    PlotBindings
) {
    'use strict';

    const editorString = (key, params) => M.util.get_string('jpside_editor_' + key, 'qtype_numericaljps', params);

    const clone = (value) => JSON.parse(JSON.stringify(value));
    const refName = (value) =>
        value &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        Object.keys(value).length === 1 &&
        typeof value.ref === 'string'
            ? value.ref
            : '';

    function element(tag, className, content) {
        const node = document.createElement(tag);
        if (className) {
            node.className = className;
        }
        if (content !== undefined) {
            node.textContent = content;
        }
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
        const visibleLabel = editorString(label);
        row.appendChild(element('span', '', visibleLabel));
        const control = element(kind === 'select' ? 'select' : 'input');
        if (kind === 'select') {
            const groups = Object.create(null);
            choices.forEach((choice) => {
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
            if (kind === 'number') {
                control.step = 'any';
            }
        }
        control.value = value === undefined || value === null ? '' : String(value);
        control.setAttribute('aria-label', editorString(label));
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
        if (remove) {
            button(heading, '×', remove, 'jps-math-remove').title = editorString('deleteparameter');
        }
        section.appendChild(heading);
        parent.appendChild(section);
        return section;
    }

    function open(definition, onApply, options) {
        options = options || {};
        const draft = clone(definition || {});
        const outputVars = options.outputVars || {};
        function outputValue(path) {
            return String(path)
                .split('.')
                .reduce((value, segment) => {
                    if (!value || typeof value !== 'object' || !Object.prototype.hasOwnProperty.call(value, segment)) {
                        return undefined;
                    }
                    return value[segment];
                }, outputVars);
        }
        const names = [];
        function addOutputPaths(name, value, depth) {
            if (depth > 8 || !value || typeof value !== 'object' || Array.isArray(value)) {
                return;
            }
            Object.keys(value).forEach((key) => {
                if (!key || key.includes('.')) {
                    return;
                }
                const path = name + '.' + key;
                names.push(path);
                addOutputPaths(path, value[key], depth + 1);
            });
        }
        Object.keys(outputVars)
            .filter((name) => /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) && name !== 'plotdefs')
            .forEach((name) => {
                names.push(name);
                addOutputPaths(name, outputVars[name], 0);
            });
        const variableChoices = (candidates) =>
            candidates.map((name) => {
                const separator = name.indexOf('.');
                return separator < 0
                    ? {label: name, value: name}
                    : {
                          label: name.slice(separator + 1),
                          value: name,
                          group: name.slice(0, separator)
                      };
            });
        const urlNames = names.filter((name) => typeof outputValue(name) === 'string');
        const objectNames = names.filter(
            (name) => outputValue(name) && typeof outputValue(name) === 'object' && !Array.isArray(outputValue(name))
        );
        let literalUrl = typeof draft.url === 'string' ? draft.url : '';
        let paramsMode = refName(draft.params) ? 'object' : 'keyvalue';
        let paramsObjectRef = refName(draft.params);
        let paramsObjectLiteral = paramsMode === 'object' ? '{}' : JSON.stringify(draft.params || {}, null, 2);
        const params = Object.entries(paramsMode === 'object' ? {} : draft.params || {}).map(([name, value]) => ({
            name,
            value,
            literal: refName(value) ? '' : String(value === null ? '' : value)
        }));

        function resolvedObjectParams() {
            if (paramsObjectRef) {
                return outputValue(paramsObjectRef);
            }
            try {
                return JSON.parse(paramsObjectLiteral || '{}');
            } catch (error) {
                throw new Error(editorString('paramsjsoninvalid'));
            }
        }

        function rowsFromObject(object, reference) {
            if (!object || typeof object !== 'object' || Array.isArray(object)) {
                throw new Error(editorString('paramsobjectrequired'));
            }
            return Object.entries(object).map(([name, value]) => ({
                name,
                value: reference && !name.includes('.') ? {ref: reference + '.' + name} : value,
                literal: value === null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value)
            }));
        }

        function extractUrlParams(overrideExisting) {
            if (typeof draft.url !== 'string') {
                return false;
            }
            const hashAt = draft.url.indexOf('#');
            const queryAt = draft.url.indexOf('?');
            if (queryAt < 0 || (hashAt >= 0 && queryAt > hashAt)) {
                return false;
            }
            const query = draft.url.slice(queryAt + 1, hashAt < 0 ? undefined : hashAt);
            if (!query) {
                return false;
            }
            const parsed = new URLSearchParams(query);
            if (!Array.from(parsed.keys()).length) {
                return false;
            }
            if (paramsMode === 'object') {
                const reference = paramsObjectRef;
                let object;
                try {
                    object = resolvedObjectParams();
                } catch (error) {
                    return false;
                }
                if (!object || typeof object !== 'object' || Array.isArray(object)) {
                    return false;
                }
                params.splice(0, params.length, ...rowsFromObject(object, reference));
                paramsObjectRef = '';
                paramsMode = 'keyvalue';
            }
            literalUrl = draft.url.slice(0, queryAt) + (hashAt < 0 ? '' : draft.url.slice(hashAt));
            draft.url = literalUrl;
            parsed.forEach((value, name) => {
                const existing = params.find((param) => param.name === name);
                if (existing) {
                    if (overrideExisting) {
                        existing.value = value;
                        existing.literal = value;
                    }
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
        dialog.setAttribute('aria-label', editorString('urleditortitle'));
        const toolbar = element('div', 'jps-math-toolbar');
        toolbar.appendChild(element('strong', '', editorString('externalurl') + ' — ' + (draft.name || 'Plot')));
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
                    throw new Error(editorString('paramsjsoninvalid'));
                }
            } else {
                values = {};
                params.forEach((param) => {
                    const key = param.name.trim();
                    if (!key) {
                        throw new Error(editorString('paramnamerequired'));
                    }
                    if (Object.prototype.hasOwnProperty.call(values, key)) {
                        throw new Error(editorString('paramduplicate', key));
                    }
                    values[key] = param.value;
                });
            }
            const aspectRatio = String(draft['aspect-ratio'] || '16:9').trim();
            const ratioParts = aspectRatio.match(/^([0-9]+(?:\.[0-9]+)?)\s*[:/]\s*([0-9]+(?:\.[0-9]+)?)$/);
            if (!ratioParts || Number(ratioParts[1]) <= 0 || Number(ratioParts[2]) <= 0) {
                throw new Error(editorString('ratioformatinvalid'));
            }
            return {url: draft.url || '', params: values, title: draft.title || '', 'aspect-ratio': aspectRatio};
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
            if (previewTimer !== null) {
                window.clearTimeout(previewTimer);
            }
            previewTimer = window.setTimeout(updatePreview, 350);
        }

        function close() {
            if (previewTimer !== null) {
                window.clearTimeout(previewTimer);
            }
            IframePlotRenderer.destroy(preview);
            document.removeEventListener('keydown', onKeydown);
            overlay.remove();
        }

        function onKeydown(event) {
            if (event.key === 'Escape') {
                event.preventDefault();
                close();
            }
        }
        document.addEventListener('keydown', onKeydown);
        button(actions, editorString('cancel'), close, 'btn btn-outline-secondary');
        button(
            actions,
            editorString('apply'),
            () => {
                try {
                    const stored = storedDefinition();
                    IframePlotRenderer.urlFor(PlotBindings.materialize(stored, outputVars));
                    onApply(stored);
                    close();
                } catch (ex) {
                    error.textContent = ex.message;
                }
            },
            'btn btn-primary'
        );

        function sourceField(parent, label, value, literal, candidates, changed, onLiteralCommit) {
            const selected = refName(value);
            const choices = [{label: editorString('literalvalue'), value: ''}].concat(variableChoices(candidates));
            if (selected && !candidates.includes(selected)) {
                choices.push({label: selected, value: selected});
            }
            field(
                parent,
                label,
                selected,
                'select',
                choices,
                (name) => {
                    changed(name ? {ref: name} : literal);
                    renderControls();
                },
                editorString('help_value_source')
            );
            if (!selected) {
                const literalInput = field(
                    parent,
                    label === 'url' ? 'literalurl' : 'literalvalue',
                    literal,
                    'text',
                    null,
                    (text) => {
                        changed(text);
                        queuePreview();
                    },
                    label === 'url' ? editorString('help_page_url') : editorString('help_query_value')
                );
                if (onLiteralCommit) {
                    literalInput.addEventListener('change', onLiteralCommit);
                    literalInput.addEventListener('paste', () => window.setTimeout(onLiteralCommit, 0));
                }
            } else {
                const row = element('div', 'jps-math-field');
                row.appendChild(element('span', '', editorString('currentvalue')));
                const readout = element('input');
                readout.type = 'text';
                readout.readOnly = true;
                const current = outputValue(selected);
                readout.setAttribute('aria-label', editorString('currentvaluefor', editorString(label)));
                readout.value =
                    current === undefined
                        ? editorString('unavailablevariable')
                        : typeof current === 'string'
                          ? current
                          : JSON.stringify(current);
                row.appendChild(readout);
                parent.appendChild(row);
            }
        }

        function switchParamsMode(mode) {
            if (mode === paramsMode) {
                return;
            }
            try {
                if (mode === 'object') {
                    const object = {};
                    params.forEach((param) => {
                        const key = param.name.trim();
                        if (!key) {
                            throw new Error(editorString('paramnamerequired'));
                        }
                        if (Object.prototype.hasOwnProperty.call(object, key)) {
                            throw new Error(editorString('paramduplicate', key));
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
            } catch (ex) {
                error.textContent = ex.message;
            }
        }

        function renderControls() {
            controls.replaceChildren();
            const settings = card(controls, editorString('externalpage'));
            field(
                settings,
                'title',
                draft.title || '',
                'text',
                null,
                (value) => {
                    draft.title = value;
                    queuePreview();
                },
                editorString('help_iframe_title')
            );
            field(
                settings,
                'ratio',
                draft['aspect-ratio'] || '16:9',
                'text',
                null,
                (value) => {
                    draft['aspect-ratio'] = value;
                    queuePreview();
                },
                editorString('help_iframe_ratio')
            );
            sourceField(
                settings,
                'url',
                draft.url,
                literalUrl,
                urlNames,
                (value) => {
                    draft.url = value;
                    if (typeof value === 'string') {
                        literalUrl = value;
                    }
                    queuePreview();
                },
                () => {
                    if (extractUrlParams(true)) {
                        renderControls();
                    }
                }
            );
            const parameters = card(controls, editorString('urlparams'));
            const tabs = element('div', 'jps-math-series-tabs');
            tabs.setAttribute('role', 'tablist');
            [
                ['keyvalue', editorString('keyvalue')],
                ['object', editorString('object')]
            ].forEach(([mode, label]) => {
                const tab = button(
                    tabs,
                    label,
                    () => switchParamsMode(mode),
                    'jps-math-series-tab' + (paramsMode === mode ? ' active' : '')
                );
                tab.setAttribute('role', 'tab');
                tab.setAttribute('aria-selected', paramsMode === mode ? 'true' : 'false');
            });
            parameters.appendChild(tabs);
            if (paramsMode === 'object') {
                const choices = [{label: editorString('inlineobject'), value: ''}].concat(variableChoices(objectNames));
                if (paramsObjectRef && !objectNames.includes(paramsObjectRef)) {
                    choices.push({label: paramsObjectRef, value: paramsObjectRef});
                }
                field(
                    parameters,
                    'objectsource',
                    paramsObjectRef,
                    'select',
                    choices,
                    (name) => {
                        paramsObjectRef = name;
                        renderControls();
                    },
                    editorString('help_object_source')
                );
                if (paramsObjectRef) {
                    const row = element('div', 'jps-math-field');
                    row.appendChild(element('span', '', editorString('currentobject')));
                    const readout = element('textarea', 'jps-math-inline');
                    readout.readOnly = true;
                    readout.setAttribute('aria-label', editorString('currentobject'));
                    readout.value =
                        outputValue(paramsObjectRef) === undefined
                            ? editorString('unavailablevariable')
                            : JSON.stringify(outputValue(paramsObjectRef), null, 2);
                    readout.style.minHeight = '90px';
                    row.appendChild(readout);
                    parameters.appendChild(row);
                } else {
                    const row = element('div', 'jps-math-field');
                    row.appendChild(element('span', '', editorString('jsonobject')));
                    const input = element('textarea', 'jps-math-inline');
                    input.setAttribute('aria-label', editorString('jsonobject'));
                    input.value = paramsObjectLiteral;
                    input.style.minHeight = '120px';
                    input.addEventListener('input', () => {
                        paramsObjectLiteral = input.value;
                        queuePreview();
                    });
                    row.appendChild(input);
                    row.appendChild(element('span', 'jps-math-help', '?'));
                    row.lastChild.title = editorString('help_object_params');
                    parameters.appendChild(row);
                }
            } else {
                params.forEach((param, index) => {
                    const section = card(parameters, param.name || editorString('parameternumber', index + 1), () => {
                        params.splice(index, 1);
                        renderControls();
                    });
                    field(
                        section,
                        'parameter',
                        param.name,
                        'text',
                        null,
                        (value) => {
                            param.name = value;
                            queuePreview();
                        },
                        editorString('help_query_parameter')
                    );
                    sourceField(section, 'value', param.value, param.literal, names, (value) => {
                        param.value = value;
                        if (typeof value === 'string') {
                            param.literal = value;
                        }
                        queuePreview();
                    });
                });
                button(
                    parameters,
                    editorString('addparameter'),
                    () => {
                        params.push({name: '', value: '', literal: ''});
                        renderControls();
                    },
                    'jps-math-button'
                );
            }
            queuePreview();
        }
        renderControls();
        return {close};
    }

    return {open};
});
