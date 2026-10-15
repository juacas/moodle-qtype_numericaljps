define([], function() {
    'use strict';

    const isIdStart = c => /[A-Za-z_$]/.test(c || '');
    const isIdPart = c => /[A-Za-z0-9_$]/.test(c || '');

    function skipSpace(s, p) {
        while (p < s.length) {
            if (/\s/.test(s[p])) { p++; continue; }
            if (s[p] === '/' && s[p + 1] === '/') {
                p += 2; while (p < s.length && s[p] !== '\n') { p++; }
                continue;
            }
            if (s[p] === '/' && s[p + 1] === '*') {
                p += 2; while (p < s.length && !(s[p] === '*' && s[p + 1] === '/')) { p++; }
                p = Math.min(s.length, p + 2); continue;
            }
            break;
        }
        return p;
    }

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
        throw new Error('Unterminated string literal in plot definition.');
    }

    function readExpression(s, p, endChars) {
        const start = p;
        const stack = [];
        let quote = null;
        while (p < s.length) {
            const c = s[p];
            if (quote) {
                if (c === '\\') { p += 2; continue; }
                if (c === quote) { quote = null; }
                p++; continue;
            }
            if (c === '"' || c === "'") { quote = c; p++; continue; }
            if (c === '(' || c === '[' || c === '{') { stack.push(c); p++; continue; }
            if (c === ')' || c === ']' || c === '}') {
                if (stack.length) { stack.pop(); p++; continue; }
                if (endChars.indexOf(c) !== -1) { break; }
            }
            if (!stack.length && endChars.indexOf(c) !== -1) { break; }
            p++;
        }
        return {raw: s.slice(start, p).trim(), end: p};
    }

    function Parser(text) {
        this.text = text;
        this.pos = 0;
    }
    Parser.prototype.skip = function() { this.pos = skipSpace(this.text, this.pos); };
    Parser.prototype.value = function(endChars) {
        this.skip();
        const start = this.pos;
        const c = this.text[this.pos];
        if (c === '{') { return this.object(); }
        if (c === '[') { return this.array(); }
        if (c === '"' || c === "'") {
            const r = readString(this.text, this.pos); this.pos = r.end;
            return {type: 'literal', value: r.value, raw: r.raw, start: start, end: this.pos};
        }
        const ex = readExpression(this.text, this.pos, endChars || ',]}');
        this.pos = ex.end;
        if (!ex.raw) { throw new Error('Empty value in plot definition.'); }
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
    Parser.prototype.key = function() {
        this.skip();
        const start = this.pos;
        const c = this.text[this.pos];
        if (c === '"' || c === "'") {
            const r = readString(this.text, this.pos); this.pos = r.end;
            return {key: r.value, raw: r.raw};
        }
        if (!isIdStart(c)) { throw new Error('Invalid object key near character ' + this.pos); }
        this.pos++;
        while (isIdPart(this.text[this.pos])) { this.pos++; }
        const raw = this.text.slice(start, this.pos);
        return {key: raw, raw: raw};
    };
    Parser.prototype.object = function() {
        const start = this.pos++;
        const entries = [];
        this.skip();
        while (this.pos < this.text.length && this.text[this.pos] !== '}') {
            const k = this.key();
            this.skip();
            if (this.text[this.pos] !== ':') { throw new Error('Expected : after key ' + k.key); }
            this.pos++;
            const node = this.value(',}');
            entries.push({key: k.key, rawKey: k.raw, node: node});
            this.skip();
            if (this.text[this.pos] === ',') { this.pos++; this.skip(); continue; }
            if (this.text[this.pos] !== '}') { throw new Error('Expected , or } in plot definition.'); }
        }
        if (this.text[this.pos] !== '}') { throw new Error('Unterminated object in plot definition.'); }
        this.pos++;
        return {type: 'object', entries: entries, start: start, end: this.pos};
    };
    Parser.prototype.array = function() {
        const start = this.pos++;
        const items = [];
        this.skip();
        while (this.pos < this.text.length && this.text[this.pos] !== ']') {
            items.push(this.value(',]'));
            this.skip();
            if (this.text[this.pos] === ',') { this.pos++; this.skip(); continue; }
            if (this.text[this.pos] !== ']') { throw new Error('Expected , or ] in plot definition.'); }
        }
        if (this.text[this.pos] !== ']') { throw new Error('Unterminated array in plot definition.'); }
        this.pos++;
        return {type: 'array', items: items, start: start, end: this.pos};
    };

    function parseObject(text) {
        const p = new Parser(text);
        const node = p.value();
        if (!node || node.type !== 'object') { throw new Error('Plot definition must be an object literal.'); }
        return node;
    }

    function deepEqual(a, b) {
        if (a === b) { return true; }
        if (typeof a !== typeof b || a === null || b === null) { return false; }
        if (Array.isArray(a)) {
            if (!Array.isArray(b) || a.length !== b.length) { return false; }
            return a.every((v, i) => deepEqual(v, b[i]));
        }
        if (typeof a === 'object') {
            const ak = Object.keys(a); const bk = Object.keys(b);
            if (ak.length !== bk.length) { return false; }
            return ak.every(k => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]));
        }
        return false;
    }

    function indent(level) { return '    '.repeat(level); }
    function keyText(key, rawKey) {
        if (rawKey && (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(rawKey) || /^['"]/.test(rawKey))) {
            return rawKey;
        }
        if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)) {
            return key;
        }
        return JSON.stringify(key);
    }
    function plain(value, level) {
        if (Array.isArray(value)) {
            if (!value.length) { return '[]'; }
            return '[\n' + value.map(v => indent(level + 1) + plain(v, level + 1)).join(',\n') + '\n' + indent(level) + ']';
        }
        if (value && typeof value === 'object') {
            const keys = Object.keys(value);
            if (!keys.length) { return '{}'; }
            return '{\n' + keys.map(k => indent(level + 1) + keyText(k) + ': ' + plain(value[k], level + 1)).join(',\n') + '\n' + indent(level) + '}';
        }
        return JSON.stringify(value);
    }

    function serialize(node, originalResolved, edited, level) {
        level = level || 0;
        if (node && deepEqual(originalResolved, edited)) {
            if (node.type === 'expression' || node.type === 'literal') { return node.raw; }
        }
        if (!node) { return plain(edited, level); }
        if (node.type === 'expression') { return plain(edited, level); }
        if (node.type === 'literal') { return plain(edited, level); }
        if (node.type === 'array') {
            if (!Array.isArray(edited)) { return plain(edited, level); }
            if (!edited.length) { return '[]'; }
            return '[\n' + edited.map((v, i) => indent(level + 1) + serialize(node.items[i], Array.isArray(originalResolved) ? originalResolved[i] : undefined, v, level + 1)).join(',\n') + '\n' + indent(level) + ']';
        }
        if (node.type === 'object') {
            if (!edited || typeof edited !== 'object' || Array.isArray(edited)) { return plain(edited, level); }
            const byKey = {};
            node.entries.forEach(e => { byKey[e.key] = e; });
            const keys = Object.keys(edited);
            if (!keys.length) { return '{}'; }
            return '{\n' + keys.map(k => {
                const e = byKey[k];
                const oldValue = originalResolved && typeof originalResolved === 'object' ? originalResolved[k] : undefined;
                return indent(level + 1) + keyText(k, e && e.rawKey) + ': ' + serialize(e && e.node, oldValue, edited[k], level + 1);
            }).join(',\n') + '\n' + indent(level) + '}';
        }
        return plain(edited, level);
    }

    function findMatching(s, start, open, close) {
        let depth = 0; let quote = null;
        for (let p = start; p < s.length; p++) {
            const c = s[p];
            if (quote) {
                if (c === '\\') { p++; continue; }
                if (c === quote) { quote = null; }
                continue;
            }
            if (c === '"' || c === "'") { quote = c; continue; }
            if (c === '/' && s[p + 1] === '/') { while (p < s.length && s[p] !== '\n') { p++; } continue; }
            if (c === '/' && s[p + 1] === '*') { p += 2; while (p < s.length && !(s[p] === '*' && s[p + 1] === '/')) { p++; } p++; continue; }
            if (c === open) { depth++; }
            if (c === close && --depth === 0) { return p; }
        }
        return -1;
    }

    function locateArray(source) {
        const re = /\bplotdefs\s*=\s*/g;
        let m;
        while ((m = re.exec(source))) {
            let p = skipSpace(source, re.lastIndex);
            if (source[p] !== '[') { continue; }
            const end = findMatching(source, p, '[', ']');
            if (end !== -1) { return {start: p, end: end}; }
        }
        return null;
    }

    function locateItems(source) {
        const arr = locateArray(source);
        if (!arr) { return []; }
        const out = [];
        let p = arr.start + 1;
        while (p < arr.end) {
            p = skipSpace(source, p);
            if (source[p] === ',') { p++; continue; }
            if (source[p] !== '{') { p++; continue; }
            const end = findMatching(source, p, '{', '}');
            if (end === -1 || end > arr.end) { break; }
            const text = source.slice(p, end + 1);
            let name = null; let engine = 'mathplot';
            try {
                const ast = parseObject(text);
                ast.entries.forEach(e => {
                    if (e.key === 'name' && e.node.type === 'literal' && typeof e.node.value === 'string') { name = e.node.value; }
                    if (e.key === 'engine' && e.node.type === 'literal' && typeof e.node.value === 'string') { engine = e.node.value.toLowerCase(); }
                });
            } catch (ignore) {}
            out.push({start: p, end: end + 1, text: text, name: name, engine: engine});
            p = end + 1;
        }
        return out;
    }

    function locatePlot(source, name, index) {
        const items = locateItems(source);
        if (name) {
            const matches = items.filter(i => i.name === name);
            if (matches.length === 1) { return matches[0]; }
            if (matches.length > 1) { throw new Error('Plot name "' + name + '" is not unique in plotdefs.'); }
        }
        if (Number.isInteger(index) && items[index]) { return items[index]; }
        throw new Error('Unable to locate plot definition in source. Give each editable plot a unique name.');
    }

    function replaceResolved(source, originalResolved, editedResolved, index) {
        const loc = locatePlot(source, originalResolved && originalResolved.name, index);
        const ast = parseObject(loc.text);
        const text = serialize(ast, originalResolved || {}, editedResolved || {}, 0);
        return source.slice(0, loc.start) + text + source.slice(loc.end);
    }

    function uniqueName(source, prefix) {
        const names = new Set(locateItems(source).map(i => i.name).filter(Boolean));
        let n = prefix; let i = 1;
        while (names.has(n)) { n = prefix + '-' + (++i); }
        return n;
    }

    function template(engine, name) {
        if (engine === 'plotly') {
            return '{\n' +
                '    name: ' + JSON.stringify(name) + ',\n' +
                '    engine: "plotly",\n' +
                '    figure: {\n' +
                '        data: [{type: "scatter", mode: "lines+markers", x: [0, 1, 2, 3], y: [0, 1, 4, 9]}],\n' +
                '        layout: {title: {text: "New Plotly chart"}},\n' +
                '        config: {responsive: true, displaylogo: false}\n' +
                '    }\n' +
                '}';
        }
        return '{\n' +
            '    name: ' + JSON.stringify(name) + ',\n' +
            '    width: "auto",\n' +
            '    height: 300,\n' +
            '    autoScale: true,\n' +
            '    samples: [{x_data: [0, 1, 2, 3], y_data: [0, 1, 4, 9], style: {shape: "segment", color: "blue"}}]\n' +
            '}';
    }

    function insertPlot(source, engine, requestedName) {
        engine = engine === 'mathplot' ? 'mathplot' : 'plotly';
        const name = requestedName || uniqueName(source, engine === 'plotly' ? 'plotly-plot' : 'mathplot-plot');
        const def = template(engine, name);
        const arr = locateArray(source);
        if (!arr) {
            const sep = source && !source.endsWith('\n') ? '\n\n' : '';
            return {source: source + sep + 'plotdefs = [\n' + def.split('\n').map(l => '    ' + l).join('\n') + '\n];\n', name: name};
        }
        const items = locateItems(source);
        const beforeClose = source.slice(arr.start + 1, arr.end);
        const hasTrailingComma = /,\s*$/.test(beforeClose);
        const prefix = items.length && !hasTrailingComma ? ',\n' : '\n';
        const insertion = prefix + def.split('\n').map(l => '    ' + l).join('\n') + '\n';
        return {source: source.slice(0, arr.end) + insertion + source.slice(arr.end), name: name};
    }

    return {
        parseObject: parseObject,
        locateArray: locateArray,
        locateItems: locateItems,
        locatePlot: locatePlot,
        replaceResolved: replaceResolved,
        insertPlot: insertPlot,
        template: template,
        deepEqual: deepEqual
    };
});
