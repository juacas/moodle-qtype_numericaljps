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
 * @module     qtype_numericaljps/jps/jpscriptValidation
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/**
 * JPScript Validation Module
 * Provides code validation and error checking for JPScript language.
 */
/* global monaco */

define('jpscriptValidation', [], function () {
    'use strict';
    const KEYWORDS = [
        'func',
        'function',
        'global',
        'var',
        'return',
        'if',
        'else',
        'while',
        'for',
        'foreach',
        'print',
        'halt',
        'unset'
    ];
    /**
     * Tokenize the given code into an array of tokens.
     * @param {*} code
     * @returns
     */
    function tokenize(code) {
        const tokens = [];
        const lines = code.split('\n');

        for (let lineNum = 0; lineNum < lines.length; lineNum++) {
            const line = lines[lineNum];
            let col = 0;

            while (col < line.length) {
                const ch = line[col];

                // Skip whitespace
                if (/\s/.test(ch)) {
                    col++;
                    continue;
                }

                // Skip comments
                if (ch === '/' && line[col + 1] === '/') {
                    break;
                }
                if (ch === '#') {
                    break;
                }

                // String literals
                if (ch === '"' || ch === "'") {
                    const quote = ch;
                    let str = ch;
                    col++;
                    while (col < line.length && line[col] !== quote) {
                        if (line[col] === '\\') {
                            col++;
                        }
                        str += line[col];
                        col++;
                    }
                    if (col < line.length) {
                        str += line[col];
                    }
                    tokens.push({type: 'string', value: str, line: lineNum + 1, col: col - str.length + 1});
                    col++;
                    continue;
                }

                // Numbers
                if (/\d/.test(ch) || (ch === '.' && /\d/.test(line[col + 1] || ''))) {
                    const num = line.slice(col).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/)[0];
                    tokens.push({type: 'number', value: num, line: lineNum + 1, col: col + 1});
                    col += num.length;
                    continue;
                }

                // Support π as a numeric literal
                if (ch === 'π') {
                    tokens.push({type: 'number', value: 'π', line: lineNum + 1, col: col + 1});
                    col++;
                    continue;
                }

                // Identifiers and keywords
                if (/[A-Za-z_]/.test(ch)) {
                    let id = '';
                    const startCol = col;
                    while (col < line.length && /[A-Za-z0-9_]/.test(line[col])) {
                        id += line[col];
                        col++;
                    }
                    const type = KEYWORDS.includes(id) ? 'keyword' : 'identifier';
                    tokens.push({type, value: id, line: lineNum + 1, col: startCol + 1});
                    continue;
                }

                // Operators and punctuation
                const operators = ['==', '!=', '<=', '>=', '&&', '||'];
                let found = false;
                for (const op of operators) {
                    if (line.substr(col, op.length) === op) {
                        tokens.push({type: 'operator', value: op, line: lineNum + 1, col: col + 1});
                        col += op.length;
                        found = true;
                        break;
                    }
                }
                if (found) {
                    continue;
                }

                // Single char operators and punctuation
                if ('+-*/%^=<>!()[]{}:;,.'.includes(ch)) {
                    tokens.push({type: 'punctuation', value: ch, line: lineNum + 1, col: col + 1});
                    col++;
                    continue;
                }

                // Invalid character
                tokens.push({type: 'invalid', value: ch, line: lineNum + 1, col: col + 1});
                col++;
            }
        }

        return tokens;
    }
    /**
     * Validate the given code and return markers and errors.
     * @param {*} code
     * @returns
     */
    function validate(code) {
        const markers = [];
        const errors = [];
        const tokens = tokenize(code);

        // Check for invalid tokens
        tokens.forEach((tok) => {
            if (tok.type === 'invalid') {
                const msg = `Invalid character '${tok.value}'`;
                errors.push(`Line ${tok.line}: ${msg}`);
                markers.push({
                    severity: monaco.MarkerSeverity.Error,
                    startLineNumber: tok.line,
                    startColumn: tok.col,
                    endLineNumber: tok.line,
                    endColumn: tok.col + 1,
                    message: msg
                });
            }
        });

        // A dot in JPScript always introduces a qualified name or property.
        // Report malformed member access here instead of leaving the PHP parser
        // to produce a later, unrelated-looking error (for example, expected ';').
        tokens.forEach((tok, idx) => {
            if (tok.value !== '.') {
                return;
            }
            const next = tokens[idx + 1];
            if (next && next.type === 'identifier') {
                return;
            }

            const msg = "Se esperaba identificador tras '.'";
            errors.push(`Line ${tok.line}: ${msg}`);
            markers.push({
                severity: monaco.MarkerSeverity.Error,
                startLineNumber: tok.line,
                startColumn: tok.col,
                endLineNumber: tok.line,
                endColumn: tok.col + 1,
                message: msg
            });
        });

        // Check for spaces in identifiers (adjacent identifiers without operator)
        for (let i = 0; i < tokens.length - 1; i++) {
            const curr = tokens[i];
            const next = tokens[i + 1];

            // Two identifiers in a row on same line = space in identifier name
            if (curr.type === 'identifier' && next.type === 'identifier' && curr.line === next.line) {
                const msg = `Invalid identifier: space between '${curr.value}' and '${next.value}'`;
                errors.push(`Line ${curr.line}: ${msg}`);
                markers.push({
                    severity: monaco.MarkerSeverity.Error,
                    startLineNumber: curr.line,
                    startColumn: curr.col,
                    endLineNumber: next.line,
                    endColumn: next.col + next.value.length,
                    message: msg
                });
            }
        }

        // NEW: Track brace depth to know if we're inside object literal
        // let braceDepth = 0;
        const braceContextStack = []; // Track what each brace is for

        tokens.forEach((tok, idx) => {
            if (tok.value === '{') {
                const prev = idx > 0 ? tokens[idx - 1] : null;
                // It's an object literal if after = or : or [ or (
                const isObjectLiteral =
                    prev &&
                    (prev.value === '=' ||
                        prev.value === ':' ||
                        prev.value === '[' ||
                        prev.value === '(' ||
                        prev.value === ',');
                braceContextStack.push({isObjectLiteral, tokenIdx: idx});
            } else if (tok.value === '}') {
                if (braceContextStack.length > 0) {
                    braceContextStack.pop();
                }
            }
        });

        // Reset for actual validation pass
        braceContextStack.length = 0;

        // Check for invalid sequences
        for (let i = 0; i < tokens.length - 1; i++) {
            const curr = tokens[i];
            const next = tokens[i + 1];
            const prev = i > 0 ? tokens[i - 1] : null;

            // Track context
            if (curr.value === '{') {
                const isObjectLiteral =
                    prev &&
                    (prev.value === '=' ||
                        prev.value === ':' ||
                        prev.value === '[' ||
                        prev.value === '(' ||
                        prev.value === ',');
                braceContextStack.push({isObjectLiteral});
            } else if (curr.value === '}') {
                if (braceContextStack.length > 0) {
                    braceContextStack.pop();
                }
            }

            const inObjectLiteral = braceContextStack.some((ctx) => ctx.isObjectLiteral);

            if (curr.value === ':' && !inObjectLiteral) {
                const msg = "Unexpected ':' outside an object literal";
                errors.push(`Line ${curr.line}: ${msg}`);
                markers.push({
                    severity: monaco.MarkerSeverity.Error,
                    startLineNumber: curr.line,
                    startColumn: curr.col,
                    endLineNumber: curr.line,
                    endColumn: curr.col + 1,
                    message: msg
                });
            }

            // NEW: Check for invalid property names in object literals
            // Pattern: identifier + punctuation (not :) + something (invalid property name with symbols)
            if (
                inObjectLiteral &&
                curr.type === 'identifier' &&
                next.type === 'punctuation' &&
                next.value !== ':' &&
                next.value !== ',' &&
                next.value !== '}' &&
                next.value !== ']' &&
                next.value !== ')'
            ) {
                // Look ahead to see if there's a colon after this
                let hasColonAhead = false;
                for (let j = i + 1; j < Math.min(i + 5, tokens.length); j++) {
                    if (tokens[j].value === ':') {
                        hasColonAhead = true;
                        break;
                    }
                    if (tokens[j].value === ',' || tokens[j].value === '}') {
                        break;
                    }
                }

                if (hasColonAhead) {
                    const msg = `Invalid property name: '${next.value}' cannot be used in identifier`;
                    errors.push(`Line ${next.line}: ${msg}`);
                    markers.push({
                        severity: monaco.MarkerSeverity.Error,
                        startLineNumber: next.line,
                        startColumn: next.col,
                        endLineNumber: next.line,
                        endColumn: next.col + 1,
                        message: msg
                    });
                }
            }

            // String/number/identifier followed by identifier without comma/operator
            if (
                (curr.type === 'string' ||
                    curr.type === 'number' ||
                    (curr.type === 'identifier' && prev && prev.value === ':')) &&
                next.type === 'identifier' &&
                inObjectLiteral
            ) {
                const msg = `Missing comma or operator before '${next.value}'`;
                errors.push(`Line ${next.line}: ${msg}`);
                markers.push({
                    severity: monaco.MarkerSeverity.Error,
                    startLineNumber: next.line,
                    startColumn: next.col,
                    endLineNumber: next.line,
                    endColumn: next.col + next.value.length,
                    message: msg
                });
            }

            // Semicolon in object literal (ONLY if inside object literal)
            if (curr.value === ';' && inObjectLiteral && next.type === 'identifier') {
                const msg = `Unexpected semicolon in object literal (use comma instead)`;
                errors.push(`Line ${curr.line}: ${msg}`);
                markers.push({
                    severity: monaco.MarkerSeverity.Error,
                    startLineNumber: curr.line,
                    startColumn: curr.col,
                    endLineNumber: curr.line,
                    endColumn: curr.col + 1,
                    message: msg
                });
            }

            // Invalid operators in object literals (ONLY if inside object literal)
            if (
                (curr.value === '/' || curr.value === '*' || curr.value === '-' || curr.value === '+') &&
                next.type === 'identifier' &&
                prev &&
                inObjectLiteral &&
                (prev.type === 'string' ||
                    prev.type === 'number' ||
                    (prev.type === 'identifier' && tokens[i - 2] && tokens[i - 2].value === ':'))
            ) {
                // Check if it's not part of an expression
                let isExpression = false;
                for (let j = i - 1; j >= 0; j--) {
                    if (
                        tokens[j].value === '=' ||
                        tokens[j].value === ':' ||
                        tokens[j].value === '(' ||
                        tokens[j].value === '['
                    ) {
                        isExpression = true;
                        break;
                    }
                    if (tokens[j].value === '{' || tokens[j].value === '}' || tokens[j].value === ';') {
                        break;
                    }
                }

                if (!isExpression) {
                    const msg = `Unexpected operator '${curr.value}' in object literal (use comma to separate properties)`;
                    errors.push(`Line ${curr.line}: ${msg}`);
                    markers.push({
                        severity: monaco.MarkerSeverity.Error,
                        startLineNumber: curr.line,
                        startColumn: curr.col,
                        endLineNumber: curr.line,
                        endColumn: curr.col + 1,
                        message: msg
                    });
                }
            }
        }

        // Check for consecutive commas or invalid comma usage
        for (let i = 0; i < tokens.length; i++) {
            const curr = tokens[i];

            if (curr.value === ',') {
                const prev = i > 0 ? tokens[i - 1] : null;
                const next = i < tokens.length - 1 ? tokens[i + 1] : null;

                // Comma after opening brace/bracket/paren or before closing
                if (prev && (prev.value === '{' || prev.value === '[' || prev.value === '(')) {
                    const msg = `Unexpected comma after '${prev.value}'`;
                    errors.push(`Line ${curr.line}: ${msg}`);
                    markers.push({
                        severity: monaco.MarkerSeverity.Error,
                        startLineNumber: curr.line,
                        startColumn: curr.col,
                        endLineNumber: curr.line,
                        endColumn: curr.col + 1,
                        message: msg
                    });
                }

                if (next && (next.value === '}' || next.value === ']' || next.value === ')')) {
                    const msg = `Unexpected comma before '${next.value}'`;
                    errors.push(`Line ${curr.line}: ${msg}`);
                    markers.push({
                        severity: monaco.MarkerSeverity.Error,
                        startLineNumber: curr.line,
                        startColumn: curr.col,
                        endLineNumber: curr.line,
                        endColumn: curr.col + 1,
                        message: msg
                    });
                }

                // Consecutive commas
                if (next && next.value === ',') {
                    const msg = `Consecutive commas (missing value)`;
                    errors.push(`Line ${curr.line}: ${msg}`);
                    markers.push({
                        severity: monaco.MarkerSeverity.Error,
                        startLineNumber: curr.line,
                        startColumn: curr.col,
                        endLineNumber: next.line,
                        endColumn: next.col + 1,
                        message: msg
                    });
                }

                // Comma after operator or colon
                if (prev && (prev.type === 'operator' || prev.value === ':')) {
                    const msg = `Unexpected comma after '${prev.value}'`;
                    errors.push(`Line ${curr.line}: ${msg}`);
                    markers.push({
                        severity: monaco.MarkerSeverity.Error,
                        startLineNumber: curr.line,
                        startColumn: curr.col,
                        endLineNumber: curr.line,
                        endColumn: curr.col + 1,
                        message: msg
                    });
                }
            }
        }

        // Check bracket/brace/paren matching
        const braceStack = [];
        const bracketStack = [];
        const parenStack = [];

        tokens.forEach((tok) => {
            if (tok.value === '{') {
                braceStack.push(tok);
            } else if (tok.value === '}') {
                if (braceStack.length === 0) {
                    const msg = `Unmatched closing brace`;
                    errors.push(`Line ${tok.line}: ${msg}`);
                    markers.push({
                        severity: monaco.MarkerSeverity.Error,
                        startLineNumber: tok.line,
                        startColumn: tok.col,
                        endLineNumber: tok.line,
                        endColumn: tok.col + 1,
                        message: msg
                    });
                } else {
                    braceStack.pop();
                }
            } else if (tok.value === '[') {
                bracketStack.push(tok);
            } else if (tok.value === ']') {
                if (bracketStack.length === 0) {
                    const msg = `Unmatched closing bracket`;
                    errors.push(`Line ${tok.line}: ${msg}`);
                    markers.push({
                        severity: monaco.MarkerSeverity.Error,
                        startLineNumber: tok.line,
                        startColumn: tok.col,
                        endLineNumber: tok.line,
                        endColumn: tok.col + 1,
                        message: msg
                    });
                } else {
                    bracketStack.pop();
                }
            } else if (tok.value === '(') {
                parenStack.push(tok);
            } else if (tok.value === ')') {
                if (parenStack.length === 0) {
                    const msg = `Unmatched closing parenthesis`;
                    errors.push(`Line ${tok.line}: ${msg}`);
                    markers.push({
                        severity: monaco.MarkerSeverity.Error,
                        startLineNumber: tok.line,
                        startColumn: tok.col,
                        endLineNumber: tok.line,
                        endColumn: tok.col + 1,
                        message: msg
                    });
                } else {
                    parenStack.pop();
                }
            }
        });

        // Unclosed brackets/braces/parens
        braceStack.forEach((tok) => {
            const msg = `Unclosed brace`;
            errors.push(`Line ${tok.line}: ${msg}`);
            markers.push({
                severity: monaco.MarkerSeverity.Error,
                startLineNumber: tok.line,
                startColumn: tok.col,
                endLineNumber: tok.line,
                endColumn: tok.col + 1,
                message: msg
            });
        });

        bracketStack.forEach((tok) => {
            const msg = `Unclosed bracket`;
            errors.push(`Line ${tok.line}: ${msg}`);
            markers.push({
                severity: monaco.MarkerSeverity.Error,
                startLineNumber: tok.line,
                startColumn: tok.col,
                endLineNumber: tok.line,
                endColumn: tok.col + 1,
                message: msg
            });
        });

        parenStack.forEach((tok) => {
            const msg = `Unclosed parenthesis`;
            errors.push(`Line ${tok.line}: ${msg}`);
            markers.push({
                severity: monaco.MarkerSeverity.Error,
                startLineNumber: tok.line,
                startColumn: tok.col,
                endLineNumber: tok.line,
                endColumn: tok.col + 1,
                message: msg
            });
        });

        return {markers, errors};
    }

    return {validate};
});
