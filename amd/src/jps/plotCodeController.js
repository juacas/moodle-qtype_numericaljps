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
 * @module     qtype_numericaljps/jps/plotCodeController
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/** Manage plot definitions stored separately from the JPScript program. */
/* global monaco */
/* eslint-disable jsdoc/require-jsdoc, jsdoc/require-param */
define([
    'qtype_numericaljps/jps/plotSourceEditor',
    'qtype_numericaljps/jps/plotlyChartEditorAdapter',
    'qtype_numericaljps/jps/mathPlotEditor',
    'qtype_numericaljps/jps/iframePlotEditor',
    'qtype_numericaljps/jps/plotBindings'
], function (SourceEditor, ChartEditor, MathPlotEditor, IframePlotEditor, PlotBindings) {
    'use strict';
    const ideString = (key, value) => M.util.get_string('jpside_' + key, 'qtype_numericaljps', value);

    let context = null;
    let changed = function () {};
    let outputVars = {};
    let availableFunctionDefinitions = [];
    const registered = new Map();
    const clone = (value) => JSON.parse(JSON.stringify(value));
    const isRef = (value) =>
        value &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        Object.keys(value).length === 1 &&
        typeof value.ref === 'string';

    function setContext(next, onChange) {
        context = next;
        context.plots = context.plots || {};
        changed = onChange || function () {};
        setOutputVars(context.output_vars);
        registered.clear();
    }

    function setOutputVars(vars) {
        outputVars = vars && typeof vars === 'object' ? vars : {};
    }
    function setAvailableFunctionDefinitions(definitions) {
        availableFunctionDefinitions = Array.isArray(definitions) ? definitions : [];
    }
    function notify() {
        changed();
    }
    function ids() {
        return context ? Object.keys(context.plots || {}) : [];
    }
    function hasLegacyPlots(script) {
        return SourceEditor.locateItems(script || '').length > 0;
    }
    function record(id) {
        if (!context || !Object.prototype.hasOwnProperty.call(context.plots, id)) {
            throw new Error(ideString('plotmissing', id));
        }
        return context.plots[id];
    }
    function resolved(id) {
        const entry = record(id);
        const missing = missingRefs(id);
        if (missing.length) {
            return {
                name: id,
                engine: entry.engine,
                type: entry.definition.type,
                __error: ideString('plotmissingvars', missing.join(', '))
            };
        }
        return PlotBindings.materialize(
            Object.assign({}, entry.definition, {name: id, engine: entry.engine}),
            outputVars
        );
    }
    function missingRefs(id) {
        const missing = new Set();
        function walk(value) {
            if (isRef(value)) {
                let found = outputVars;
                for (const key of value.ref.split('.')) {
                    if (!found || typeof found !== 'object' || !Object.prototype.hasOwnProperty.call(found, key)) {
                        missing.add(value.ref);
                        break;
                    }
                    found = found[key];
                }
            } else if (value && typeof value === 'object') {
                Object.values(value).forEach(walk);
            }
        }
        walk(record(id).definition);
        return Array.from(missing);
    }

    function uniqueId(engine) {
        const base = engine === 'plotly' ? 'plotly-plot' : engine === 'iframe' ? 'url-plot' : 'mathplot-plot';
        let id = base;
        for (let i = 2; Object.prototype.hasOwnProperty.call(context.plots, id); i++) {
            id = base + '-' + i;
        }
        return id;
    }
    function validId(id) {
        return (
            id &&
            !id.includes('[') &&
            !id.includes(']') &&
            !Array.from(id).some((char) => char.charCodeAt(0) < 32) &&
            !['__proto__', 'constructor', 'prototype'].includes(id)
        );
    }

    function parsePlotRecord(parsed, fallbackEngine) {
        if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object') {
            throw new Error(ideString('plotjsonobject'));
        }
        const wrapped =
            Object.prototype.hasOwnProperty.call(parsed, 'definition') ||
            Object.prototype.hasOwnProperty.call(parsed, 'engine');
        const engine = wrapped ? parsed.engine : fallbackEngine;
        const definition = wrapped ? parsed.definition : parsed;
        if (!['mathplot', 'plotly', 'iframe'].includes(engine)) {
            throw new Error(ideString('plotjsonengine'));
        }
        if (!definition || Array.isArray(definition) || typeof definition !== 'object') {
            throw new Error(ideString('plotjsondefinition'));
        }
        if (
            Object.prototype.hasOwnProperty.call(definition, 'name') ||
            Object.prototype.hasOwnProperty.call(definition, 'engine')
        ) {
            throw new Error(ideString('plotjsonnames'));
        }
        if (engine === 'plotly' && (!definition.figure || !Array.isArray(definition.figure.data))) {
            throw new Error(ideString('plotjsonfigure'));
        }
        if (engine === 'mathplot' && definition.samples && !Array.isArray(definition.samples)) {
            throw new Error(ideString('plotjsonsamples'));
        }
        if (engine === 'iframe' && !(typeof definition.url === 'string' || isRef(definition.url))) {
            throw new Error(ideString('plotjsonurl'));
        }
        if (
            engine === 'iframe' &&
            definition.params &&
            (typeof definition.params !== 'object' ||
                (Array.isArray(definition.params) && definition.params.length > 0))
        ) {
            throw new Error(ideString('plotjsonparams'));
        }
        return {engine, definition};
    }

    function askEngine() {
        return new Promise((resolve) => {
            const overlay = document.createElement('div');
            overlay.className = 'jps-add-plot-overlay';
            const dialog = document.createElement('div');
            dialog.className = 'jps-add-plot-dialog';
            dialog.id = 'jps-add-plot-dialog';
            dialog.setAttribute('role', 'dialog');
            dialog.setAttribute('aria-modal', 'true');
            const heading = document.createElement('h2');
            heading.textContent = ideString('addplot');
            const nameLabel = document.createElement('label');
            nameLabel.textContent = ideString('plotname');
            const nameInput = document.createElement('input');
            nameInput.type = 'text';
            nameInput.id = 'jps-add-plot-name';
            nameInput.className = 'form-control';
            nameInput.value = uniqueId('mathplot');
            nameLabel.appendChild(nameInput);
            const error = document.createElement('div');
            error.setAttribute('role', 'alert');
            error.style.color = '#b00020';
            const actions = document.createElement('div');
            actions.className = 'jps-add-plot-actions';
            const previous = document.activeElement;
            function close(value) {
                document.removeEventListener('keydown', keydown);
                overlay.remove();
                if (previous && previous.focus) {
                    previous.focus();
                }
                resolve(value);
            }
            function keydown(event) {
                if (event.key === 'Escape') {
                    close(null);
                }
            }
            [
                ['mathplot', ideString('addmathplot')],
                ['plotly', ideString('addplotly')],
                ['iframe', ideString('addexternal')]
            ].forEach(([value, label]) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'btn btn-primary';
                button.textContent = label;
                button.onclick = () => {
                    const id = nameInput.value.trim();
                    if (!validId(id) || Object.prototype.hasOwnProperty.call(context.plots, id)) {
                        error.textContent = ideString('plotunique');
                        return;
                    }
                    close({engine: value, id});
                };
                actions.appendChild(button);
            });
            const paste = document.createElement('button');
            paste.type = 'button';
            paste.id = 'jps-add-plot-paste';
            paste.className = 'btn btn-outline-secondary';
            paste.title = ideString('plotpaste');
            paste.setAttribute('aria-label', ideString('plotpaste'));
            paste.innerHTML = '<i class="fa fa-clipboard" aria-hidden="true"></i>';
            paste.onclick = async () => {
                const id = nameInput.value.trim();
                if (!validId(id) || Object.prototype.hasOwnProperty.call(context.plots, id)) {
                    error.textContent = ideString('plotunique');
                    return;
                }
                try {
                    if (!navigator.clipboard || !navigator.clipboard.readText) {
                        throw new Error(ideString('clipboarddenied'));
                    }
                    const pasted = JSON.parse(await navigator.clipboard.readText());
                    const record = parsePlotRecord(pasted);
                    close({record, id});
                } catch (ex) {
                    error.textContent = ideString('plotpasteerror', ex.message);
                }
            };
            const cancel = document.createElement('button');
            cancel.type = 'button';
            cancel.className = 'btn btn-outline-secondary';
            cancel.textContent = ideString('cancel');
            cancel.onclick = () => close(null);
            actions.append(paste, cancel);
            dialog.append(heading, nameLabel, error, actions);
            overlay.appendChild(dialog);
            overlay.onclick = (event) => {
                if (event.target === overlay) {
                    close(null);
                }
            };
            document.body.appendChild(overlay);
            document.addEventListener('keydown', keydown);
            nameInput.focus();
        });
    }

    async function insertNewPlot() {
        if (!context) {
            return;
        }
        if (!ids().length && SourceEditor.locateCollection(context.script || '')) {
            throw new Error(ideString('plotmigratefirst'));
        }
        const selection = await askEngine();
        if (!selection) {
            return;
        }
        const {id: name} = selection;
        if (selection.record) {
            context.plots[name] = selection.record;
            notify();
            return;
        }
        const engine = selection.engine;
        if (engine === 'iframe') {
            IframePlotEditor.open(
                {name, url: '', params: {}, 'aspect-ratio': '16:9'},
                (definition) => {
                    context.plots[name] = {engine: 'iframe', definition};
                    notify();
                },
                {outputVars}
            );
            return;
        }
        context.plots[name] =
            engine === 'plotly'
                ? {
                      engine: 'plotly',
                      definition: {
                          figure: {
                              data: [{type: 'scatter', mode: 'lines+markers', x: [0, 1, 2, 3], y: [0, 1, 4, 9]}],
                              layout: {title: {text: ideString('newplotlychart')}},
                              config: {responsive: true, displaylogo: false}
                          }
                      }
                  }
                : {
                      engine: 'mathplot',
                      definition: {
                          width: 'auto',
                          height: 300,
                          autoScale: true,
                          samples: [
                              {x_data: [0, 1, 2, 3], y_data: [0, 1, 4, 9], style: {shape: 'segment', color: 'blue'}}
                          ]
                      }
                  };
        notify();
    }

    async function pasteNewPlot() {
        if (!context) {
            return;
        }
        if (!ids().length && SourceEditor.locateCollection(context.script || '')) {
            throw new Error(ideString('plotmigratefirst'));
        }
        if (!navigator.clipboard || !navigator.clipboard.readText) {
            throw new Error(ideString('clipboarddenied'));
        }
        const parsed = JSON.parse(await navigator.clipboard.readText());
        const entry = parsePlotRecord(parsed);
        const suggestion =
            validId(parsed.name) && !Object.prototype.hasOwnProperty.call(context.plots, parsed.name)
                ? parsed.name
                : uniqueId(entry.engine);
        const answer = window.prompt(ideString('plotnameprompt'), suggestion);
        if (answer === null) {
            return;
        }
        const id = answer.trim();
        if (!validId(id) || Object.prototype.hasOwnProperty.call(context.plots, id)) {
            throw new Error(ideString('plotunique'));
        }
        context.plots[id] = entry;
        notify();
    }

    function rename(oldId) {
        const answer = window.prompt(ideString('plotrenameprompt'), oldId);
        if (answer === null) {
            return;
        }
        const id = answer.trim();
        if (!validId(id) || (id !== oldId && Object.prototype.hasOwnProperty.call(context.plots, id))) {
            window.alert(ideString('plotidunique'));
            return;
        }
        if (id === oldId) {
            return;
        }
        const next = {};
        ids().forEach((key) => {
            next[key === oldId ? id : key] = context.plots[key];
        });
        context.plots = next;
        notify();
        window.alert(ideString('plotrenamewarning', {old: oldId, 'new': id}));
    }

    function remove(id) {
        if (!window.confirm(ideString('deleteplotconfirm', id))) {
            return;
        }
        delete context.plots[id];
        registered.delete(id);
        notify();
    }

    /** Evaluate arithmetic made solely of numeric literals, without executing JPScript or JavaScript code. */
    function constantNumber(source) {
        const tokens = [];
        const token = /\s*((?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[()+\-*/])/y;
        let offset = 0;
        while (offset < source.length) {
            token.lastIndex = offset;
            const match = token.exec(source);
            if (!match) {
                return undefined;
            }
            tokens.push(match[1]);
            offset = token.lastIndex;
        }
        let position = 0;
        function factor() {
            const current = tokens[position++];
            if (current === '+' || current === '-') {
                const operand = factor();
                return operand === undefined ? undefined : current === '-' ? -operand : operand;
            }
            if (current === '(') {
                const result = sum();
                if (tokens[position++] !== ')') {
                    return undefined;
                }
                return result;
            }
            return current && /^(?:\d|\.)/.test(current) ? Number(current) : undefined;
        }
        function product() {
            let result = factor();
            while (tokens[position] === '*' || tokens[position] === '/') {
                const operator = tokens[position++];
                const right = factor();
                if (result === undefined || right === undefined) {
                    return undefined;
                }
                result = operator === '*' ? result * right : result / right;
            }
            return result;
        }
        function sum() {
            let result = product();
            while (tokens[position] === '+' || tokens[position] === '-') {
                const operator = tokens[position++];
                const right = product();
                if (result === undefined || right === undefined) {
                    return undefined;
                }
                result = operator === '+' ? result + right : result - right;
            }
            return result;
        }
        const result = sum();
        return position === tokens.length && Number.isFinite(result) ? result : undefined;
    }

    /** Convert only definitions whose result will be reproduced from final variables and inline values. */
    function migrateLegacy(script) {
        const vars = outputVars;
        const definitions = vars.plotdefs;
        if (ids().length || !definitions || typeof definitions !== 'object' || !Object.keys(definitions).length) {
            throw new Error(ideString('plotmigratenone'));
        }
        const match = SourceEditor.locateCollection(script);
        const items = SourceEditor.locateItems(script, vars);
        if (
            !match ||
            (match.kind === 'array' && !Array.isArray(definitions)) ||
            items.length !== Object.keys(definitions).length ||
            (script.match(/\bplotdefs\b/g) || []).length !== 1
        ) {
            throw new Error(ideString('plotmigrateinvalid'));
        }
        function problem(node, value, path) {
            if (node.type === 'expression') {
                if (
                    /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/.test(node.raw) &&
                    isRef(value) &&
                    value.ref === node.raw
                ) {
                    return null;
                }
                const constant = constantNumber(node.raw);
                if (constant !== undefined && constant === value) {
                    return null;
                }
                if (constant !== undefined) {
                    return ideString('migrateconstant', {
                        path,
                        expression: node.raw,
                        constant,
                        value: JSON.stringify(value)
                    });
                }
                const advice = /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/.test(node.raw)
                    ? ideString('migraterefadvice')
                    : ideString('migrateexpradvice');
                return path + ': "' + node.raw + '". ' + advice;
            }
            if (node.type === 'array') {
                if (!Array.isArray(value) || node.items.length !== value.length) {
                    return ideString('migratestructure', path);
                }
                for (let i = 0; i < node.items.length; i++) {
                    const error = problem(node.items[i], value[i], path + '[' + i + ']');
                    if (error) {
                        return error;
                    }
                }
                return null;
            }
            if (node.type === 'object') {
                if (!value || typeof value !== 'object' || Array.isArray(value)) {
                    return ideString('migratestructure', path);
                }
                for (const entry of node.entries) {
                    const error = problem(entry.node, value[entry.key], path + '.' + entry.key);
                    if (error) {
                        return error;
                    }
                }
                return null;
            }
            return node.type === 'literal' && node.value === value ? null : ideString('migratevalue', path);
        }
        const next = {};
        items.forEach((item, index) => {
            const key = match.kind === 'object' ? item.key : index;
            if (!Object.prototype.hasOwnProperty.call(definitions, key)) {
                throw new Error(ideString('migratemismatch', item.name));
            }
            const definition = clone(definitions[key]);
            const ast = SourceEditor.parseObject(item.text);
            if (!item.name) {
                throw new Error(ideString('migratenoname', index + 1));
            }
            if (!validId(item.name)) {
                throw new Error(ideString('migrateinvalidid', {name: item.name, index: index + 1}));
            }
            if (Object.prototype.hasOwnProperty.call(next, item.name)) {
                throw new Error(ideString('migrateduplicate', item.name));
            }
            const error = problem(ast, definition, item.name);
            if (error) {
                throw new Error(ideString('migrateerror', {name: item.name, error}));
            }
            delete definition.name;
            delete definition.engine;
            next[item.name] = {engine: item.engine, definition};
        });
        const start = script.lastIndexOf('plotdefs', match.start);
        if (start < 0 || !/^plotdefs\s*=\s*$/.test(script.slice(start, match.start))) {
            throw new Error(ideString('plotmigrateisolate'));
        }
        let end = match.end + 1;
        while (/\s/.test(script[end] || '') && end < script.length) {
            end++;
        }
        if (script[end] === ';') {
            end++;
        }
        if (!window.confirm(ideString('plotmigrateconfirm', items.length))) {
            return null;
        }
        context.plots = next;
        delete context.output_vars.plotdefs;
        outputVars = context.output_vars;
        notify();
        return script.slice(0, start) + script.slice(end);
    }

    function source(id) {
        const entry = record(id);
        const overlay = document.createElement('div');
        overlay.className = 'jps-plotly-editor-overlay';
        Object.assign(overlay.style, {
            position: 'fixed',
            inset: '0',
            zIndex: '10000',
            background: 'rgba(0,0,0,.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
        });
        const dialog = document.createElement('div');
        Object.assign(dialog.style, {
            width: 'min(1000px,95vw)',
            height: 'min(800px,90vh)',
            background: '#fff',
            color: '#111',
            display: 'flex',
            flexDirection: 'column',
            padding: '12px',
            gap: '8px'
        });
        const title = document.createElement('strong');
        title.textContent = ideString('plotjsonheading', id);
        const host = document.createElement('div');
        host.style.cssText = 'flex:1 1 auto;min-height:0;';
        const error = document.createElement('div');
        error.setAttribute('role', 'alert');
        error.style.color = '#b00020';
        const actions = document.createElement('div');
        actions.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;';
        const cancel = document.createElement('button');
        cancel.className = 'btn btn-outline-secondary';
        cancel.textContent = ideString('cancel');
        const apply = document.createElement('button');
        apply.className = 'btn btn-primary';
        apply.textContent = ideString('apply');
        actions.append(cancel, apply);
        dialog.append(title, host, error, actions);
        overlay.appendChild(dialog);
        document.body.appendChild(overlay);
        // Show the stored plot record as a whole so the JSON can be copied and
        // pasted between contexts without losing its renderer type.
        const model = monaco.editor.createModel(
            JSON.stringify({engine: entry.engine, definition: entry.definition}, null, 2),
            'json'
        );
        const editor = monaco.editor.create(host, {
            model,
            automaticLayout: true,
            minimap: {enabled: false},
            scrollBeyondLastLine: false
        });
        function close() {
            editor.dispose();
            model.dispose();
            overlay.remove();
        }
        cancel.onclick = close;
        apply.onclick = () => {
            try {
                const record = parsePlotRecord(JSON.parse(editor.getValue()), entry.engine);
                entry.definition = record.definition;
                entry.engine = record.engine;
                close();
                notify();
            } catch (ex) {
                error.textContent = ex.message;
            }
        };
        overlay.onclick = (event) => {
            if (event.target === overlay) {
                close();
            }
        };
        editor.focus();
    }

    function registerResolvedPlot(definition, onPreview, index) {
        if (!definition || !definition.name) {
            return;
        }
        registered.set(definition.name, {onPreview, index});
    }
    function clearResolvedPlots() {
        registered.clear();
    }

    async function editPlotByName(id) {
        const entry = record(id);
        const definition = resolved(id);
        if (entry.engine === 'iframe' || entry.definition.type === 'iframe') {
            IframePlotEditor.open(
                Object.assign({}, clone(entry.definition), {name: id}),
                (edited) => {
                    entry.definition = edited;
                    entry.engine = 'iframe';
                    notify();
                },
                {outputVars}
            );
            return;
        }
        if (entry.engine === 'plotly') {
            const dataSources = {};
            const dataSourceOptions = [];
            Object.keys(outputVars).forEach((name) => {
                if (Array.isArray(outputVars[name]) && name !== 'plotdefs') {
                    dataSources[name] = outputVars[name];
                    dataSourceOptions.push({label: name, value: name});
                }
            });
            const traces = (definition.figure && definition.figure.data) || [];
            traces.forEach((trace, index) => {
                const original = (entry.definition.figure && entry.definition.figure.data[index]) || {};
                ['x', 'y', 'z', 'values', 'labels'].forEach((field) => {
                    if (!Array.isArray(trace[field])) {
                        return;
                    }
                    if (isRef(original[field])) {
                        trace[field + 'src'] = original[field].ref;
                    } else {
                        const key = '__inline_' + index + '_' + field;
                        dataSources[key] = trace[field];
                        dataSourceOptions.push({
                            label:
                                ideString('inlineprefix') +
                                (trace.name || ideString('editor_seriesnumber', index + 1)) +
                                '.' +
                                field,
                            value: key
                        });
                        trace[field + 'src'] = key;
                    }
                });
            });
            await ChartEditor.open(
                definition,
                (nextFigure) => {
                    const previous = entry.definition.figure || {};
                    const figure = clone(nextFigure);
                    figure.data = (figure.data || []).map((trace, index) => {
                        const old = (previous.data && previous.data[index]) || {};
                        Object.keys(trace).forEach((key) => {
                            if (!key.endsWith('src')) {
                                return;
                            }
                            const field = key.slice(0, -3);
                            const choice = trace[key];
                            if (
                                typeof choice === 'string' &&
                                !choice.startsWith('__inline_') &&
                                Object.prototype.hasOwnProperty.call(dataSources, choice)
                            ) {
                                trace[field] = {ref: choice};
                            } else if (
                                typeof choice === 'string' &&
                                choice.startsWith('__inline_') &&
                                Object.prototype.hasOwnProperty.call(dataSources, choice)
                            ) {
                                trace[field] = clone(
                                    choice === '__inline_' + index + '_' + field &&
                                        Object.prototype.hasOwnProperty.call(old, field)
                                        ? old[field]
                                        : dataSources[choice]
                                );
                            }
                            delete trace[key];
                        });
                        return trace;
                    });
                    entry.definition.figure = figure;
                    notify();
                },
                {dataSources, dataSourceOptions}
            );
        } else {
            const bindings = (entry.definition.samples || []).map((sample) => {
                const result = {};
                ['x_data', 'y_data'].forEach((key) => {
                    if (isRef(sample[key])) {
                        result[key] = sample[key].ref;
                    }
                });
                return result;
            });
            const sourceDefinition = Object.assign({}, clone(entry.definition), {name: id, engine: entry.engine});
            MathPlotEditor.open(
                sourceDefinition,
                (edited, nextBindings) => {
                    edited.samples = (edited.samples || []).map((sample, index) => {
                        ['x_data', 'y_data'].forEach((key) => {
                            if (nextBindings[index] && nextBindings[index][key]) {
                                sample[key] = {ref: nextBindings[index][key]};
                            }
                        });
                        return sample;
                    });
                    delete edited.name;
                    delete edited.engine;
                    entry.definition = edited;
                    notify();
                },
                {outputVars, bindings, functionDefinitions: availableFunctionDefinitions}
            );
        }
    }
    function editPlotByIndex(index) {
        return editPlotByName(ids()[index]);
    }
    function init() {
        /* The IDE owns the add button and context lifecycle. */
    }
    return {
        init,
        setContext,
        setOutputVars,
        setAvailableFunctionDefinitions,
        ids,
        hasLegacyPlots,
        resolved,
        insertNewPlot,
        pasteNewPlot,
        rename,
        remove,
        source,
        migrateLegacy,
        editPlotByName,
        editPlotByIndex,
        registerResolvedPlot,
        clearResolvedPlots
    };
});
