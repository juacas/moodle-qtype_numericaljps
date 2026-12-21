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
 * @module     qtype_numericaljps/jps/mathPlotEditor
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
define([
    'qtype_numericaljps/jps/mathPlotWidgetSafe',
    'qtype_numericaljps/jps/plotFullscreen',
    'qtype_numericaljps/jps/plotFunctionScope',
    'math'
], function (MathPlotWidget, PlotFullscreen, PlotFunctionScope, math) {
    'use strict';

    const editorString = (key, params) => M.util.get_string('jpside_editor_' + key, 'qtype_numericaljps', params);

    const shapes = ['circle', 'square', 'triangle', 'cross', 'x', 'sample', 'segment'].map((value) => ({
        value: value,
        label: editorString(value === 'x' ? 'crossx' : value)
    }));
    const lineStyles = ['solid', 'dashed', 'dotted', '.-'].map((value) => ({
        value: value,
        label: value === '.-' ? '.-' : editorString(value)
    }));
    const curves = [
        'linear',
        'basis',
        'cardinal',
        'catmull-rom',
        'monotone',
        'natural',
        'step',
        'step-before',
        'step-after'
    ].map((value) => ({
        value: value,
        label: editorString(
            value === 'step-before'
                ? 'stepbefore'
                : value === 'step-after'
                  ? 'stepafter'
                  : value === 'catmull-rom'
                    ? 'catmullrom'
                    : value
        )
    }));
    const clone = (value) => JSON.parse(JSON.stringify(value));
    const defaultMargin = {top: 20, right: 30, bottom: 40, left: 50};
    let activeHelp = null;

    /**
     * Check whether a value is a date recognized by MathPlot.
     * @param {*} value Candidate date string.
     * @returns {boolean} Whether the value is a valid ISO date.
     */
    function isIsoDateValue(value) {
        return (
            typeof value === 'string' &&
            /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(value) &&
            Number.isFinite(Date.parse(value))
        );
    }

    /**
     * Determine whether the plot's horizontal axis uses dates.
     * @param {Object} plot Draft plot definition.
     * @returns {boolean} Whether date controls should be shown for X limits.
     */
    function usesDateXDomain(plot) {
        if (plot.axes && plot.axes.xType === 'date') {
            return true;
        }
        const domains = [plot.xDomain, plot.axes && plot.axes.xDomain];
        if (domains.some((domain) => Array.isArray(domain) && domain.some(isIsoDateValue))) {
            return true;
        }
        return plot.samples.some((sample) => {
            if (Array.isArray(sample.x_data) && sample.x_data.some(isIsoDateValue)) {
                return true;
            }
            return Array.isArray(sample.points) && sample.points.some((point) => isIsoDateValue(point.x));
        });
    }

    /**
     * @param {*} value Candidate plot reference.
     * @returns {boolean} Whether the value is a variable reference.
     */
    function isRef(value) {
        return (
            value &&
            typeof value === 'object' &&
            !Array.isArray(value) &&
            Object.keys(value).length === 1 &&
            typeof value.ref === 'string'
        );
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
        if (Array.isArray(value)) {
            return value.map((item) => materialize(item, vars));
        }
        if (isRef(value)) {
            return materialize(resolvePath(value.ref, vars), vars);
        }
        if (value && typeof value === 'object') {
            const result = {};
            Object.keys(value).forEach((key) => {
                result[key] = materialize(value[key], vars);
            });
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
            if (depth > 8 || !value || typeof value !== 'object' || Array.isArray(value)) {
                return;
            }
            Object.keys(value).forEach((key) => {
                if (!prefix && key === 'plotdefs') {
                    return;
                }
                const path = prefix ? prefix + '.' + key : key;
                if (typeof value[key] === 'number' && Number.isFinite(value[key])) {
                    names.push(path);
                } else {
                    visit(value[key], path, depth + 1);
                }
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
        const timestamp = typeof value === 'number' ? value * 1000 : isIsoDateValue(value) ? Date.parse(value) : NaN;
        if (!Number.isFinite(timestamp)) {
            return '';
        }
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

    /**
     * @param {string} key English field language key.
     */
    function helpMessage(key) {
        const helpKey =
            key === 'from' || key === 'to'
                ? 'help_domain'
                : key === 'initialframex' || key === 'limitsx'
                  ? 'help_limitsx'
                  : key === 'initialframey' || key === 'limitsy'
                    ? 'help_limitsy'
                    : key === 'domainx'
                      ? 'help_domainx'
                      : key === 'domainy'
                        ? 'help_domain'
                        : key === 'gridstep'
                          ? 'help_gridstep'
                          : key === 'zoomlimits'
                            ? 'help_zoomlimits'
                            : 'help_' + key;
        return editorString(helpKey);
    }

    /** @returns {void} No parameters. */
    function closeHelp() {
        if (!activeHelp) {
            return;
        }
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
        if (top + height > viewportHeight - 8) {
            top = anchor.top - height - 6;
        }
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
        button.setAttribute('aria-label', editorString('help') + ': ' + editorString(label));
        button.addEventListener('click', (event) => {
            event.stopPropagation();
            if (activeHelp && activeHelp.button === button) {
                closeHelp();
                return;
            }
            closeHelp();
            const popover = element('span', 'jps-math-help-popover', button.title);
            popover.setAttribute('role', 'tooltip');
            document.body.appendChild(popover);
            placeHelp(button, popover);
            const onOutside = (outside) => {
                if (outside.target !== button && !popover.contains(outside.target)) {
                    closeHelp();
                }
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
        if (className) {
            node.className = className;
        }
        if (text !== undefined) {
            node.textContent = text;
        }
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
        const visibleLabel = editorString(label);
        row.appendChild(element('span', '', visibleLabel));
        let control;
        if (kind === 'select') {
            control = element('select');
            choices.forEach((choice) => {
                const option = element('option', '', choice.label || editorString(choice));
                option.value = choice.value === undefined ? choice : choice.value;
                control.appendChild(option);
            });
            control.value = value === null || value === undefined ? '' : String(value);
        } else {
            control = element('input');
            control.type = kind === 'boolean' ? 'checkbox' : kind;
            if (kind === 'boolean') {
                control.checked = Boolean(value);
            } else {
                control.value = value === null || value === undefined ? '' : String(value);
            }
            if (kind === 'number') {
                control.step = 'any';
            }
        }
        control.setAttribute('aria-label', visibleLabel);
        const eventName = kind === 'boolean' || kind === 'select' || kind === 'datetime-local' ? 'change' : 'input';
        control.addEventListener(eventName, () => {
            const next =
                kind === 'boolean'
                    ? control.checked
                    : kind === 'number'
                      ? control.value === ''
                          ? null
                          : Number(control.value)
                      : control.value;
            if (kind === 'number' && next !== null && !Number.isFinite(next)) {
                return;
            }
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
        const visibleLabel = editorString(label);
        row.appendChild(element('span', '', visibleLabel));
        const input = element('input');
        input.type = 'text';
        input.value = value === null || value === undefined ? '' : String(value);
        input.setAttribute('aria-label', visibleLabel);
        const list = element('datalist');
        list.id = 'jps-math-expression-vars-' + Math.random().toString(36).slice(2);
        names.forEach((name) => {
            const option = element('option');
            option.value = name;
            list.appendChild(option);
        });
        input.setAttribute('list', list.id);
        input.addEventListener('input', () => changed(input.value));
        row.append(input, list);
        row.appendChild(element('small', 'jps-math-expression-help', editorString('help_mathvariables')));
        helpButton(row, label);
        parent.appendChild(row);
        return input;
    }

    /**
     * @param {string} value CSS color value.
     */
    function pickerValue(value) {
        if (typeof value !== 'string' || !value.trim()) {
            return '#000000';
        }
        if (/^#[0-9a-f]{6}$/i.test(value)) {
            return value;
        }
        if (/^#[0-9a-f]{8}$/i.test(value)) {
            return value.slice(0, 7);
        }
        if (/^#[0-9a-f]{3}$/i.test(value)) {
            return (
                '#' +
                value
                    .slice(1)
                    .split('')
                    .map((part) => part + part)
                    .join('')
            );
        }
        if (/^#[0-9a-f]{4}$/i.test(value)) {
            return (
                '#' +
                value
                    .slice(1, 4)
                    .split('')
                    .map((part) => part + part)
                    .join('')
            );
        }
        const probe = element('span');
        probe.style.color = value;
        document.body.appendChild(probe);
        const rgb = window.getComputedStyle(probe).color.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        probe.remove();
        return rgb
            ? '#' +
                  rgb
                      .slice(1, 4)
                      .map((number) => Number(number).toString(16).padStart(2, '0'))
                      .join('')
            : '#000000';
    }

    /**
     * Read the opacity of a CSS color.
     * @param {string} value CSS color.
     * @returns {number} Percentage opacity.
     */
    function alphaValue(value) {
        if (typeof value !== 'string') {
            return 100;
        }
        const shortHex = value.trim().match(/^#[0-9a-f]{3}([0-9a-f])$/i);
        if (shortHex) {
            return Math.round((parseInt(shortHex[1], 16) / 15) * 100);
        }
        const hex = value.trim().match(/^#[0-9a-f]{6}([0-9a-f]{2})$/i);
        if (hex) {
            return Math.round((parseInt(hex[1], 16) / 255) * 100);
        }
        const rgba = value.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\s*\)/i);
        if (rgba) {
            return Math.round(Math.min(1, Math.max(0, Number(rgba[1]))) * 100);
        }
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
        const visibleLabel = editorString(label);
        row.appendChild(element('span', '', visibleLabel));
        const controls = element('div', 'jps-math-color-controls');
        const text = element('input');
        text.type = 'text';
        text.value = value || '';
        text.setAttribute('aria-label', visibleLabel);
        const picker = element('input');
        picker.type = 'color';
        picker.value = pickerValue(value);
        picker.setAttribute('aria-label', editorString('choosecolor', visibleLabel));
        const alphaRow = element('div', 'jps-math-alpha-controls');
        const alphaLabel = element('label', '', editorString('alpha'));
        const alpha = element('input');
        alpha.type = 'range';
        alpha.min = '0';
        alpha.max = '100';
        alpha.step = '1';
        alpha.value = String(alphaValue(value));
        alpha.setAttribute('aria-label', editorString('alphafor', visibleLabel));
        const alphaOutput = element('output', '', alpha.value + '%');
        alphaRow.append(alphaLabel, alpha, alphaOutput);
        /** Apply the RGB picker and alpha slider as a single CSS color. */
        function emitPickerColor() {
            const hex = picker.value;
            const opacity = Number(alpha.value) / 100;
            const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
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
        if (onRemove) {
            button(heading, '×', onRemove, 'jps-math-remove').title = editorString('delete');
        }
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
            if (match && !/^\s*\/\//.test(definition)) {
                names.push(match[1]);
            }
            return names;
        }, []);
        const numericNames = numericVariableNames(outputVars);
        const pointNames = Object.keys(outputVars).filter(
            (name) =>
                name !== 'plotdefs' &&
                Array.isArray(outputVars[name]) &&
                outputVars[name].length > 0 &&
                outputVars[name].every(
                    (point) =>
                        point &&
                        typeof point === 'object' &&
                        !Array.isArray(point) &&
                        Object.prototype.hasOwnProperty.call(point, 'x') &&
                        Object.prototype.hasOwnProperty.call(point, 'y')
                )
        );
        const inlinePoints = draft.samples.map((sample) => (Array.isArray(sample.points) ? clone(sample.points) : []));
        const hasInlinePoints = draft.samples.map((sample) => Array.isArray(sample.points));
        draft.samples.forEach((sample, index) => {
            ['x_data', 'y_data'].forEach((key) => {
                const bound = bindings[index] && bindings[index][key];
                const resolved = bound ? resolvePath(bound, outputVars) : undefined;
                if (Array.isArray(resolved)) {
                    sample[key] = clone(resolved);
                }
            });
        });
        const inlineValues = draft.samples.map((sample) => ({
            x_data: clone(Array.isArray(sample.x_data) ? sample.x_data : []),
            y_data: clone(Array.isArray(sample.y_data) ? sample.y_data : [])
        }));
        const sampleModes = draft.samples.map((sample) => {
            if (isRef(sample.points)) {
                return 'points';
            }
            return Array.isArray(sample.points) ? 'points' : 'vectors';
        });
        const vectorNames = Object.keys(outputVars).filter(
            (name) =>
                /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) &&
                name !== 'plotdefs' &&
                Array.isArray(outputVars[name]) &&
                outputVars[name].every((item) => item === null || typeof item === 'number' || typeof item === 'string')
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
            row.appendChild(element('span', '', editorString(label)));
            let value = index === null ? owner[key] : (owner[key] || [])[index];
            if (fieldOptions.allowAuto && (value === null || value === undefined || value === '')) {
                value = 'auto';
            }
            const refPath = isRef(value) ? value.ref : '';
            const choices = [{label: editorString('literalvalue'), value: ''}];
            if (fieldOptions.allowAuto) {
                choices.push({label: editorString('auto'), value: '__auto__'});
            }
            numericNames.forEach((name) => choices.push({label: name, value: name}));
            if (refPath && !numericNames.includes(refPath)) {
                choices.push({label: refPath, value: refPath});
            }
            const selector = element('select', 'jps-math-number-source');
            choices.forEach((choice) => {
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
            let literal =
                typeof resolved === 'number' && Number.isFinite(resolved)
                    ? resolved
                    : typeof resolved === 'string'
                      ? resolved
                      : fieldOptions.defaultValue === undefined
                        ? null
                        : fieldOptions.defaultValue;
            input.value = literal === null ? '' : String(literal);
            input.disabled = Boolean(refPath || value === 'auto');
            const visibleLabel = editorString(label);
            input.setAttribute('aria-label', visibleLabel);
            selector.setAttribute('aria-label', editorString('fieldsourcefor', visibleLabel));

            const store = (next) => {
                if (index === null) {
                    owner[key] = next;
                } else {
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
                    if (isRef(current) || current === 'auto') {
                        store(literal);
                    }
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
                    if (
                        typeof evaluated !== 'number' ||
                        !Number.isFinite(evaluated) ||
                        (fieldOptions.maxValue !== undefined && evaluated > fieldOptions.maxValue)
                    ) {
                        return;
                    }
                    // Store source expressions so plots use current context values when rendered.
                    next = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw) ? evaluated : raw;
                }
                literal = next;
                store(next);
                if (next === 'auto') {
                    selector.value = '__auto__';
                    input.disabled = true;
                }
                refreshPreview();
            });
            row.append(selector, input);
            helpButton(row, label, editorString('help_literalexpression'));
            parent.appendChild(row);
            return {
                input: input,
                selector: selector,
                disable: (disabled) => {
                    input.disabled = disabled || Boolean(selector.value);
                    selector.disabled = disabled;
                },
                setValue: (next) => {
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
            const heading = element('div', 'jps-math-range-heading');
            heading.appendChild(element('strong', 'jps-math-range-title', editorString(title)));
            group.appendChild(heading);
            const endpoints = element('div', 'jps-math-range-endpoints');
            const controls = ['from', 'to'].map((label, index) => {
                const value = (owner[key] || [])[index];
                if (!options.dateDomain || isRef(value)) {
                    return numericField(endpoints, label, owner, key, index, options.numericFieldOptions);
                }
                const input = field(endpoints, label, toLocalDateTimeInput(value), 'datetime-local', null, (next) => {
                    owner[key] = owner[key] || [null, null];
                    owner[key][index] = next === '' ? null : fromLocalDateTimeInput(next);
                    refreshPreview();
                });
                input.step = '0.001';
                return {
                    input: input,
                    disable: (disabled) => {
                        input.disabled = disabled;
                    },
                    setValue: (next) => {
                        input.value = toLocalDateTimeInput(next);
                    }
                };
            });
            if (options.copyCurrent) {
                button(
                    heading,
                    editorString('copycurrentframe'),
                    () => options.copyCurrent(controls),
                    'btn btn-outline-secondary btn-sm jps-math-copy-frame'
                );
            }
            group.appendChild(endpoints);
            parent.appendChild(group);
            return controls;
        }

        const overlay = element('div', 'jps-math-editor-overlay');
        const dialog = element('div', 'jps-math-editor-dialog');
        const toolbar = element('div', 'jps-math-toolbar');
        toolbar.appendChild(element('strong', '', editorString('matheditortitle', definition.name || '')));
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

        /** @returns {void} No parameters. */
        function refreshPreview() {
            error.textContent = validationError || '';
            if (validationError) {
                return;
            }
            try {
                const view = Object.assign({}, draft, {
                    width: 'auto',
                    height: 'auto',
                    margin: Object.assign({}, defaultMargin, draft.margin)
                });
                const previewDefinition = materialize(view, outputVars);
                previewDefinition.jpsFunctionDefinitions = PlotFunctionScope.functionDefinitionsForPlot(
                    previewDefinition,
                    functionDefinitions
                );
                delete previewDefinition.onViewChange;
                const functionScope = PlotFunctionScope.forPlot(outputVars, previewDefinition, functionDefinitions);
                if (widget) {
                    widget.functionScope = functionScope;
                    widget.update(previewDefinition);
                } else {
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
            if (widget && widget._resizeObserver) {
                widget._resizeObserver.disconnect();
            }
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
                if (activeHelp) {
                    closeHelp();
                } else {
                    close();
                }
            }
        }
        document.addEventListener('keydown', escape);
        button(actions, editorString('cancel'), close, 'btn btn-outline-secondary');
        button(
            actions,
            editorString('apply'),
            () => {
                if (validationError || previewError) {
                    error.textContent = validationError || previewError;
                    return;
                }
                try {
                    ['samples', 'piecewiseFunctions', 'axes', 'margin'].forEach((key) => {
                        if (
                            !Object.prototype.hasOwnProperty.call(definition, key) &&
                            draft[key] &&
                            Object.keys(draft[key]).length === 0
                        ) {
                            delete draft[key];
                        }
                    });
                    onApply(draft, bindings);
                    close();
                } catch (ex) {
                    error.textContent = ex.message;
                }
            },
            'btn btn-primary'
        );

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
            const choices = [{label: editorString('inlineseries'), value: ''}].concat(
                vectorNames.map((name) => ({label: name, value: name}))
            );
            const select = field(
                holder,
                key === 'x_data' ? 'xvalues' : 'yvalues',
                current || '',
                'select',
                choices,
                (name) => {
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
                }
            );
            if (current && !vectorNames.includes(current)) {
                const option = element('option', '', current);
                option.value = current;
                select.appendChild(option);
                select.value = current;
            }
            const inline = element('input', 'jps-math-inline');
            inline.type = 'text';
            inline.placeholder = '[0, 1, 2]';
            inline.title = editorString('inlinejsonvalues');
            inline.value = JSON.stringify(Array.isArray(sample[key]) ? sample[key] : []);
            inline.addEventListener('change', () => {
                try {
                    const values = JSON.parse(inline.value);
                    if (!Array.isArray(values)) {
                        throw new Error(editorString('invalidarray'));
                    }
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
            helpButton(inlineRow, key === 'x_data' ? 'xvalues' : 'yvalues', editorString('help_inlinevalues'));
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
            const pointChoices = [{label: editorString('inlineseries'), value: ''}].concat(
                pointNames.map((name) => ({label: name, value: name}))
            );
            const pointsRef = isRef(sample.points) ? sample.points.ref : '';
            const pointsSelect = field(parent, 'pointseries', pointsRef, 'select', pointChoices, (name) => {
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
            if (pointsRef) {
                return;
            }
            const table = element('table', 'jps-math-points');
            const head = element('tr');
            ['xcoordinate', 'ycoordinate', 'label', 'attributes', ''].forEach((text) => {
                const cell = element('th', '', text ? editorString(text) : '');
                if (text) {
                    const message =
                        text === 'label'
                            ? editorString('help_pointlabel')
                            : text === 'attributes'
                              ? editorString('help_pointattributes')
                              : editorString('help_pointcoordinate', editorString(text));
                    helpButton(cell, text, message);
                }
                head.appendChild(cell);
            });
            table.appendChild(head);
            points.forEach((point, index) => {
                const row = element('tr');
                ['x', 'y', 'label'].forEach((key) => {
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
                attributes.setAttribute('aria-label', editorString('pointattributesnumber', index + 1));
                attributes.placeholder = '{"color":"red"}';
                attributes.value = JSON.stringify(
                    Object.fromEntries(Object.entries(point).filter(([key]) => !['x', 'y', 'label'].includes(key)))
                );
                attributes.addEventListener('change', () => {
                    try {
                        const next = JSON.parse(attributes.value);
                        if (
                            !next ||
                            Array.isArray(next) ||
                            typeof next !== 'object' ||
                            ['x', 'y', 'label', '__proto__', 'constructor', 'prototype'].some((key) =>
                                Object.prototype.hasOwnProperty.call(next, key)
                            )
                        ) {
                            throw new Error(editorString('pointattributesinvalid'));
                        }
                        Object.keys(point)
                            .filter((key) => !['x', 'y', 'label'].includes(key))
                            .forEach((key) => delete point[key]);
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
                button(
                    remove,
                    '×',
                    () => {
                        points.splice(index, 1);
                        renderControls();
                    },
                    'jps-math-remove'
                );
                row.appendChild(remove);
                table.appendChild(row);
            });
            const scroll = element('div', 'jps-math-points-scroll');
            scroll.appendChild(table);
            parent.appendChild(scroll);
            button(parent, editorString('addpoint'), () => {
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
            const heading = element('h2', '', editorString('formatconflict', editorString(sourceLabel)));
            const text = editorString('formatconflictmessage');
            const message = element('p', '', text);
            const actions = element('div', 'jps-math-format-warning-actions');
            const previous = document.activeElement;
            let settled = false;
            const finish = (action) => {
                if (settled) {
                    return;
                }
                settled = true;
                document.removeEventListener('keydown', onKeyDown, true);
                overlay.remove();
                if (previous && previous.focus) {
                    previous.focus();
                }
                choose(action);
            };
            const onKeyDown = (event) => {
                if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    finish('cancel');
                }
            };
            button(actions, editorString('cancel'), () => finish('cancel'), 'btn btn-outline-secondary');
            button(actions, editorString('transformdata'), () => finish('transform'), 'btn btn-primary');
            const ignoredFormat = sourceLabel === 'xypoints' ? editorString('xypoints') : editorString('xyarrays');
            button(actions, editorString('ignoreformat', ignoredFormat), () => finish('ignore'), 'btn btn-secondary');
            dialog.append(heading, message, actions);
            overlay.appendChild(dialog);
            overlay.addEventListener('click', (event) => {
                if (event.target === overlay) {
                    finish('cancel');
                }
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
            const hasVectors =
                xValues.length > 0 ||
                yValues.length > 0 ||
                Boolean(bindings[index] && (bindings[index].x_data || bindings[index].y_data));
            const sourceHasData = targetPoints ? hasVectors : hasPoints;
            const sourceLabel = targetPoints ? 'xyarrays' : 'xypoints';

            const applySwitch = (action) => {
                if (targetPoints) {
                    if (action === 'transform') {
                        sample.points = Array.from({length: Math.min(xValues.length, yValues.length)}, (_, i) => ({
                            x: xValues[i],
                            y: yValues[i]
                        }));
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
                        sample.x_data = points.map((point) => point && point.x);
                        sample.y_data = points.map((point) => point && point.y);
                    } else if (action === 'ignore') {
                        sample.x_data = Array.isArray(sample.x_data) ? sample.x_data : [];
                        sample.y_data = Array.isArray(sample.y_data) ? sample.y_data : [];
                    } else if (!hasVectors) {
                        sample.x_data = [];
                        sample.y_data = [];
                    }
                    inlineValues[index] = {x_data: clone(sample.x_data), y_data: clone(sample.y_data)};
                    delete sample.points;
                    if (action === 'transform') {
                        bindings[index] = {};
                    }
                }
                sampleModes[index] = mode;
                validationError = null;
                renderControls();
            };

            if (sampleModes[index] === mode && !sourceHasData) {
                return;
            }
            if (sourceHasData) {
                confirmFormatChange(sourceLabel, (action) => {
                    if (action !== 'cancel') {
                        applySwitch(action);
                    } else if (onCancel) {
                        onCancel();
                    }
                });
            } else {
                applySwitch('switch');
            }
        }

        /** @returns {void} No parameters. */
        function renderSamples() {
            button(
                controls,
                editorString('addseries'),
                () => {
                    draft.samples.push({
                        label: editorString('seriesnumber', draft.samples.length + 1),
                        x_data: [0, 1, 2],
                        y_data: [0, 1, 4],
                        style: {shape: 'segment', color: '#2176bd'}
                    });
                    bindings.push({});
                    inlineValues.push({x_data: [0, 1, 2], y_data: [0, 1, 4]});
                    sampleModes.push('vectors');
                    inlinePoints.push([]);
                    hasInlinePoints.push(false);
                    renderControls();
                },
                'jps-math-add'
            );
            draft.samples.forEach((sample, index) => {
                sample.style = sample.style || {};
                const panel = card(controls, sample.label || editorString('seriesnumber', index + 1), () => {
                    draft.samples.splice(index, 1);
                    bindings.splice(index, 1);
                    inlineValues.splice(index, 1);
                    sampleModes.splice(index, 1);
                    inlinePoints.splice(index, 1);
                    hasInlinePoints.splice(index, 1);
                    renderControls();
                });
                field(panel, 'label', sample.label, 'text', null, (value) => setValue(sample, 'label', value));
                const dataControls = element('div', 'jps-math-series-data');
                const hasPointData = isRef(sample.points) || (Array.isArray(sample.points) && sample.points.length > 0);
                const hasVectorData =
                    (Array.isArray(sample.x_data) && sample.x_data.length > 0) ||
                    (Array.isArray(sample.y_data) && sample.y_data.length > 0) ||
                    Boolean(bindings[index] && (bindings[index].x_data || bindings[index].y_data));
                if (hasPointData && hasVectorData) {
                    dataControls.appendChild(
                        element('small', 'jps-math-series-note', editorString('mixedformatswarning'))
                    );
                }
                const tabs = element('div', 'jps-math-series-tabs');
                tabs.setAttribute('role', 'tablist');
                [
                    ['points', 'xypoints'],
                    ['vectors', 'xyarrays']
                ].forEach(([mode, label]) => {
                    const tabButton = button(
                        tabs,
                        editorString(label),
                        () => switchSampleMode(sample, index, mode),
                        'jps-math-series-tab' + (sampleModes[index] === mode ? ' active' : '')
                    );
                    tabButton.setAttribute('role', 'tab');
                    tabButton.setAttribute('aria-selected', sampleModes[index] === mode ? 'true' : 'false');
                    tabButton.title = helpMessage('dataformat');
                });
                helpButton(tabs, 'dataformat');
                dataControls.appendChild(tabs);
                if (sampleModes[index] === 'points') {
                    pointsTable(dataControls, sample, index);
                } else {
                    vectorField(dataControls, sample, index, 'x_data');
                    vectorField(dataControls, sample, index, 'y_data');
                }
                dataControls.addEventListener('focusin', (event) => {
                    if (event.target.closest('.jps-math-series-tabs, .jps-math-help')) {
                        return;
                    }
                    const hasPointData =
                        isRef(sample.points) || (Array.isArray(sample.points) && sample.points.length > 0);
                    const hasVectorData =
                        (Array.isArray(sample.x_data) && sample.x_data.length > 0) ||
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
                field(panel, 'shape', style.shape || 'circle', 'select', shapes, (value) =>
                    setValue(style, 'shape', value)
                );
                colorField(panel, 'color', style.color || '#2176bd', (value) => setValue(style, 'color', value));
                colorField(panel, 'fill', style.fill || '', (value) => setValue(style, 'fill', value));
                numericField(panel, 'size', style, 'size', null, {defaultValue: 5});
                numericField(panel, 'width', style, 'width', null, {defaultValue: 2});
                field(panel, 'line', style.lineStyle || 'solid', 'select', lineStyles, (value) =>
                    setValue(style, 'lineStyle', value)
                );
                field(panel, 'curve', style.curveType || 'linear', 'select', curves, (value) =>
                    setValue(style, 'curveType', value)
                );
            });
        }

        /** @returns {void} No parameters. */
        function renderFunctions() {
            button(
                controls,
                editorString('definitions'),
                () => showFunctionDefinitions(),
                'jps-math-definitions-button'
            );
            button(
                controls,
                editorString('addfunction'),
                () => {
                    draft.piecewiseFunctions.push({
                        expr: 'sin(x)',
                        domain: [-5, 5],
                        samples: 100,
                        color: '#2176bd',
                        width: 2,
                        lineStyle: 'solid'
                    });
                    renderControls();
                },
                'jps-math-add'
            );
            draft.piecewiseFunctions.forEach((fn, index) => {
                fn.domain = Array.isArray(fn.domain) ? fn.domain : [-5, 5];
                const panel = card(controls, fn.label || editorString('functionnumber', index + 1), () => {
                    draft.piecewiseFunctions.splice(index, 1);
                    renderControls();
                });
                expressionField(
                    panel,
                    'expression',
                    fn.expr,
                    [...new Set([...PlotFunctionScope.variableNames(outputVars), ...availableMathFunctions])],
                    (value) => setValue(fn, 'expr', value)
                );
                field(panel, 'label', fn.label, 'text', null, (value) => setValue(fn, 'label', value));
                rangeGroup(panel, 'domainx', fn, 'domain', 'function-x-domain', {
                    numericFieldOptions: {allowNegative: true}
                });
                const sampling = element('div', 'jps-math-sampling-group');
                numericField(sampling, 'step', fn, 'step', null);
                numericField(sampling, 'samples', fn, 'samples', null, {defaultValue: 100, maxValue: 20000});
                panel.appendChild(sampling);
                colorField(panel, 'color', fn.color || '#2176bd', (value) => setValue(fn, 'color', value));
                numericField(panel, 'width', fn, 'width', null, {defaultValue: 2});
                field(panel, 'line', fn.lineStyle || 'solid', 'select', lineStyles, (value) =>
                    setValue(fn, 'lineStyle', value)
                );
            });
        }

        /** Show generated Math.js functions in a separate dialog. */
        function showFunctionDefinitions() {
            const backdrop = element('div', 'jps-math-function-dialog-overlay');
            const panel = element('section', 'jps-math-function-dialog');
            panel.setAttribute('role', 'dialog');
            panel.setAttribute('aria-modal', 'true');
            const heading = element('h2', '', editorString('availabledefinitions'));
            const description = element(
                'p',
                '',
                functionDefinitions.length
                    ? editorString('functiondefinitionshint')
                    : editorString('nofunctiondefinitions')
            );
            const source = element('textarea', 'form-control');
            source.readOnly = true;
            source.rows = Math.min(18, Math.max(5, functionDefinitions.length * 2));
            source.setAttribute('aria-label', editorString('mathjsdefinitions'));
            source.value = functionDefinitions.length ? functionDefinitions.join('\n') : '';
            const close = button(
                panel,
                editorString('close'),
                () => {
                    document.removeEventListener('keydown', onKeydown);
                    backdrop.remove();
                },
                'jps-math-button'
            );
            /**
             * Close the dialog on Escape.
             * @param {KeyboardEvent} event Keyboard event.
             */
            function onKeydown(event) {
                if (event.key === 'Escape' && backdrop.isConnected) {
                    close.click();
                }
            }
            panel.prepend(heading, description, source);
            backdrop.appendChild(panel);
            backdrop.addEventListener('click', (event) => {
                if (event.target === backdrop) {
                    close.click();
                }
            });
            document.addEventListener('keydown', onKeydown);
            document.body.appendChild(backdrop);
            close.focus();
        }

        /** @returns {void} No parameters. */
        function renderStyle() {
            const view = card(controls, editorString('view'));
            numericField(view, 'widthplot', draft, 'width', null, {allowAuto: true});
            numericField(view, 'heightplot', draft, 'height', null, {allowAuto: true});
            field(view, 'background', draft.backgroundColor || '#ffffff', 'text', null, (value) =>
                setValue(draft, 'backgroundColor', value)
            );
            field(
                view,
                'grid',
                draft.showGrid === null || draft.showGrid === undefined ? true : draft.showGrid,
                'boolean',
                null,
                (value) => setValue(draft, 'showGrid', value)
            );
            field(
                view,
                'legend',
                draft.legendPosition || 'none',
                'select',
                [
                    {value: 'none', label: editorString('none')},
                    {value: 'footer', label: editorString('footer')},
                    {value: 'header', label: editorString('header')},
                    {value: 'top-right', label: editorString('topright')}
                ],
                (value) => setValue(draft, 'legendPosition', value)
            );
            [
                ['forceAspectRatio', 'aspectratio'],
                ['showPointLabels', 'pointlabels'],
                ['showCursorReadout', 'cursorreadout'],
                ['enableZoomPan', 'zoompan'],
                ['highlightAxes', 'highlightaxes']
            ].forEach(([key, label]) =>
                field(view, label, draft[key], 'boolean', null, (value) => setValue(draft, key, value))
            );
            const domains = card(view, editorString('scaleview'));
            const legacyXDomain = Array.isArray(draft.xDomain)
                ? draft.xDomain
                : Array.isArray(draft.axes.xDomain)
                  ? draft.axes.xDomain
                  : [-5, 5];
            const legacyYDomain = Array.isArray(draft.yDomain)
                ? draft.yDomain
                : Array.isArray(draft.axes.yDomain)
                  ? draft.axes.yDomain
                  : [-5, 5];
            draft.initialFrame = draft.initialFrame || {
                xDomain: clone(legacyXDomain),
                yDomain: clone(legacyYDomain)
            };
            const frameControls = {x: [], y: []};
            let autoScaleX = draft.autoScaleX === undefined ? Boolean(draft.autoScale) : Boolean(draft.autoScaleX);
            let autoScaleY = draft.autoScaleY === undefined ? Boolean(draft.autoScale) : Boolean(draft.autoScaleY);
            const updateFrameControls = () => {
                frameControls.x.forEach((control) => control.disable(autoScaleX));
                frameControls.y.forEach((control) => control.disable(autoScaleY));
            };
            const setAutoScale = (axis, value) => {
                if (axis === 'x') {
                    autoScaleX = value;
                    setValue(draft, 'autoScaleX', value);
                } else {
                    autoScaleY = value;
                    setValue(draft, 'autoScaleY', value);
                }
                updateFrameControls();
            };
            field(domains, 'autoscalex', autoScaleX, 'boolean', null, (value) => {
                setAutoScale('x', value);
            });
            field(domains, 'autoscaley', autoScaleY, 'boolean', null, (value) => {
                setAutoScale('y', value);
            });
            const dateDomain = usesDateXDomain(draft);
            const copyCurrentFrame = (axis, controlsForAxis) => {
                const domainProperty = axis === 'x' ? 'currentXDomain' : 'currentYDomain';
                if (!widget || !Array.isArray(widget[domainProperty])) {
                    return;
                }
                const key = axis === 'x' ? 'xDomain' : 'yDomain';
                const isDateDomain = axis === 'x' && usesDateXDomain(draft);
                draft.initialFrame[key] = widget[domainProperty].map((endpoint) =>
                    isDateDomain ? new Date(endpoint * 1000).toISOString() : endpoint
                );
                controlsForAxis.forEach((control, index) => control.setValue(draft.initialFrame[key][index]));
            };
            frameControls.x.push(
                ...rangeGroup(domains, 'initialframex', draft.initialFrame, 'xDomain', 'initial-frame-x', {
                    dateDomain: dateDomain,
                    numericFieldOptions: {allowNegative: true},
                    copyCurrent: (controlsForAxis) => copyCurrentFrame('x', controlsForAxis)
                })
            );
            frameControls.y.push(
                ...rangeGroup(domains, 'initialframey', draft.initialFrame, 'yDomain', 'initial-frame-y', {
                    numericFieldOptions: {allowNegative: true},
                    copyCurrent: (controlsForAxis) => copyCurrentFrame('y', controlsForAxis)
                })
            );
            updateFrameControls();
            const grid = card(controls, editorString('gridzoom'));
            rangeGroup(grid, 'limitsx', draft, 'xDomain', 'limits-x', {
                dateDomain: dateDomain,
                numericFieldOptions: {allowNegative: true}
            });
            rangeGroup(grid, 'limitsy', draft, 'yDomain', 'limits-y', {
                numericFieldOptions: {allowNegative: true}
            });
            const tickGroup = element('div', 'jps-math-range-group');
            tickGroup.appendChild(element('strong', 'jps-math-range-title', editorString('gridstep')));
            const tickEndpoints = element('div', 'jps-math-range-endpoints');
            numericField(tickEndpoints, 'xcoordinate', draft, 'gridTickSize', 0);
            numericField(tickEndpoints, 'ycoordinate', draft, 'gridTickSize', 1);
            grid.appendChild(tickGroup);
            tickGroup.appendChild(tickEndpoints);
            rangeGroup(grid, 'zoomlimits', draft, 'zoomScaleExtent', 'zoom-scale');
            const axes = card(controls, editorString('axes'));
            field(
                axes,
                'axisstyle',
                draft.axes.style || 'frame',
                'select',
                [
                    {value: 'frame', label: editorString('frame')},
                    {value: 'arrow', label: editorString('arrow')}
                ],
                (value) => setValue(draft.axes, 'style', value)
            );
            [
                ['xLabel', 'xlabel'],
                ['yLabel', 'ylabel'],
                ['font', 'font'],
                ['labelColor', 'labelcolor']
            ].forEach(([key, label]) =>
                field(axes, label, draft.axes[key], 'text', null, (value) => setValue(draft.axes, key, value))
            );
            field(axes, 'color', draft.axes.color || '#000000', 'text', null, (value) =>
                setValue(draft.axes, 'color', value)
            );
            numericField(axes, 'width', draft.axes, 'width', null, {defaultValue: 1});
            field(axes, 'line', draft.axes.lineStyle || 'solid', 'select', lineStyles, (value) =>
                setValue(draft.axes, 'lineStyle', value)
            );
            const highlight = card(controls, editorString('highlightedaxes'));
            field(highlight, 'color', draft.highlightAxesColor || '#000000', 'text', null, (value) =>
                setValue(draft, 'highlightAxesColor', value)
            );
            numericField(highlight, 'width', draft, 'highlightAxesWidth', null, {defaultValue: 2});
            numericField(highlight, 'opacity', draft, 'highlightAxesOpacity', null, {defaultValue: 1});
            const margins = card(controls, editorString('margins'));
            [
                ['top', 'margintop'],
                ['right', 'marginright'],
                ['bottom', 'marginbottom'],
                ['left', 'marginleft']
            ].forEach(([side, label]) => numericField(margins, label, draft.margin, side, null));
        }

        /** @returns {void} No parameters. */
        function renderControls() {
            closeHelp();
            nav.replaceChildren();
            controls.replaceChildren();
            [
                ['samples', 'series'],
                ['functions', 'functions'],
                ['style', 'styleaxes']
            ].forEach(([id, label]) =>
                button(
                    nav,
                    editorString(label),
                    () => {
                        tab = id;
                        renderControls();
                    },
                    'jps-math-nav-button' + (tab === id ? ' active' : '')
                )
            );
            if (tab === 'samples') {
                renderSamples();
            } else if (tab === 'functions') {
                renderFunctions();
            } else {
                renderStyle();
            }
            refreshPreview();
        }

        renderControls();
        if (window.requestAnimationFrame) {
            resizeFrame = window.requestAnimationFrame(() => {
                resizeFrame = null;
                if (widget) {
                    widget.resize();
                }
            });
        }
        return {close: close};
    }

    return {open: open};
});
