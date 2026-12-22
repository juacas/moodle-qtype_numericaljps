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
 * @module     qtype_numericaljps/jps/plotSourceEditor
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
define([], function () {
    'use strict';

    const str = (key, params) => M.util.get_string('jpside_plotsrc_' + key, 'qtype_numericaljps', params);

    const isIdStart = (c) => /[A-Za-z_$]/.test(c || '');
    const isIdPart = (c) => /[A-Za-z0-9_$]/.test(c || '');

    /**
     * Skip whitespace and comments in JPScript source.
     * @param {string} s Source text.
     * @param {number} p Starting offset.
     * @returns {number} First significant offset.
     */
    function skipSpace(s, p) {
        while (p < s.length) {
            if (/\s/.test(s[p])) {
                p++;
                continue;
            }
            if (s[p] === '/' && s[p + 1] === '/') {
                p += 2;
                while (p < s.length && s[p] !== '\n') {
                    p++;
                }
                continue;
            }
            if (s[p] === '/' && s[p + 1] === '*') {
                p += 2;
                while (p < s.length && !(s[p] === '*' && s[p + 1] === '/')) {
                    p++;
                }
                p = Math.min(s.length, p + 2);
                continue;
            }
            break;
        }
        return p;
    }

    /**
     * Read a quoted string without evaluating it.
     * @param {string} s Source text.
     * @param {number} p Opening quote offset.
     * @returns {Object} Decoded value, source text and ending offset.
     */
    function readString(s, p) {
        const q = s[p++];
        const start = p - 1;
        let value = '';
        while (p < s.length) {
            const c = s[p++];
            if (c === '\\') {
                if (p < s.length) {
                    const e = s[p++];
                    const map = {n: '\n', r: '\r', t: '\t', b: '\b', f: '\f'};
                    value += Object.prototype.hasOwnProperty.call(map, e) ? map[e] : e;
                }
            } else if (c === q) {
                return {value: value, raw: s.slice(start, p), end: p};
            } else {
                value += c;
            }
        }
        throw new Error(str('unterminated'));
    }

    /**
     * Read an expression up to a delimiter at the current nesting level.
     * @param {string} s Source text.
     * @param {number} p Starting offset.
     * @param {string} endChars Delimiters that end the expression.
     * @returns {Object} Expression source and ending offset.
     */
    function readExpression(s, p, endChars) {
        const start = p;
        const stack = [];
        let quote = null;
        while (p < s.length) {
            const c = s[p];
            if (quote) {
                if (c === '\\') {
                    p += 2;
                    continue;
                }
                if (c === quote) {
                    quote = null;
                }
                p++;
                continue;
            }
            if (c === '"' || c === "'") {
                quote = c;
                p++;
                continue;
            }
            if (c === '(' || c === '[' || c === '{') {
                stack.push(c);
                p++;
                continue;
            }
            if (c === ')' || c === ']' || c === '}') {
                if (stack.length) {
                    stack.pop();
                    p++;
                    continue;
                }
                if (endChars.indexOf(c) !== -1) {
                    break;
                }
            }
            if (!stack.length && endChars.indexOf(c) !== -1) {
                break;
            }
            p++;
        }
        return {raw: s.slice(start, p).trim(), end: p};
    }

    /**
     * Parser for plot object and array literals.
     * @param {string} text Literal source text.
     */
    function Parser(text) {
        this.text = text;
        this.pos = 0;
    }
    Parser.prototype.skip = function () {
        this.pos = skipSpace(this.text, this.pos);
    };
    Parser.prototype.value = function (endChars) {
        this.skip();
        const start = this.pos;
        const c = this.text[this.pos];
        if (c === '{') {
            return this.object();
        }
        if (c === '[') {
            return this.array();
        }
        if (c === '"' || c === "'") {
            const r = readString(this.text, this.pos);
            this.pos = r.end;
            return {type: 'literal', value: r.value, raw: r.raw, start: start, end: this.pos};
        }
        const ex = readExpression(this.text, this.pos, endChars || ',]}');
        this.pos = ex.end;
        if (!ex.raw) {
            throw new Error(str('emptyvalue'));
        }
        if (/^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(ex.raw)) {
            return {type: 'literal', value: Number(ex.raw), raw: ex.raw, start: start, end: this.pos};
        }
        if (ex.raw === 'true' || ex.raw === 'false') {
            return {type: 'literal', value: ex.raw === 'true', raw: ex.raw, start: start, end: this.pos};
        }
        if (ex.raw === 'null') {
            return {type: 'literal', value: null, raw: ex.raw, start: start, end: this.pos};
        }
        return {type: 'expression', raw: ex.raw, start: start, end: this.pos};
    };
    Parser.prototype.key = function () {
        this.skip();
        const start = this.pos;
        const c = this.text[this.pos];
        if (c === '"' || c === "'") {
            const r = readString(this.text, this.pos);
            this.pos = r.end;
            return {key: r.value, raw: r.raw};
        }
        if (!isIdStart(c)) {
            throw new Error(str('invalidkey', this.pos));
        }
        this.pos++;
        while (isIdPart(this.text[this.pos])) {
            this.pos++;
        }
        const raw = this.text.slice(start, this.pos);
        return {key: raw, raw: raw};
    };
    Parser.prototype.object = function () {
        const start = this.pos++;
        const entries = [];
        this.skip();
        while (this.pos < this.text.length && this.text[this.pos] !== '}') {
            const k = this.key();
            this.skip();
            if (this.text[this.pos] !== ':') {
                throw new Error(str('expectcolon', k.key));
            }
            this.pos++;
            const node = this.value(',}');
            entries.push({key: k.key, rawKey: k.raw, node: node});
            this.skip();
            if (this.text[this.pos] === ',') {
                this.pos++;
                this.skip();
                continue;
            }
            if (this.text[this.pos] !== '}') {
                throw new Error(str('expectobjectcomma'));
            }
        }
        if (this.text[this.pos] !== '}') {
            throw new Error(str('unterminatedobject'));
        }
        this.pos++;
        return {type: 'object', entries: entries, start: start, end: this.pos};
    };
    Parser.prototype.array = function () {
        const start = this.pos++;
        const items = [];
        this.skip();
        while (this.pos < this.text.length && this.text[this.pos] !== ']') {
            items.push(this.value(',]'));
            this.skip();
            if (this.text[this.pos] === ',') {
                this.pos++;
                this.skip();
                continue;
            }
            if (this.text[this.pos] !== ']') {
                throw new Error(str('expectarraycomma'));
            }
        }
        if (this.text[this.pos] !== ']') {
            throw new Error(str('unterminatedarray'));
        }
        this.pos++;
        return {type: 'array', items: items, start: start, end: this.pos};
    };

    /**
     * Parse a plot definition object.
     * @param {string} text Plot object source.
     * @returns {Object} Parsed object node.
     */
    function parseObject(text) {
        const p = new Parser(text);
        const node = p.value();
        if (!node || node.type !== 'object') {
            throw new Error(str('objectrequired'));
        }
        return node;
    }

    /**
     * Compare resolved plot values recursively.
     * @param {*} a First value.
     * @param {*} b Second value.
     * @returns {boolean} Whether the values are equal.
     */
    function deepEqual(a, b) {
        if (a === b) {
            return true;
        }
        if (typeof a !== typeof b || a === null || b === null) {
            return false;
        }
        if (Array.isArray(a)) {
            if (!Array.isArray(b) || a.length !== b.length) {
                return false;
            }
            return a.every((v, i) => deepEqual(v, b[i]));
        }
        if (typeof a === 'object') {
            const ak = Object.keys(a);
            const bk = Object.keys(b);
            if (ak.length !== bk.length) {
                return false;
            }
            return ak.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]));
        }
        return false;
    }

    /**
     * Build indentation for generated source.
     * @param {number} level Indentation level.
     * @returns {string} Spaces to insert.
     */
    function indent(level) {
        return '    '.repeat(level);
    }

    /**
     * Preserve an existing object key spelling when possible.
     * @param {string} key Decoded key.
     * @param {string} rawKey Original key source.
     * @returns {string} Key source.
     */
    function keyText(key, rawKey) {
        if (rawKey && (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(rawKey) || /^['"]/.test(rawKey))) {
            return rawKey;
        }
        if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)) {
            return key;
        }
        return JSON.stringify(key);
    }
    /**
     * Serialize a value as a JPScript literal.
     * @param {*} value Resolved value.
     * @param {number} level Indentation level.
     * @returns {string} Literal source.
     */
    function plain(value, level) {
        if (Array.isArray(value)) {
            if (!value.length) {
                return '[]';
            }
            return (
                '[\n' +
                value.map((v) => indent(level + 1) + plain(v, level + 1)).join(',\n') +
                '\n' +
                indent(level) +
                ']'
            );
        }
        if (value && typeof value === 'object') {
            const keys = Object.keys(value);
            if (!keys.length) {
                return '{}';
            }
            return (
                '{\n' +
                keys.map((k) => indent(level + 1) + keyText(k) + ': ' + plain(value[k], level + 1)).join(',\n') +
                '\n' +
                indent(level) +
                '}'
            );
        }
        return JSON.stringify(value);
    }

    /**
     * Preserve unchanged expressions while serializing edited plot data.
     * @param {Object} node Source node.
     * @param {*} originalResolved Value before editing.
     * @param {*} edited Value after editing.
     * @param {number} level Indentation level.
     * @param {string} path Path from the plot object.
     * @param {Object} rawOverrides Expressions selected in the visual editor.
     * @returns {string} Rewritten source.
     */
    function serialize(node, originalResolved, edited, level, path, rawOverrides) {
        level = level || 0;
        path = path || '';
        if (rawOverrides && Object.prototype.hasOwnProperty.call(rawOverrides, path)) {
            return rawOverrides[path];
        }
        if (node && deepEqual(originalResolved, edited)) {
            if (node.type === 'expression' || node.type === 'literal') {
                return node.raw;
            }
        }
        if (!node) {
            return plain(edited, level);
        }
        if (node.type === 'expression') {
            return plain(edited, level);
        }
        if (node.type === 'literal') {
            return plain(edited, level);
        }
        if (node.type === 'array') {
            if (!Array.isArray(edited)) {
                return plain(edited, level);
            }
            if (!edited.length) {
                return '[]';
            }
            return (
                '[\n' +
                edited
                    .map((v, i) => {
                        const previous = Array.isArray(originalResolved) ? originalResolved[i] : undefined;
                        return (
                            indent(level + 1) +
                            serialize(node.items[i], previous, v, level + 1, path + '[' + i + ']', rawOverrides)
                        );
                    })
                    .join(',\n') +
                '\n' +
                indent(level) +
                ']'
            );
        }
        if (node.type === 'object') {
            if (!edited || typeof edited !== 'object' || Array.isArray(edited)) {
                return plain(edited, level);
            }
            const byKey = {};
            node.entries.forEach((e) => {
                byKey[e.key] = e;
            });
            const keys = Object.keys(edited);
            if (!keys.length) {
                return '{}';
            }
            return (
                '{\n' +
                keys
                    .map((k) => {
                        const e = byKey[k];
                        const oldValue =
                            originalResolved && typeof originalResolved === 'object' ? originalResolved[k] : undefined;
                        return (
                            indent(level + 1) +
                            keyText(k, e && e.rawKey) +
                            ': ' +
                            serialize(
                                e && e.node,
                                oldValue,
                                edited[k],
                                level + 1,
                                path ? path + '.' + k : k,
                                rawOverrides
                            )
                        );
                    })
                    .join(',\n') +
                '\n' +
                indent(level) +
                '}'
            );
        }
        return plain(edited, level);
    }

    /**
     * Find the closing bracket while ignoring strings and comments.
     * @param {string} s Source text.
     * @param {number} start Opening bracket offset.
     * @param {string} open Opening bracket.
     * @param {string} close Closing bracket.
     * @returns {number} Closing bracket offset, or -1.
     */
    function findMatching(s, start, open, close) {
        let depth = 0;
        let quote = null;
        for (let p = start; p < s.length; p++) {
            const c = s[p];
            if (quote) {
                if (c === '\\') {
                    p++;
                    continue;
                }
                if (c === quote) {
                    quote = null;
                }
                continue;
            }
            if (c === '"' || c === "'") {
                quote = c;
                continue;
            }
            if (c === '/' && s[p + 1] === '/') {
                while (p < s.length && s[p] !== '\n') {
                    p++;
                }
                continue;
            }
            if (c === '/' && s[p + 1] === '*') {
                p += 2;
                while (p < s.length && !(s[p] === '*' && s[p + 1] === '/')) {
                    p++;
                }
                p++;
                continue;
            }
            if (c === open) {
                depth++;
            }
            if (c === close && --depth === 0) {
                return p;
            }
        }
        return -1;
    }

    /**
     * Locate the last literal array or object assignment to plotdefs.
     * @param {string} source JPScript source.
     * @returns {Object|null} Collection bounds and kind, if present.
     */
    function locateCollection(source) {
        let found = null;
        for (let p = 0; p < source.length;) {
            if (source[p] === '"' || source[p] === "'") {
                p = readString(source, p).end;
                continue;
            }
            if (source[p] === '/' && source[p + 1] === '/') {
                p += 2;
                while (p < source.length && source[p] !== '\n') {
                    p++;
                }
                continue;
            }
            if (source[p] === '/' && source[p + 1] === '*') {
                p += 2;
                while (p < source.length && !(source[p] === '*' && source[p + 1] === '/')) {
                    p++;
                }
                p = Math.min(source.length, p + 2);
                continue;
            }
            if (!isIdStart(source[p])) {
                p++;
                continue;
            }
            const start = p++;
            while (isIdPart(source[p])) {
                p++;
            }
            if (source.slice(start, p) !== 'plotdefs') {
                continue;
            }
            let valueStart = skipSpace(source, p);
            if (source[valueStart] !== '=' || source[valueStart + 1] === '=') {
                continue;
            }
            valueStart = skipSpace(source, valueStart + 1);
            const open = source[valueStart];
            if (open !== '[' && open !== '{') {
                continue;
            }
            const end = findMatching(source, valueStart, open, open === '[' ? ']' : '}');
            if (end !== -1) {
                found = {start: valueStart, end: end, kind: open === '[' ? 'array' : 'object'};
                p = end + 1;
            }
        }
        return found;
    }

    /**
     * Locate a legacy array assignment for source insertion.
     * @param {string} source JPScript source.
     * @returns {Object|null} Array bounds, if present.
     */
    function locateArray(source) {
        const collection = locateCollection(source);
        return collection && collection.kind === 'array' ? {start: collection.start, end: collection.end} : null;
    }

    /**
     * Resolve a plot name literal or a simple output variable path.
     * @param {Object} node Name value node.
     * @param {Object} variables Output variables.
     * @returns {string|null} Plot name when it can be resolved.
     */
    function resolveName(node, variables) {
        if (node.type === 'literal' && typeof node.value === 'string') {
            return node.value;
        }
        if (
            node.type !== 'expression' ||
            !variables ||
            !/^[A-Za-z_$][A-Za-z0-9_$]*(?:\.[A-Za-z_$][A-Za-z0-9_$]*)*$/.test(node.raw)
        ) {
            return null;
        }
        let value = variables;
        for (const segment of node.raw.split('.')) {
            if (!value || typeof value !== 'object' || !Object.prototype.hasOwnProperty.call(value, segment)) {
                return null;
            }
            value = value[segment];
        }
        return typeof value === 'string' ? value : null;
    }

    /**
     * Locate plot objects in a plotdefs array or a map keyed by plot identifier.
     * @param {string} source JPScript source.
     * @param {Object} variables Output variables used for names.
     * @returns {Array} Plot source items.
     */
    function locateItems(source, variables) {
        const arr = locateCollection(source);
        if (!arr) {
            return [];
        }
        const out = [];
        if (arr.kind === 'object') {
            try {
                const ast = parseObject(source.slice(arr.start, arr.end + 1));
                ast.entries.forEach((entry) => {
                    if (entry.node.type !== 'object') {
                        return;
                    }
                    const start = arr.start + entry.node.start;
                    const end = arr.start + entry.node.end;
                    const engine = entry.node.entries.find((value) => value.key === 'engine');
                    out.push({
                        start,
                        end,
                        text: source.slice(start, end),
                        name: entry.key,
                        key: entry.key,
                        engine:
                            engine && engine.node.type === 'literal' && typeof engine.node.value === 'string'
                                ? engine.node.value.toLowerCase()
                                : 'mathplot'
                    });
                });
            } catch (ignore) {
                // Ignore a malformed legacy entry and continue scanning.
            }
            return out;
        }
        let p = arr.start + 1;
        while (p < arr.end) {
            p = skipSpace(source, p);
            if (source[p] === ',') {
                p++;
                continue;
            }
            if (source[p] !== '{') {
                p++;
                continue;
            }
            const end = findMatching(source, p, '{', '}');
            if (end === -1 || end > arr.end) {
                break;
            }
            const text = source.slice(p, end + 1);
            let name = null;
            let engine = 'mathplot';
            try {
                const ast = parseObject(text);
                ast.entries.forEach((e) => {
                    if (e.key === 'name') {
                        name = resolveName(e.node, variables);
                    }
                    if (e.key === 'engine' && e.node.type === 'literal' && typeof e.node.value === 'string') {
                        engine = e.node.value.toLowerCase();
                    }
                });
            } catch (ignore) {
                // Ignore a malformed legacy entry and continue scanning.
            }
            out.push({start: p, end: end + 1, text: text, name: name, engine: engine});
            p = end + 1;
        }
        return out;
    }

    /**
     * Locate a plot by name or its rendered array position.
     * @param {string} source JPScript source.
     * @param {string} name Resolved plot name.
     * @param {number} index Plot position in plotdefs.
     * @param {Object} variables Output variables used for names.
     * @returns {Object} Matching plot source item.
     */
    function locatePlot(source, name, index, variables) {
        const items = locateItems(source, variables);
        if (
            Number.isInteger(index) &&
            items[index] &&
            (!name || items[index].name === name || items[index].name === null)
        ) {
            return items[index];
        }
        if (Number.isInteger(index)) {
            throw new Error(str('notfoundposition'));
        }
        if (name) {
            const matches = items.filter((i) => i.name === name);
            if (matches.length === 1) {
                return matches[0];
            }
            if (matches.length > 1) {
                throw new Error(str('duplicate', name));
            }
        }
        throw new Error(str('notfound'));
    }

    /**
     * Replace one definition while preserving unchanged expressions.
     * @param {string} source JPScript source.
     * @param {Object} originalResolved Original plot definition.
     * @param {Object} editedResolved Edited plot definition.
     * @param {number} index Plot position in plotdefs.
     * @param {Object} rawOverrides Expressions to write at selected paths.
     * @returns {string} Updated source.
     */
    function replaceResolved(source, originalResolved, editedResolved, index, rawOverrides) {
        const loc = locatePlot(source, originalResolved && originalResolved.name, index);
        const ast = parseObject(loc.text);
        const text = serialize(ast, originalResolved || {}, editedResolved || {}, 0, '', rawOverrides);
        return source.slice(0, loc.start) + text + source.slice(loc.end);
    }

    /**
     * Choose a name not already used by a source plot.
     * @param {string} source JPScript source.
     * @param {string} prefix Preferred name prefix.
     * @returns {string} Available name.
     */
    function uniqueName(source, prefix) {
        const names = new Set(
            locateItems(source)
                .map((i) => i.name)
                .filter(Boolean)
        );
        let n = prefix;
        let i = 1;
        while (names.has(n)) {
            n = prefix + '-' + ++i;
        }
        return n;
    }

    /**
     * Build a starter plot definition.
     * @param {string} engine Plot engine.
     * @param {string} name Plot name.
     * @returns {string} Definition source.
     */
    function template(engine, name) {
        if (engine === 'plotly') {
            return (
                '{\n' +
                '    name: ' +
                JSON.stringify(name) +
                ',\n' +
                '    engine: "plotly",\n' +
                '    figure: {\n' +
                '        data: [{type: "scatter", mode: "lines+markers", x: [0, 1, 2, 3], y: [0, 1, 4, 9]}],\n' +
                '        layout: {title: {text: "New Plotly chart"}},\n' +
                '        config: {responsive: true, displaylogo: false}\n' +
                '    }\n' +
                '}'
            );
        }
        return (
            '{\n' +
            '    name: ' +
            JSON.stringify(name) +
            ',\n' +
            '    width: "auto",\n' +
            '    height: 300,\n' +
            '    autoScale: true,\n' +
            '    samples: [{x_data: [0, 1, 2, 3], y_data: [0, 1, 4, 9], style: {shape: "segment", color: "blue"}}]\n' +
            '}'
        );
    }

    /**
     * Insert a starter definition in plotdefs.
     * @param {string} source JPScript source.
     * @param {string} engine Plot engine.
     * @param {string} requestedName Name supplied by the user.
     * @returns {Object} Updated source and plot name.
     */
    function insertPlot(source, engine, requestedName) {
        engine = engine === 'mathplot' ? 'mathplot' : 'plotly';
        const name = requestedName || uniqueName(source, engine === 'plotly' ? 'plotly-plot' : 'mathplot-plot');
        const def = template(engine, name);
        const arr = locateArray(source);
        if (!arr) {
            const sep = source && !source.endsWith('\n') ? '\n\n' : '';
            const definition = def
                .split('\n')
                .map((l) => '    ' + l)
                .join('\n');
            return {source: source + sep + 'plotdefs = [\n' + definition + '\n];\n', name: name};
        }
        const items = locateItems(source);
        const beforeClose = source.slice(arr.start + 1, arr.end);
        const hasTrailingComma = /,\s*$/.test(beforeClose);
        const prefix = items.length && !hasTrailingComma ? ',\n' : '\n';
        const insertion =
            prefix +
            def
                .split('\n')
                .map((l) => '    ' + l)
                .join('\n') +
            '\n';
        return {source: source.slice(0, arr.end) + insertion + source.slice(arr.end), name: name};
    }

    return {
        parseObject: parseObject,
        locateCollection: locateCollection,
        locateArray: locateArray,
        locateItems: locateItems,
        locatePlot: locatePlot,
        replaceResolved: replaceResolved,
        insertPlot: insertPlot,
        template: template,
        deepEqual: deepEqual
    };
});
