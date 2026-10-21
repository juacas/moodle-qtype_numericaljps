/** Shared JPScript context comparison and review dialog. */
/* eslint-disable jsdoc/require-jsdoc, jsdoc/require-param */
define([], function() {
    'use strict';

    const node = (tag, className, text) => {
        const element = document.createElement(tag);
        if (className) { element.className = className; }
        if (text !== undefined) { element.textContent = text; }
        return element;
    };

    function stableValue(value) {
        if (Array.isArray(value)) { return value.map(stableValue); }
        if (value && typeof value === 'object') {
            return Object.fromEntries(Object.keys(value).sort().map(key => [key, stableValue(value[key])]));
        }
        return value;
    }

    function sameValue(left, right) {
        return JSON.stringify(stableValue(left)) === JSON.stringify(stableValue(right));
    }

    /** Compare the persisted fields that determine whether a context needs saving. */
    function areEqual(left, right) {
        if (!left || !right) { return false; }
        const keys = ['ctx_id', 'context_version', 'script', 'input_vars', 'files', 'plots', 'name', 'description'];
        return keys.every(key => sameValue(left[key], right[key]));
    }

    function entries(value) {
        if (Array.isArray(value)) {
            return Object.fromEntries(value.map((item, index) => [
                item && item.name !== undefined ? String(item.name) : String(index), item
            ]));
        }
        return value && typeof value === 'object' ? value : {};
    }

    /** Return added, removed and modified keys for a section in two contexts. */
    function compareEntries(previous, incoming) {
        const before = entries(previous);
        const after = entries(incoming);
        const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
        const changes = [];
        keys.forEach(name => {
            let kind;
            if (!Object.prototype.hasOwnProperty.call(before, name)) { kind = 'added'; }
            else if (!Object.prototype.hasOwnProperty.call(after, name)) { kind = 'removed'; }
            else if (!sameValue(before[name], after[name])) { kind = 'changed'; }
            if (kind) { changes.push({name, kind}); }
        });
        return changes;
    }

    /** Combine stored plots with legacy inline plot definitions for context comparisons. */
    function plotEntries(context, inlineLabel) {
        const plots = Object.assign({}, context && context.plots || {});
        const inline = context && context.output_vars && context.output_vars.plotdefs;
        if (Array.isArray(inline)) {
            inline.forEach((definition, index) => {
                const name = definition && definition.name !== undefined ? definition.name : String(index);
                plots[inlineLabel ? inlineLabel(name) : String(name)] = definition;
            });
        } else if (inline && typeof inline === 'object') {
            Object.entries(inline).forEach(([name, definition]) => {
                plots[inlineLabel ? inlineLabel(name) : String(name)] = definition;
            });
        }
        return plots;
    }

    function createDialog(title, opener, onDismiss) {
        const overlay = node('div', 'jps-context-overlay');
        const panel = node('section', 'jps-context-dialog jps-import-review-dialog');
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        const header = node('header', 'jps-context-header');
        header.appendChild(node('h2', '', title));
        const body = node('div', 'jps-context-body');
        panel.append(header, body);
        overlay.appendChild(panel);
        document.body.appendChild(overlay);
        const previousFocus = opener || document.activeElement;
        let dismissed = false;
        const dismiss = () => {
            if (dismissed) { return; }
            dismissed = true;
            document.removeEventListener('keydown', onKeydown);
            if (onDismiss) { onDismiss(); }
            overlay.remove();
            if (previousFocus && previousFocus.isConnected) { previousFocus.focus(); }
        };
        function onKeydown(event) {
            if (event.key === 'Escape' && document.body.lastElementChild === overlay) { dismiss(); }
        }
        document.addEventListener('keydown', onKeydown);
        overlay.addEventListener('click', event => {
            if (event.target === overlay) { dismiss(); }
        });
        return {body, dismiss};
    }

    let monacoPromise;
    function loadMonaco() {
        if (window.monaco && window.monaco.editor && window.monaco.editor.createDiffEditor) {
            return Promise.resolve(window.monaco);
        }
        if (!monacoPromise) {
            const base = M.cfg.wwwroot + '/question/type/numericaljps/javascript/monaco/vs';
            window.requirejs.config({paths: {vs: base}});
            if (!window.MonacoEnvironment) {
                window.MonacoEnvironment = {getWorkerUrl: () => base + '/base/worker/workerMain.js'};
            }
            monacoPromise = new Promise((resolve, reject) => {
                window.requirejs(['vs/editor/editor.main'], () => {
                    if (window.monaco && window.monaco.editor && window.monaco.editor.createDiffEditor) {
                        resolve(window.monaco);
                    } else { reject(new Error('Monaco diff editor unavailable')); }
                }, reject);
            }).catch(error => {
                monacoPromise = null;
                throw error;
            });
        }
        return monacoPromise;
    }

    function registerLanguage(monaco) {
        if (monaco.languages.getLanguages().some(language => language.id === 'jpscript')) { return; }
        monaco.languages.register({id: 'jpscript'});
        monaco.languages.setMonarchTokensProvider('jpscript', {tokenizer: {root: [
            [/\b(?:func|function|global|var|return|if|else|while|for|foreach|print|halt|unset)\b/, 'keyword'],
            [/\/\/.*$|#.*$/, 'comment'],
            [/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/, 'string'],
            [/\b\d+(?:\.\d+)?(?:[eE][+\-]?\d+)?\b/, 'number'],
            [/[{}()\[\]]/, '@brackets']
        ]}});
    }

    function setReviewTheme(monaco) {
        const light = window.localStorage.getItem('jpsTheme') === 'light';
        const name = light ? 'jpscript-review-light' : 'jpscript-review-dark';
        monaco.editor.defineTheme(name, {
            base: light ? 'vs' : 'vs-dark',
            inherit: true,
            rules: [{token: 'keyword', foreground: light ? '0d65b5' : '4FC1FF', fontStyle: 'bold'}],
            colors: {
                'editor.background': light ? '#ffffff' : '#1e1e1e',
                'diffEditor.insertedTextBackground': light ? '#a7dfb3' : '#347447aa',
                'diffEditor.removedTextBackground': light ? '#eeaaa7' : '#844040aa',
                'diffEditor.insertedLineBackground': light ? '#dff2e3' : '#28563899',
                'diffEditor.removedLineBackground': light ? '#f8dfdd' : '#58302f99',
                'editorGutter.modifiedBackground': light ? '#c79527' : '#d7ba7d'
            }
        });
        monaco.editor.setTheme(name);
    }

    function addChangeSummary(parent, section, translate) {
        const changes = compareEntries(section.previous, section.incoming);
        const container = node('section', 'jps-import-review-changes');
        container.appendChild(node('h3', '', section.title));
        if (!changes.length) {
            container.appendChild(node('p', 'jps-import-review-unchanged', translate('nochanges')));
        } else {
            const list = node('ul');
            changes.forEach(({name, kind}) => {
                const item = node('li', 'jps-import-review-' + kind);
                item.append(node('span', 'jps-import-review-change-kind', translate(kind)), node('span', '', name));
                list.appendChild(item);
            });
            container.appendChild(list);
        }
        parent.appendChild(container);
    }

    /** Show a context diff and resolve with the selected button value, or null when dismissed. */
    function review(options) {
        const translate = options.translate;
        let diffEditor;
        let originalModel;
        let modifiedModel;
        let resolveResult;
        let settled = false;
        const result = new Promise(resolve => { resolveResult = resolve; });
        const view = createDialog(options.title, options.opener, () => {
            if (diffEditor) { diffEditor.dispose(); }
            if (originalModel) { originalModel.dispose(); }
            if (modifiedModel) { modifiedModel.dispose(); }
            if (!settled) { settled = true; resolveResult(null); }
        });
        const content = node('div', 'jps-import-review-layout');
        const details = node('div', 'jps-import-review-details');
        if (options.message) { details.appendChild(node('p', 'jps-import-review-operation', options.message)); }
        if (options.warning) { details.appendChild(node('div', 'alert alert-warning', options.warning)); }
        (options.sections || []).forEach(section => addChangeSummary(details, section, translate));
        const code = node('section', 'jps-import-review-code');
        code.appendChild(node('h3', '', options.scriptTitle || translate('scriptdiff')));
        const tabs = node('div', 'jps-import-review-view-tabs');
        tabs.setAttribute('role', 'tablist');
        tabs.setAttribute('aria-label', options.scriptTitle || translate('scriptdiff'));
        const linearTab = node('button', 'jps-import-review-view-tab', translate('difflinear'));
        const columnsTab = node('button', 'jps-import-review-view-tab', translate('diffcolumns'));
        linearTab.type = 'button';
        columnsTab.type = 'button';
        linearTab.setAttribute('role', 'tab');
        columnsTab.setAttribute('role', 'tab');
        tabs.append(linearTab, columnsTab);
        const navigation = node('div', 'jps-import-review-diff-navigation');
        const previousChange = node('button', 'jps-import-review-diff-nav', '');
        const nextChange = node('button', 'jps-import-review-diff-nav', '');
        previousChange.type = 'button';
        nextChange.type = 'button';
        previousChange.title = translate('diffprevious');
        nextChange.title = translate('diffnext');
        previousChange.setAttribute('aria-label', translate('diffprevious'));
        nextChange.setAttribute('aria-label', translate('diffnext'));
        const previousIcon = node('i', 'fa fa-chevron-left');
        const nextIcon = node('i', 'fa fa-chevron-right');
        previousIcon.setAttribute('aria-hidden', 'true');
        nextIcon.setAttribute('aria-hidden', 'true');
        previousChange.appendChild(previousIcon);
        nextChange.appendChild(nextIcon);
        previousChange.disabled = true;
        nextChange.disabled = true;
        navigation.append(previousChange, nextChange);
        const viewBar = node('div', 'jps-import-review-view-bar');
        viewBar.append(tabs, navigation);
        code.appendChild(viewBar);
        const labels = node('div', 'jps-import-review-code-labels');
        labels.append(node('span', '', options.previousLabel || translate('currentscript')),
            node('span', '', options.incomingLabel || translate('importedscript')));
        code.appendChild(labels);
        const host = node('div', 'jps-import-review-monaco');
        host.textContent = translate('loading');
        code.appendChild(host);
        let renderSideBySide = true;
        let currentChangeIndex = -1;
        const changedLines = () => diffEditor && diffEditor.getLineChanges ? diffEditor.getLineChanges() || [] : [];
        const moveChange = direction => {
            const changes = changedLines();
            if (!changes.length) { return; }
            currentChangeIndex = currentChangeIndex < 0
                ? (direction > 0 ? 0 : changes.length - 1)
                : (currentChangeIndex + direction + changes.length) % changes.length;
            const change = changes[currentChangeIndex];
            const originalLine = Math.max(change.originalStartLineNumber || 0, change.originalEndLineNumber || 0, 1);
            const modifiedLine = Math.max(change.modifiedStartLineNumber || 0, change.modifiedEndLineNumber || 0, 1);
            diffEditor.getOriginalEditor().revealLineInCenter(originalLine);
            diffEditor.getModifiedEditor().revealLineInCenter(modifiedLine);
        };
        previousChange.onclick = () => moveChange(-1);
        nextChange.onclick = () => moveChange(1);
        const updateNavigation = () => {
            const hasChanges = changedLines().length > 0;
            previousChange.disabled = !hasChanges;
            nextChange.disabled = !hasChanges;
            currentChangeIndex = -1;
        };
        const updateView = () => {
            const sideBySide = renderSideBySide;
            linearTab.classList.toggle('active', !sideBySide);
            columnsTab.classList.toggle('active', sideBySide);
            linearTab.setAttribute('aria-selected', String(!sideBySide));
            columnsTab.setAttribute('aria-selected', String(sideBySide));
            code.classList.toggle('jps-import-review-linear', !sideBySide);
            if (diffEditor) {
                diffEditor.updateOptions({
                    renderSideBySide: sideBySide,
                    // Monaco otherwise switches back to inline mode when the
                    // diff editor is narrower than its automatic threshold.
                    useInlineViewWhenSpaceIsLimited: false
                });
                diffEditor.layout();
            }
        };
        linearTab.onclick = () => { renderSideBySide = false; updateView(); };
        columnsTab.onclick = () => { renderSideBySide = true; updateView(); };
        updateView();
        content.append(details, code);
        const controls = node('div', 'jps-import-review-controls');
        const actionButtons = [];
        (options.buttons || []).forEach(buttonSpec => {
            const button = node('button', buttonSpec.className || 'btn btn-outline-secondary', buttonSpec.label);
            button.type = 'button';
            button.disabled = buttonSpec.value !== 'cancel';
            button.onclick = () => {
                if (!settled) {
                    settled = true;
                    resolveResult(buttonSpec.value);
                }
                view.dismiss();
            };
            controls.appendChild(button);
            actionButtons.push(button);
        });
        const enableActions = () => actionButtons.forEach(button => { button.disabled = false; });
        view.body.append(content, controls);
        const cancelButton = controls.querySelector('button');
        if (cancelButton) { cancelButton.focus(); }
        const oldCode = options.previous && typeof options.previous.script === 'string' ? options.previous.script : '';
        const newCode = options.incoming && typeof options.incoming.script === 'string' ? options.incoming.script : '';
        loadMonaco().then(monaco => {
            if (!host.isConnected) { return; }
            registerLanguage(monaco);
            setReviewTheme(monaco);
            host.replaceChildren();
            originalModel = monaco.editor.createModel(oldCode, 'jpscript');
            modifiedModel = monaco.editor.createModel(newCode, 'jpscript');
            diffEditor = monaco.editor.createDiffEditor(host, {
                automaticLayout: true, readOnly: true, originalEditable: false,
                renderSideBySide, useInlineViewWhenSpaceIsLimited: false,
                minimap: {enabled: false}, scrollBeyondLastLine: false
            });
            if (diffEditor.onDidUpdateDiff) { diffEditor.onDidUpdateDiff(updateNavigation); }
            diffEditor.setModel({original: originalModel, modified: modifiedModel});
            updateNavigation();
            updateView();
            enableActions();
        }).catch(() => {
            if (!host.isConnected) { return; }
            host.replaceChildren();
            host.classList.add('jps-import-review-fallback');
            host.append(node('pre', 'jps-import-review-removed', oldCode),
                node('pre', 'jps-import-review-added', newCode));
            enableActions();
        });
        return result;
    }

    return {areEqual, compareEntries, plotEntries, review};
});
