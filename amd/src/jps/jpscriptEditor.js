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
 * @module     qtype_numericaljps/jps/jpscriptEditor
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/**
 * JPScript Monaco Editor Module.
 * Provides a configured Monaco editor instance for JPScript language.
 *
 */
/* global monaco */
define('jpscriptEditor', ['qtype_numericaljps/jps/jpscriptFormatter'], function (Formatter) {
    'use strict';
    const JPSCRIPT_KEYWORDS = [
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
     * Create and configure a Monaco editor instance for JPScript.
     * @param {string} containerId - The ID of the container element.
     * @param {string} initialCode - The initial code to load into the editor.
     * @param {Function} onBreakpointToggle - Callback when a breakpoint is toggled.
     * @param {Array} functionList - List of functions for autocomplete (optional).
     * @param {Object} functionHelp - Signatures and usage documentation, keyed by function name.
     * @returns {*} - The created Monaco editor instance.
     */
    function createEditor(containerId, initialCode, onBreakpointToggle, functionList = [], functionHelp = {}) {
        if (!monaco || !monaco.editor) {
            // Console.error('Monaco not ready');
            return null;
        }

        // Register language
        monaco.languages.register({id: 'jpscript'});

        // Indent relative to the line containing the opening brace. Monaco then
        // aligns a closing brace with that line, even after a long if/for header.
        monaco.languages.setLanguageConfiguration('jpscript', {
            comments: {lineComment: '//', blockComment: ['/*', '*/']},
            brackets: [
                ['{', '}'],
                ['[', ']'],
                ['(', ')']
            ],
            autoClosingPairs: [
                {open: '{', close: '}'},
                {open: '[', close: ']'},
                {open: '(', close: ')'},
                {open: '"', close: '"', notIn: ['string', 'comment']},
                {open: "'", close: "'", notIn: ['string', 'comment']}
            ],
            indentationRules: {
                increaseIndentPattern: /^(?!\s*(?:\/\/|#)).*\{[^}]*$/,
                decreaseIndentPattern: /^\s*\}/
            },
            onEnterRules: [
                {
                    beforeText: /^(?!\s*(?:\/\/|#)).*\{\s*$/,
                    afterText: /^\s*\}/,
                    action: {indentAction: monaco.languages.IndentAction.IndentOutdent}
                }
            ]
        });

        monaco.languages.registerDocumentFormattingEditProvider('jpscript', {
            provideDocumentFormattingEdits: (model, options) => {
                const source = model.getValue();
                const formatted = Formatter.format(source, options);
                return formatted === source ? [] : [{range: model.getFullModelRange(), text: formatted}];
            }
        });

        // Tokenizer
        monaco.languages.setMonarchTokensProvider('jpscript', {
            keywords: JPSCRIPT_KEYWORDS,
            operators: ['=', '+', '-', '*', '/', '%', '^', '==', '!=', '<', '<=', '>', '>=', '&&', '||', '!'],
            tokenizer: {
                root: [
                    [/\b(?:func|function|global|var|return|if|else|while|for|foreach|print|halt|unset)\b/, 'keyword'],
                    [/[{}()[\]]/, '@brackets'],
                    [/[:]/, 'delimiter'],
                    [/[a-zA-Z_][a-zA-Z0-9_]*/, 'identifier'],
                    [/"/, 'string', 'string_d'],
                    [/'/, 'string', 'string_s'],
                    [/\d*\.\d+(?:[eE][+-]?\d+)?|\d+\.\d*(?:[eE][+-]?\d+)?|\d+(?:[eE][+-]?\d+)?/, 'number'],
                    [/\/\/.*$/, 'comment'],
                    [/#.*$/, 'comment'],
                    [/!=|==|<=|>=|&&|\|\||[=+\-*/%^<>!]/, 'operator'],
                    [/,|;|\./, 'delimiter']
                ],
                string_d: [
                    [/[^"\\]+/, 'string'],
                    [/\\./, 'string.escape'],
                    [/"/, 'string', '@pop']
                ],
                string_s: [
                    [/[^'\\]+/, 'string'],
                    [/\\./, 'string.escape'],
                    [/'/, 'string', '@pop']
                ]
            }
        });

        // Themes
        monaco.editor.defineTheme('jpscript-dark', {
            base: 'vs-dark',
            inherit: true,
            rules: [{token: 'keyword', foreground: '4FC1FF', fontStyle: 'bold'}],
            colors: {'editor.background': '#1e1e1e'}
        });

        monaco.editor.defineTheme('jpscript-light', {
            base: 'vs',
            inherit: true,
            rules: [{token: 'keyword', foreground: '0d65b5', fontStyle: 'bold'}],
            colors: {'editor.background': '#ffffff'}
        });

        // Apply stored theme
        const stored = localStorage.getItem('jpsTheme') || 'dark';
        monaco.editor.setTheme(stored === 'light' ? 'jpscript-light' : 'jpscript-dark');
        if (stored === 'light') {
            document.body.classList.add('light');
        }

        // Create editor instance
        const editor = monaco.editor.create(document.getElementById(containerId), {
            value: initialCode,
            language: 'jpscript',
            automaticLayout: true,
            minimap: {enabled: true},
            parameterHints: {enabled: true},
            autoIndent: 'full',
            insertSpaces: true,
            tabSize: 4,
            quickSuggestions: {other: true, comments: false, strings: false},
            suggestOnTriggerCharacters: true,
            fontSize: 13,
            lineNumbers: 'on',
            glyphMargin: false
        });

        // Keyboard shortcut: Ctrl/Cmd + Alt + P inserts π
        const KeyP = (monaco.KeyCode && (monaco.KeyCode.KeyP ?? monaco.KeyCode.KEY_P)) || 0x19; // Fallback if needed
        /**
         * Create a keybinding for Ctrl/Cmd + Alt + P.
         * @returns
         */
        function combineKeys() {
            // eslint-disable-next-line no-bitwise
            return monaco.KeyMod.CtrlCmd | monaco.KeyMod.Alt | KeyP;
        }
        const piKeybinding = combineKeys();
        editor.addAction({
            id: 'insert-pi',
            label: M.util.get_string('jpside_insertpi', 'qtype_numericaljps'),
            keybindings: [piKeybinding],
            contextMenuGroupId: 'navigation',
            run: (ed) => {
                const sel = ed.getSelection();
                ed.executeEdits('insert-pi', [{range: sel, text: 'π', forceMoveMarkers: true}]);
                ed.focus();
            }
        });

        // Click on line numbers for breakpoint toggle
        editor.onMouseDown((e) => {
            const target = e.target;
            if (target.type === monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS) {
                const lineNumber = target.position.lineNumber;
                if (onBreakpointToggle) {
                    onBreakpointToggle(lineNumber);
                }
            }
        });

        // Autocomplete provider
        const activeFunctionArgument = setupAutoComplete(functionList, functionHelp);
        let signatureTimer = null;
        const cursorListener = editor.onDidChangeCursorPosition(() => {
            window.clearTimeout(signatureTimer);
            signatureTimer = window.setTimeout(() => {
                const model = editor.getModel();
                const position = editor.getPosition();
                if (model && position && activeFunctionArgument(model.getValue(), model.getOffsetAt(position))) {
                    editor.trigger('jpscript', 'editor.action.triggerParameterHints', {});
                }
            }, 120);
        });
        editor.onDidDispose(() => {
            window.clearTimeout(signatureTimer);
            cursorListener.dispose();
        });
        positionCompletionHelp(editor);

        return editor;
    }

    /**
     * Monaco normally places completion documentation beside the suggestion list.
     * Keep it below the list so both panels fit in the IDE viewport.
     * @param {*} editor Monaco editor instance.
     */
    function positionCompletionHelp(editor) {
        const root = editor.getDomNode();
        if (!root || typeof MutationObserver === 'undefined') {
            return;
        }

        let detailsNode = null;
        let suggestionNode = null;
        let shiftX = 0;
        let shiftY = 0;
        let scheduled = false;
        const geometryObserver = new MutationObserver(schedule);
        const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);

        /** Watch the current suggestion list and its documentation panel. */
        function watchWidgets() {
            const nextSuggestion = root.querySelector('.suggest-widget');
            // Monaco renders detail overlays in a portal outside the editor DOM node.
            const nextDetails = document.querySelector('.overflowingOverlayWidgets .suggest-details-container');
            if (nextSuggestion === suggestionNode && nextDetails === detailsNode) {
                return;
            }
            geometryObserver.disconnect();
            if (resizeObserver) {
                resizeObserver.disconnect();
            }
            suggestionNode = nextSuggestion;
            detailsNode = nextDetails;
            shiftX = 0;
            shiftY = 0;
            for (const node of [suggestionNode, detailsNode]) {
                if (node) {
                    geometryObserver.observe(node, {
                        attributes: true,
                        attributeFilter: ['style', 'class'],
                        childList: node === detailsNode,
                        subtree: node === detailsNode,
                        characterData: node === detailsNode
                    });
                    if (resizeObserver) {
                        resizeObserver.observe(node);
                    }
                }
            }
            schedule();
        }

        /** Size the documentation to its content and place it under the list. */
        function layout() {
            watchWidgets();
            if (!suggestionNode || !detailsNode) {
                return;
            }
            const suggestion = suggestionNode.getBoundingClientRect();
            if (!suggestion.width || !suggestion.height || !detailsNode.offsetWidth) {
                return;
            }
            const detail = detailsNode.querySelector('.suggest-details');
            const body = detail && detail.querySelector('.body');
            if (!body) {
                return;
            }

            const viewportWidth = document.documentElement.clientWidth;
            const viewportHeight = document.documentElement.clientHeight;
            const width = Math.min(Math.max(suggestion.width, 480), viewportWidth - 16);
            const widthCss = `${width}px`;
            if (detailsNode.style.width !== widthCss) {
                detailsNode.style.width = widthCss;
            }
            const innerWidthCss = `${width - 2}px`;
            if (detail.style.width !== innerWidthCss) {
                detail.style.width = innerWidthCss;
            }

            const current = detailsNode.getBoundingClientRect();
            const below = viewportHeight - suggestion.bottom - 12;
            const above = suggestion.top - 12;
            const contentHeight = Math.max(44, Math.ceil(body.scrollHeight + 4));
            const placeBelow = below >= contentHeight || below >= above;
            const available = Math.max(0, placeBelow ? below : above);
            const height = Math.min(contentHeight, available);
            const heightCss = `${height}px`;
            if (detailsNode.style.height !== heightCss) {
                detailsNode.style.height = heightCss;
            }
            if (detail.style.height !== `${Math.max(0, height - 2)}px`) {
                detail.style.height = `${Math.max(0, height - 2)}px`;
            }
            if (detailsNode.style.maxHeight !== heightCss) {
                detailsNode.style.maxHeight = heightCss;
            }

            const left = Math.max(8, Math.min(suggestion.left, viewportWidth - width - 8));
            const top = placeBelow ? suggestion.bottom + 4 : suggestion.top - height - 4;
            const nextX = Math.round(left - (current.left - shiftX));
            const nextY = Math.round(top - (current.top - shiftY));
            const transform = `translate(${nextX}px, ${nextY}px)`;
            shiftX = nextX;
            shiftY = nextY;
            if (detailsNode.style.transform !== transform) {
                detailsNode.style.transform = transform;
            }
        }

        /** Coalesce layout updates from Monaco and viewport changes. */
        function schedule() {
            if (scheduled) {
                return;
            }
            scheduled = true;
            window.setTimeout(() => {
                scheduled = false;
                layout();
            }, 0);
        }

        const discoveryObserver = new MutationObserver(watchWidgets);
        discoveryObserver.observe(document.body, {childList: true, subtree: true});
        watchWidgets();
        window.addEventListener('resize', schedule);
        const layoutListener = editor.onDidLayoutChange(schedule);
        const scrollListener = editor.onDidScrollChange(schedule);
        editor.onDidDispose(() => {
            discoveryObserver.disconnect();
            geometryObserver.disconnect();
            if (resizeObserver) {
                resizeObserver.disconnect();
            }
            window.removeEventListener('resize', schedule);
            layoutListener.dispose();
            scrollListener.dispose();
        });
    }
    /**
     * Configure autocomplete for the editor.
     * @param {Array} functionList - List of functions for autocomplete (optional).
     * @param {Object} functionHelp - Signatures and usage documentation, keyed by function name.
     */
    function setupAutoComplete(functionList = [], functionHelp = {}) {
        const helpLabels = document.documentElement.lang.toLowerCase().startsWith('es')
            ? {example: 'Ejemplo', output: 'Resultado'}
            : {example: 'Example', output: 'Output'};
        /**
         * Build a documented completion item for a built-in function.
         * @param {string} name Full function name.
         * @param {string} insertText Text to insert at the cursor.
         * @returns {Object} Monaco completion item.
         */
        function functionSuggestion(name, insertText = name) {
            const help = functionHelp[name];
            const item = {
                label: name,
                kind: monaco.languages.CompletionItemKind.Function,
                insertText
            };
            if (help) {
                item.detail = help.signature;
                item.documentation = {
                    value:
                        `${help.description}\n\n**${helpLabels.example}**\n\n\`\`\`jpscript\n${help.example}\n\`\`\`` +
                        (help.output ? `\n\n**${helpLabels.output}**\n\n\`\`\`text\n${help.output}\n\`\`\`` : '')
                };
                if (help.deprecated && monaco.languages.CompletionItemTag) {
                    item.tags = [monaco.languages.CompletionItemTag.Deprecated];
                }
            }
            return item;
        }
        /**
         * Build symbol index from source code.
         * @param {*} source
         * @returns
         */
        function buildSymbolIndex(source) {
            const identifiers = new Set();
            const functions = new Set();
            const objAttrs = new Map();

            const idRegex = /\b[A-Za-z_][.A-Za-z0-9_]*\b/g;
            const funcRegex = /\b(?:func|function)\s+([A-Za-z_][A-Za-z0-9_]*)/g;
            let m;

            while ((m = idRegex.exec(source))) {
                const id = m[0];
                if (!JPSCRIPT_KEYWORDS.includes(id)) {
                    identifiers.add(id);
                }
            }

            while ((m = funcRegex.exec(source))) {
                functions.add(m[1]);
            }

            const chainRegex = /\b([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\s*\.\s*([A-Za-z_]\w*)(?=\s|;|,|\)|$)/g;
            while ((m = chainRegex.exec(source))) {
                const parentPath = m[1];
                const attr = m[2];

                if (JPSCRIPT_KEYWORDS.includes(attr)) {
                    continue;
                }

                const matchStart = m.index;
                const matchEnd = chainRegex.lastIndex;
                const matchText = source.slice(matchStart, matchEnd);
                if (matchText.includes('\n')) {
                    continue;
                }

                if (!objAttrs.has(parentPath)) {
                    objAttrs.set(parentPath, new Set());
                }
                objAttrs.get(parentPath).add(attr);

                const parts = parentPath.split('.');
                if (parts.length === 1) {
                    const topObj = parts[0];
                    if (!JPSCRIPT_KEYWORDS.includes(attr)) {
                        if (!objAttrs.has(topObj)) {
                            objAttrs.set(topObj, new Set());
                        }
                        objAttrs.get(topObj).add(attr);
                    }
                } else if (parts.length > 1) {
                    for (let i = 0; i < parts.length - 1; i++) {
                        const parentKey = parts.slice(0, i + 1).join('.');
                        const childKey = parts[i + 1];
                        if (!JPSCRIPT_KEYWORDS.includes(childKey)) {
                            if (!objAttrs.has(parentKey)) {
                                objAttrs.set(parentKey, new Set());
                            }
                            objAttrs.get(parentKey).add(childKey);
                        }
                    }
                }
            }

            const assignRegex = /\b([A-Za-z_]\w*)\s*=\s*\{/g;
            while ((m = assignRegex.exec(source))) {
                const rootName = m[1];
                const startPos = assignRegex.lastIndex - 1;
                const endPos = findMatchingBrace(source, startPos);
                if (endPos === -1) {
                    continue;
                }
                parseObjectBody(source.slice(startPos + 1, endPos), rootName, objAttrs);
            }

            return {identifiers, functions, objAttrs};
        }

        /**
         * Find the matching closing brace for an opening brace in the source code.
         * @param {*} src
         * @param {*} openIndex
         * @returns
         */
        function findMatchingBrace(src, openIndex) {
            let depth = 0;
            for (let i = openIndex; i < src.length; i++) {
                const ch = src[i];
                if (ch === '{') {
                    depth++;
                } else if (ch === '}') {
                    depth--;
                    if (depth === 0) {
                        return i;
                    }
                }
            }
            return -1;
        }
        /**
         *
         * @param {*} body
         * @param {*} currentPath
         * @param {*} objAttrs
         */
        function parseObjectBody(body, currentPath, objAttrs) {
            const keyRegex = /([A-Za-z_]\w*)\s*:/g;
            let m;
            while ((m = keyRegex.exec(body))) {
                const key = m[1];
                if (JPSCRIPT_KEYWORDS.includes(key)) {
                    continue;
                }

                if (!objAttrs.has(currentPath)) {
                    objAttrs.set(currentPath, new Set());
                }
                objAttrs.get(currentPath).add(key);

                let idx = keyRegex.lastIndex;
                while (idx < body.length && /\s/.test(body[idx])) {
                    idx++;
                }
                if (body[idx] === '{') {
                    const subStart = idx;
                    const subEnd = findMatchingBrace(body, subStart);
                    if (subEnd !== -1) {
                        const inner = body.slice(subStart + 1, subEnd);
                        parseObjectBody(inner, currentPath + '.' + key, objAttrs);
                    }
                }
            }
        }

        monaco.languages.registerCompletionItemProvider('jpscript', {
            triggerCharacters: ['.', '(', ','],
            provideCompletionItems: (model, position) => {
                const source = model.getValue();
                const {identifiers, functions, objAttrs} = buildSymbolIndex(source);
                // Add built-in functions from the controller.
                functionList.forEach((fn) => {
                    identifiers.add(fn);
                    functions.add(fn);
                });
                const lineText = model.getLineContent(position.lineNumber);
                const left = lineText.slice(0, position.column - 1);

                const chainMatch = /([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\.([A-Za-z_]\w*)?$/.exec(left);
                let objectPath = null;
                if (chainMatch) {
                    objectPath = chainMatch[1];
                }

                const suggestions = [];

                if (objectPath) {
                    if (objAttrs.has(objectPath)) {
                        objAttrs.get(objectPath).forEach((attr) => {
                            if (attr === chainMatch[2]) {
                                return;
                            }
                            suggestions.push({
                                label: attr,
                                kind: monaco.languages.CompletionItemKind.Property,
                                insertText: attr,
                                detail: `prop of ${objectPath}`,
                                sortText: `z_${attr}`
                            });
                        });
                    }
                    functionList
                        .filter((name) => name.startsWith(objectPath + '.'))
                        .forEach((name) => {
                            const remainder = name.slice(objectPath.length + 1);
                            if (!remainder.includes('.')) {
                                const item = functionSuggestion(name, remainder);
                                item.filterText = remainder;
                                item.sortText = `a_${remainder}`;
                                suggestions.push(item);
                            }
                        });
                    return {suggestions};
                }

                identifiers.forEach((id) => {
                    suggestions.push(
                        functionList.includes(id)
                            ? functionSuggestion(id)
                            : {
                                  label: id,
                                  kind: functions.has(id)
                                      ? monaco.languages.CompletionItemKind.Function
                                      : monaco.languages.CompletionItemKind.Variable,
                                  insertText: id
                              }
                    );
                });
                return {suggestions};
            }
        });

        /**
         * Find the innermost documented function call and its current argument index.
         * @param {string} source Current editor content.
         * @param {number} offset Cursor offset in the editor content.
         * @returns {{name: string, argument: number}|null} Active documented call, if any.
         */
        function activeFunctionArgument(source, offset) {
            const delimiters = [];
            let quote = null;
            let escaped = false;
            let lineComment = false;
            let blockComment = false;
            for (let i = 0; i < offset; i++) {
                const ch = source[i];
                const next = source[i + 1];
                if (lineComment) {
                    if (ch === '\n') {
                        lineComment = false;
                    }
                    continue;
                }
                if (blockComment) {
                    if (ch === '*' && next === '/') {
                        blockComment = false;
                        i++;
                    }
                    continue;
                }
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
                if (ch === '/' && next === '/') {
                    lineComment = true;
                    i++;
                    continue;
                }
                if (ch === '/' && next === '*') {
                    blockComment = true;
                    i++;
                    continue;
                }
                if (ch === '#') {
                    lineComment = true;
                    continue;
                }
                if (ch === '"' || ch === "'") {
                    quote = ch;
                    continue;
                }
                if (ch === '(' || ch === '[' || ch === '{') {
                    delimiters.push({type: ch, index: i, argument: 0});
                } else if (ch === ')' || ch === ']' || ch === '}') {
                    const expected = ch === ')' ? '(' : ch === ']' ? '[' : '{';
                    for (let j = delimiters.length - 1; j >= 0; j--) {
                        if (delimiters[j].type === expected) {
                            delimiters.length = j;
                            break;
                        }
                    }
                } else if (ch === ',' && delimiters.length && delimiters[delimiters.length - 1].type === '(') {
                    delimiters[delimiters.length - 1].argument++;
                }
            }
            if (quote || lineComment || blockComment) {
                return null;
            }
            // A cursor inside a nested function name precedes its opening parenthesis.
            // Prefer that call over the enclosing function's argument list.
            let start = offset;
            let end = offset;
            while (start > 0 && /[A-Za-z0-9_.]/.test(source[start - 1])) {
                start--;
            }
            while (end < source.length && /[A-Za-z0-9_.]/.test(source[end])) {
                end++;
            }
            const name = source.slice(start, end);
            if (
                /^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*$/.test(name) &&
                /^\s*\(/.test(source.slice(end)) &&
                (functionHelp[name] || userFunctionHelp(source, name))
            ) {
                return {name, argument: 0};
            }
            for (let i = delimiters.length - 1; i >= 0; i--) {
                const delimiter = delimiters[i];
                if (delimiter.type !== '(') {
                    continue;
                }
                const beforeCall = source.slice(0, delimiter.index);
                const match = /([A-Za-z_]\w*(?:\.[A-Za-z_]\w*)*)\s*$/.exec(beforeCall);
                if (match && (functionHelp[match[1]] || userFunctionHelp(source, match[1]))) {
                    return {name: match[1], argument: delimiter.argument};
                }
            }
            return null;
        }

        /**
         * Locate a user function declaration to provide its argument names.
         * @param {string} source Script source.
         * @param {string} name Function name.
         * @returns {Object|null} Signature information, if declared.
         */
        function userFunctionHelp(source, name) {
            if (!/^[A-Za-z_]\w*$/.test(name)) {
                return null;
            }
            const declarations = /\b(?:func|function)\s+([A-Za-z_]\w*)\s*\(([^()]*)\)/g;
            let match;
            while ((match = declarations.exec(source))) {
                if (match[1] === name) {
                    return {signature: name + '(' + match[2].trim() + ')', description: ''};
                }
            }
            return null;
        }

        /** Show documented parameter names and function help while editing arguments. */
        monaco.languages.registerSignatureHelpProvider('jpscript', {
            signatureHelpTriggerCharacters: ['(', ','],
            signatureHelpRetriggerCharacters: [','],
            provideSignatureHelp: (model, position) => {
                const source = model.getValue();
                const activeCall = activeFunctionArgument(source, model.getOffsetAt(position));
                if (!activeCall) {
                    return null;
                }
                const help = functionHelp[activeCall.name] || userFunctionHelp(source, activeCall.name);
                const signature = help.signature;
                const open = signature.indexOf('(');
                const close = signature.lastIndexOf(')');
                const parameterNames =
                    open >= 0 && close > open
                        ? signature
                              .slice(open + 1, close)
                              .split(',')
                              .map((parameter) => parameter.trim())
                              .filter(Boolean)
                        : [];
                const documentation =
                    `${help.description}` +
                    (help.example ? `\n\n${helpLabels.example}: ${help.example}` : '') +
                    (help.output ? `\n\n${helpLabels.output}: ${help.output}` : '');
                return {
                    value: {
                        signatures: [
                            {
                                label: signature,
                                documentation,
                                parameters: parameterNames.map((label) => ({label, documentation: help.description}))
                            }
                        ],
                        activeSignature: 0,
                        activeParameter: parameterNames.length
                            ? Math.min(activeCall.argument, parameterNames.length - 1)
                            : 0
                    },
                    dispose: () => {}
                };
            }
        });

        // Autocomplete for π when typing "pi"
        monaco.languages.registerCompletionItemProvider('jpscript', {
            triggerCharacters: ['p', 'P', 'π'],
            provideCompletionItems: (model, position) => {
                const word = model.getWordUntilPosition(position);
                const text = word.word || '';
                const range = new monaco.Range(
                    position.lineNumber,
                    word.startColumn,
                    position.lineNumber,
                    word.endColumn
                );

                // Offer π if prefix looks like "p" or "pi" (case-insensitive), or directly suggest π.
                if (/^p(i)?$/i.test(text) || text === '' || text === 'π') {
                    return {
                        suggestions: [
                            {
                                label: 'π',
                                kind: monaco.languages.CompletionItemKind.Constant,
                                insertText: 'π',
                                range,
                                detail: 'Pi constant (π). Type "pi" or use Ctrl/Cmd+Alt+P.',
                                filterText: 'pi',
                                sortText: '0000π'
                            }
                        ]
                    };
                }
                return {suggestions: []};
            }
        });
        return activeFunctionArgument;
    }
    /**
     * Configure the editor theme dark/light.
     * @param {*} themeName
     */
    function setTheme(themeName) {
        const isLight = themeName === 'light';
        monaco.editor.setTheme(isLight ? 'jpscript-light' : 'jpscript-dark');
        document.body.classList.toggle('light', isLight);
        localStorage.setItem('jpsTheme', themeName);
    }

    return {
        createEditor,
        setTheme,
        KEYWORDS: JPSCRIPT_KEYWORDS
    };
});
