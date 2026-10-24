/**
 * Build the minimal real-scalar context scope needed by MathPlot function expressions.
 * @module qtype_numericaljps/jps/plotFunctionScope
 */
define([], function() {
    'use strict';

    const reserved = new Set(['x', 'pi', 'e', 'i', 'tau', 'phi', 'sqrt2', 'inf', 'Infinity', 'NaN',
        'true', 'false', 'null']);
    const numericKeys = new Set(['x', 'y', 'width', 'height', 'step', 'samples', 'size', 'gridTickSize',
        'xDomain', 'yDomain', 'top', 'right', 'bottom', 'left', 'highlightAxesWidth',
        'highlightAxesOpacity', 'opacity']);

    /**
     * Find identifiers referenced as variables in MathPlot function expressions.
     * @param {Object} definition Plot definition.
     * @returns {Set<string>} Referenced identifiers.
     */
    function expressionVariables(definition) {
        const names = new Set();
        const addExpression = expression => {
            if (typeof expression !== 'string') { return; }
            let quote = '';
            let escaped = false;
            for (let index = 0; index < expression.length;) {
                const char = expression[index];
                if (quote) {
                    if (escaped) { escaped = false; }
                    else if (char === '\\') { escaped = true; }
                    else if (char === quote) { quote = ''; }
                    index++;
                    continue;
                }
                if (char === '"' || char === "'") { quote = char; index++; continue; }
                if (!/[A-Za-z_]/.test(char)) { index++; continue; }
                const start = index++;
                while (index < expression.length && /[A-Za-z0-9_]/.test(expression[index])) { index++; }
                const name = expression.slice(start, index);
                let next = index;
                while (next < expression.length && /\s/.test(expression[next])) { next++; }
                const previous = start > 0 ? expression[start - 1] : '';
                if (next < expression.length && expression[next] === '(') { continue; }
                if (previous === '.' || reserved.has(name)) { continue; }
                names.add(name);
            }
        };
        const functions = Array.isArray(definition && definition.piecewiseFunctions) ? definition.piecewiseFunctions : [];
        functions.forEach(fn => {
            addExpression(fn.expr);
        });
        const visit = (value, key) => {
            if (Array.isArray(value)) { value.forEach(child => visit(child, key)); return; }
            if (value && typeof value === 'object') {
                Object.keys(value).forEach(childKey => visit(value[childKey], childKey));
                return;
            }
            if (numericKeys.has(key) && value !== 'auto' &&
                    !(typeof value === 'string' && /^\d{4}-\d\d-\d\d(?:T|$)/.test(value))) {
                addExpression(value);
            }
        };
        visit(definition, '');
        return names;
    }

    /**
     * List available top-level real scalar variables for expression completion.
     * @param {Object} variables Context output variables.
     * @returns {string[]} Names of selectable scalar variables.
     */
    function variableNames(variables) {
        return Object.keys(variables || {}).filter(name => /^[A-Za-z_][A-Za-z0-9_]*$/.test(name) &&
            !['plotdefs', ...reserved].includes(name) && typeof variables[name] === 'number' &&
            Number.isFinite(variables[name]));
    }

    /**
     * Select only the referenced, finite, top-level real scalar values.
     * @param {Object} variables Context output variables.
     * @param {Object} definition Plot definition.
     * @returns {Object<string, number>} Minimal read-only scope for this plot.
     */
    function forPlot(variables, definition) {
        const used = expressionVariables(definition);
        const scope = {};
        variableNames(variables).forEach(name => {
            if (used.has(name)) { scope[name] = variables[name]; }
        });
        return scope;
    }

    return {expressionVariables, variableNames, forPlot};
});
