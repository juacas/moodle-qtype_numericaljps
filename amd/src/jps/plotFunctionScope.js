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
 * @module     qtype_numericaljps/jps/plotFunctionScope
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/**
 * Build the minimal real-scalar context scope needed by MathPlot function expressions.
 * @module qtype_numericaljps/jps/plotFunctionScope
 */
define([], function () {
    'use strict';

    const reserved = new Set([
        'x',
        'pi',
        'e',
        'i',
        'tau',
        'phi',
        'sqrt2',
        'inf',
        'Infinity',
        'NaN',
        'true',
        'false',
        'null'
    ]);
    const numericKeys = new Set([
        'x',
        'y',
        'x_data',
        'y_data',
        'width',
        'height',
        'step',
        'samples',
        'size',
        'gridTickSize',
        'xDomain',
        'yDomain',
        'domain',
        'zoomScaleExtent',
        'forceAspectRatio',
        'top',
        'right',
        'bottom',
        'left',
        'highlightAxesWidth',
        'highlightAxesOpacity',
        'opacity'
    ]);

    /**
     * Collect variable paths from a Math.js expression.
     * @param {string} expression Math.js source expression.
     * @param {Set<string>} names Set receiving the variable paths.
     */
    function collectExpressionVariables(expression, names) {
        if (typeof expression !== 'string') {
            return;
        }
        let quote = '';
        let escaped = false;
        for (let index = 0; index < expression.length;) {
            const char = expression[index];
            if (quote) {
                if (escaped) {
                    escaped = false;
                } else if (char === '\\') {
                    escaped = true;
                } else if (char === quote) {
                    quote = '';
                }
                index++;
                continue;
            }
            if (char === '"' || char === "'") {
                quote = char;
                index++;
                continue;
            }
            if (!/[A-Za-z_]/.test(char)) {
                index++;
                continue;
            }
            const start = index++;
            while (index < expression.length && /[A-Za-z0-9_]/.test(expression[index])) {
                index++;
            }
            while (expression[index] === '.' && /[A-Za-z_]/.test(expression[index + 1] || '')) {
                index++;
                while (index < expression.length && /[A-Za-z0-9_]/.test(expression[index])) {
                    index++;
                }
            }
            const name = expression.slice(start, index);
            let next = index;
            while (next < expression.length && /\s/.test(expression[next])) {
                next++;
            }
            if (next < expression.length && expression[next] === '(') {
                continue;
            }
            if (reserved.has(name)) {
                continue;
            }
            names.add(name);
        }
    }

    /**
     * Find identifiers referenced as variables in MathPlot function expressions.
     * @param {Object} definition Plot definition.
     * @returns {Set<string>} Referenced identifiers.
     */
    function expressionVariables(definition) {
        const names = new Set();
        const functions = Array.isArray(definition && definition.piecewiseFunctions)
            ? definition.piecewiseFunctions
            : [];
        functions.forEach((fn) => {
            collectExpressionVariables(fn.expr, names);
        });
        const visit = (value, key) => {
            if (Array.isArray(value)) {
                value.forEach((child) => visit(child, key));
                return;
            }
            if (value && typeof value === 'object') {
                Object.keys(value).forEach((childKey) => visit(value[childKey], childKey));
                return;
            }
            if (
                numericKeys.has(key) &&
                value !== 'auto' &&
                !(typeof value === 'string' && /^\d{4}-\d\d-\d\d(?:T|$)/.test(value))
            ) {
                collectExpressionVariables(value, names);
            }
        };
        visit(definition, '');
        return names;
    }

    /**
     * List available real scalar variables and object paths for expression completion.
     * @param {Object} variables Context output variables.
     * @returns {string[]} Names of selectable scalar variables.
     */
    function variableNames(variables) {
        const names = [];
        const visit = (value, prefix, depth) => {
            if (depth > 8 || !value || typeof value !== 'object' || Array.isArray(value)) {
                return;
            }
            Object.keys(value).forEach((key) => {
                if (
                    !/^[A-Za-z_][A-Za-z0-9_]*$/.test(key) ||
                    ['__proto__', 'prototype', 'constructor'].includes(key) ||
                    (!prefix && (key === 'plotdefs' || reserved.has(key)))
                ) {
                    return;
                }
                const path = prefix ? prefix + '.' + key : key;
                if (typeof value[key] === 'number' && Number.isFinite(value[key])) {
                    names.push(path);
                } else {
                    visit(value[key], path, depth + 1);
                }
            });
        };
        visit(variables, '', 0);
        return names;
    }

    /**
     * Build a Math.js object scope containing only selected scalar paths.
     * @param {Object} variables Context variables.
     * @param {string[]} [names] Scalar paths to include.
     * @returns {Object} Projected Math.js scope.
     */
    function scopeForVariables(variables, names) {
        const scope = {};
        (names || variableNames(variables)).forEach((path) => {
            const parts = path.split('.');
            let value = variables;
            for (const part of parts) {
                if (!value || typeof value !== 'object' || !Object.prototype.hasOwnProperty.call(value, part)) {
                    value = undefined;
                    break;
                }
                value = value[part];
            }
            if (typeof value !== 'number' || !Number.isFinite(value)) {
                return;
            }
            let target = scope;
            parts.slice(0, -1).forEach((part) => {
                target[part] = target[part] || {};
                target = target[part];
            });
            target[parts[parts.length - 1]] = value;
        });
        return scope;
    }

    /**
     * Parse generated Math.js definitions, skipping compile-error comments.
     * @param {string[]} definitions Function definition strings.
     * @returns {Map<string, Object>} Parsed definitions indexed by function name.
     */
    function parseFunctionDefinitions(definitions) {
        const parsed = new Map();
        (definitions || []).forEach((source) => {
            if (typeof source !== 'string' || /^\s*\/\//.test(source)) {
                return;
            }
            const match = source.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*=\s*([\s\S]+)$/);
            if (match) {
                parsed.set(match[1], {
                    name: match[1],
                    params: match[2]
                        .split(',')
                        .map((name) => name.trim())
                        .filter(Boolean),
                    expr: match[3],
                    source: source
                });
            }
        });
        return parsed;
    }

    /**
     * Select definitions called by plot expressions, including their user-function dependencies.
     * @param {Object} definition Plot definition.
     * @param {string[]} definitions Available Math.js function definitions.
     * @returns {string[]} Definitions required by this plot.
     */
    function functionDefinitionsForPlot(definition, definitions) {
        const parsed = parseFunctionDefinitions(definitions);
        const selected = new Set();
        const visit = (name) => {
            if (selected.has(name) || !parsed.has(name)) {
                return;
            }
            selected.add(name);
            const fn = parsed.get(name);
            const calls = fn.expr.matchAll(/\b([A-Za-z_][A-Za-z0-9_]*)\s*\(/g);
            for (const call of calls) {
                visit(call[1]);
            }
        };
        (Array.isArray(definition && definition.piecewiseFunctions) ? definition.piecewiseFunctions : []).forEach(
            (fn) => {
                if (typeof fn.expr !== 'string') {
                    return;
                }
                for (const call of fn.expr.matchAll(/\b([A-Za-z_][A-Za-z0-9_]*)\s*\(/g)) {
                    visit(call[1]);
                }
            }
        );
        return (definitions || []).filter((source) => {
            const match = typeof source === 'string' && source.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*\(/);
            return match && selected.has(match[1]);
        });
    }

    /**
     * Select the finite scalar scope required by plot expressions and called functions.
     * @param {Object} variables Context output variables.
     * @param {Object} definition Plot definition.
     * @param {string[]} definitions Available Math.js function definitions.
     * @returns {Object<string, number>} Minimal read-only scope for this plot.
     */
    function forPlot(variables, definition, definitions) {
        const used = expressionVariables(definition);
        const parsed = parseFunctionDefinitions(functionDefinitionsForPlot(definition, definitions));
        const functionNames = new Set(parsed.keys());
        const parameterNames = new Set();
        const functionExpressions = [];
        parsed.forEach((fn) => {
            fn.params.forEach((name) => parameterNames.add(name));
            functionExpressions.push(fn.expr);
        });
        const referenced = new Set();
        functionExpressions.forEach((expression) => {
            const expressionNames = new Set();
            collectExpressionVariables(expression, expressionNames);
            expressionNames.forEach((name) => {
                if (!parameterNames.has(name) && !functionNames.has(name)) {
                    referenced.add(name);
                }
            });
        });
        const allowed = new Set([...used, ...referenced]);
        return scopeForVariables(
            variables,
            variableNames(variables).filter((name) => allowed.has(name))
        );
    }

    return {expressionVariables, variableNames, scopeForVariables, functionDefinitionsForPlot, forPlot};
});
