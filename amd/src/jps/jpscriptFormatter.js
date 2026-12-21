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
 * @module     qtype_numericaljps/jps/jpscriptFormatter
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/** Conservative formatting of JPScript source for the Monaco IDE. */
/* eslint-disable jsdoc/require-jsdoc, jsdoc/require-param */
define([], function () {
    'use strict';

    /** Scan a quoted string, retaining escaped characters and embedded newlines. */
    function quotedEnd(source, start) {
        const quote = source[start];
        for (let i = start + 1; i < source.length; i++) {
            if (source[i] === '\\') {
                i++;
            } else if (source[i] === quote) {
                return i + 1;
            }
        }
        return source.length;
    }

    /** Find the matching delimiter, ignoring strings and line comments. */
    function closingBracket(source, start) {
        const stack = [];
        const pairs = {')': '(', ']': '[', '}': '{'};
        for (let i = start; i < source.length; i++) {
            const ch = source[i];
            if (ch === '"' || ch === "'") {
                i = quotedEnd(source, i) - 1;
                continue;
            }
            if (ch === '#' || (ch === '/' && source[i + 1] === '/')) {
                const end = source.indexOf('\n', i);
                if (end < 0) {
                    return -1;
                }
                i = end;
                continue;
            }
            if ('([{'.includes(ch)) {
                stack.push(ch);
            } else if (')]}'.includes(ch)) {
                if (stack.pop() !== pairs[ch]) {
                    return -1;
                }
                if (!stack.length) {
                    return i;
                }
            }
        }
        return -1;
    }

    /** Split only commas belonging to this array, preserving the elements verbatim. */
    function arrayElements(body) {
        const result = [];
        let start = 0;
        for (let i = 0; i < body.length; i++) {
            const ch = body[i];
            if (ch === '"' || ch === "'") {
                i = quotedEnd(body, i) - 1;
                continue;
            }
            // Preserve arrays containing comments exactly: moving a line comment can change its scope.
            if (ch === '#' || (ch === '/' && body[i + 1] === '/')) {
                return null;
            }
            if ('([{'.includes(ch)) {
                const end = closingBracket(body, i);
                if (end < 0) {
                    return null;
                }
                i = end;
            } else if (ch === ',') {
                result.push(body.slice(start, i).trim());
                start = i + 1;
            }
        }
        result.push(body.slice(start).trim());
        return result;
    }

    /** Only a leading expression or a member access makes '[' an index. */
    function isArrayLiteral(prefix) {
        const match = /([A-Za-z_π]\w*|\d+(?:\.\d+)?|[)\]"'])\s*$/.exec(prefix);
        return !match || /^(?:return|as|var|global)$/.test(match[1]);
    }

    /** Format array literals, leaving strings, comments and array subscripts intact. */
    function formatArrays(source, unit, width) {
        let result = '';
        let i = 0;
        while (i < source.length) {
            const ch = source[i];
            if (ch === '"' || ch === "'") {
                const end = quotedEnd(source, i);
                result += source.slice(i, end);
                i = end;
                continue;
            }
            if (ch === '#' || (ch === '/' && source[i + 1] === '/')) {
                const end = source.indexOf('\n', i);
                if (end < 0) {
                    result += source.slice(i);
                    break;
                }
                result += source.slice(i, end + 1);
                i = end + 1;
                continue;
            }
            if (ch !== '[' || !isArrayLiteral(result)) {
                result += ch;
                i++;
                continue;
            }
            const end = closingBracket(source, i);
            if (end < 0) {
                result += source.slice(i);
                break;
            }
            const body = source.slice(i + 1, end);
            const elements = arrayElements(body);
            if (!elements || (elements.length === 1 && !elements[0])) {
                result += source.slice(i, end + 1);
                i = end + 1;
                continue;
            }
            // Keep unusual incomplete arrays unchanged rather than changing their syntax.
            if (elements.slice(0, -1).some((element) => !element)) {
                result += source.slice(i, end + 1);
                i = end + 1;
                continue;
            }
            const line = result.slice(result.lastIndexOf('\n') + 1);
            const indent = (/^\s*/.exec(line) || [''])[0] + unit;
            result += '[';
            for (let n = 0; n < elements.length; n++) {
                if (n) {
                    result += ',';
                }
                if (!elements[n]) {
                    continue;
                }
                const current = result.slice(result.lastIndexOf('\n') + 1);
                const separator = n ? ' ' : '';
                // Reserve space for the final bracket and semicolon on the last row.
                if (current.length + separator.length + elements[n].length + 2 > width && current.trim() !== '') {
                    result += '\n' + indent;
                } else {
                    result += separator;
                }
                // Nested literals are formatted independently with their own indentation.
                result += formatArrays(indent + elements[n], unit, width).slice(indent.length);
            }
            result += ']';
            i = end + 1;
        }
        return result;
    }

    /** Put statements in control and function blocks on separate lines. */
    function separateBlocks(source) {
        let result = '';
        let parentheses = 0;
        const braces = [];
        function lineBreak() {
            result = result.replace(/[\t ]+$/, '');
            if (!result.endsWith('\n')) {
                result += '\n';
            }
        }
        function nextText(offset) {
            return source.slice(offset).replace(/^[\t ]*/, '');
        }
        function isComment(text) {
            return text.startsWith('//') || text.startsWith('#');
        }
        for (let i = 0; i < source.length; i++) {
            const ch = source[i];
            if (ch === '"' || ch === "'") {
                const end = quotedEnd(source, i);
                result += source.slice(i, end);
                i = end - 1;
                continue;
            }
            if (ch === '#' || (ch === '/' && source[i + 1] === '/')) {
                const end = source.indexOf('\n', i);
                if (end < 0) {
                    result += source.slice(i);
                    break;
                }
                result += source.slice(i, end + 1);
                i = end;
                continue;
            }
            if (ch === '(') {
                parentheses++;
            }
            if (ch === ')') {
                parentheses = Math.max(0, parentheses - 1);
            }
            if (ch === '{') {
                const block = /(?:\)|\belse)\s*$/.test(result);
                braces.push({block, parentheses});
                if (block && result && !/\s$/.test(result)) {
                    result += ' ';
                }
                result += ch;
                const next = nextText(i + 1);
                if (block && next && !next.startsWith('\n') && !isComment(next)) {
                    lineBreak();
                }
                continue;
            }
            if (ch === '}') {
                const brace = braces.pop();
                if (brace && brace.block && result.slice(result.lastIndexOf('\n') + 1).trim()) {
                    lineBreak();
                }
                result += ch;
                const next = nextText(i + 1);
                if (brace && brace.block && /^else\b/.test(next) && !/\s/.test(source[i + 1] || '')) {
                    result += ' ';
                }
                if (
                    brace &&
                    brace.block &&
                    next &&
                    !next.startsWith('\n') &&
                    !isComment(next) &&
                    !/^(?:else\b|[;,\])])/.test(next)
                ) {
                    lineBreak();
                }
                continue;
            }
            result += ch;
            if (
                ch === ';' &&
                braces.length &&
                braces[braces.length - 1].block &&
                parentheses === braces[braces.length - 1].parentheses
            ) {
                const next = nextText(i + 1);
                if (next && !next.startsWith('\n') && !isComment(next)) {
                    lineBreak();
                }
            }
        }
        return result;
    }

    /** Indent braces while leaving the contents of multiline strings untouched. */
    function indentBlocks(source, unit) {
        const lines = source.split('\n');
        let depth = 0;
        let quote = null;
        let escaped = false;
        return lines
            .map((line) => {
                const insideString = quote !== null;
                const trimmed = line.trimStart();
                const closing = !insideString && trimmed.startsWith('}') ? 1 : 0;
                const output = insideString ? line : trimmed ? unit.repeat(Math.max(0, depth - closing)) + trimmed : '';
                for (let i = 0; i < line.length; i++) {
                    const ch = line[i];
                    if (quote) {
                        if (escaped) {
                            escaped = false;
                        } else if (ch === '\\') {
                            escaped = true;
                        } else if (ch === quote) {
                            quote = null;
                        }
                        continue;
                    }
                    if (ch === '"' || ch === "'") {
                        quote = ch;
                        continue;
                    }
                    if (ch === '#' || (ch === '/' && line[i + 1] === '/')) {
                        break;
                    }
                    if (ch === '{') {
                        depth++;
                    } else if (ch === '}') {
                        depth = Math.max(0, depth - 1);
                    }
                }
                return output;
            })
            .join('\n');
    }

    function format(source, options = {}) {
        const eol = source.includes('\r\n') ? '\r\n' : '\n';
        const unit = options.insertSpaces === false ? '\t' : ' '.repeat(Math.max(1, options.tabSize || 4));
        const normalized = source.replace(/\r\n/g, '\n');
        return formatArrays(indentBlocks(separateBlocks(normalized), unit), unit, 80).replace(/\n/g, eol);
    }

    return {format};
});
