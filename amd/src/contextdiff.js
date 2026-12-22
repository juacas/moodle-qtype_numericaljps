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
 * @module     qtype_numericaljps/contextdiff
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/** Shared JPScript context comparison and review dialog. */
/* eslint-disable jsdoc/require-jsdoc, jsdoc/require-param */
define(['qtype_numericaljps/jps/attachmentCollection', 'qtype_numericaljps/jps/monacoLoader'], function (
    Attachments,
    MonacoLoader
) {
    'use strict';

    const node = (tag, className, text) => {
        const element = document.createElement(tag);
        if (className) {
            element.className = className;
        }
        if (text !== undefined) {
            element.textContent = text;
        }
        return element;
    };

    function stableValue(value) {
        if (Array.isArray(value)) {
            return value.map(stableValue);
        }
        if (value && typeof value === 'object') {
            return Object.fromEntries(
                Object.keys(value)
                    .sort()
                    .map((key) => [key, stableValue(value[key])])
            );
        }
        return value;
    }

    function sameValue(left, right) {
        return JSON.stringify(stableValue(left)) === JSON.stringify(stableValue(right));
    }

    /** Compare the persisted fields that determine whether a context needs saving. */
    function areEqual(left, right) {
        if (!left || !right) {
            return false;
        }
        const keys = ['script', 'name', 'description'];
        const maps = ['input_vars', 'plots'];
        return (
            keys.every((key) => sameValue(left[key], right[key])) &&
            maps.every((key) => sameValue(entries(left[key]), entries(right[key]))) &&
            sameValue(Attachments.normalize(left.files), Attachments.normalize(right.files))
        );
    }

    function entries(value) {
        if (Array.isArray(value)) {
            return Object.fromEntries(
                value.map((item, index) => [item && item.name !== undefined ? String(item.name) : String(index), item])
            );
        }
        return value && typeof value === 'object' ? value : {};
    }

    /** Compare entries, including explicit identities for renamed items. */
    function compareEntries(previous, incoming, renames = []) {
        const before = entries(previous);
        const after = entries(incoming);
        const consumedBefore = new Set();
        const consumedAfter = new Set();
        const changes = [];
        renames.forEach(({previousName, name}) => {
            if (
                previousName === name ||
                consumedBefore.has(previousName) ||
                consumedAfter.has(name) ||
                !Object.prototype.hasOwnProperty.call(before, previousName) ||
                !Object.prototype.hasOwnProperty.call(after, name)
            ) {
                return;
            }
            consumedBefore.add(previousName);
            consumedAfter.add(name);
            changes.push({
                name,
                previousName,
                kind: 'renamed',
                modified: !sameValue(before[previousName], after[name])
            });
        });
        const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
        keys.forEach((name) => {
            const hadBefore = !consumedBefore.has(name) && Object.prototype.hasOwnProperty.call(before, name);
            const hasAfter = !consumedAfter.has(name) && Object.prototype.hasOwnProperty.call(after, name);
            let kind;
            if (!hadBefore && hasAfter) {
                kind = 'added';
            } else if (hadBefore && !hasAfter) {
                kind = 'removed';
            } else if (hadBefore && hasAfter && !sameValue(before[name], after[name])) {
                kind = 'changed';
            }
            if (kind) {
                changes.push({name, kind});
            }
        });
        return changes;
    }

    /** Combine stored plots with legacy inline plot definitions for context comparisons. */
    function plotEntries(context, inlineLabel) {
        const plots = Object.assign({}, (context && context.plots) || {});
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
            if (dismissed) {
                return;
            }
            dismissed = true;
            document.removeEventListener('keydown', onKeydown);
            if (onDismiss) {
                onDismiss();
            }
            overlay.remove();
            if (previousFocus && previousFocus.isConnected) {
                previousFocus.focus();
            }
        };
        function onKeydown(event) {
            if (event.key === 'Escape' && document.body.lastElementChild === overlay) {
                dismiss();
            }
        }
        document.addEventListener('keydown', onKeydown);
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) {
                dismiss();
            }
        });
        return {body, dismiss};
    }

    function loadMonaco() {
        return MonacoLoader.load().then((monaco) => {
            if (!monaco.editor.createDiffEditor) {
                throw new Error('Monaco diff editor unavailable');
            }
            return monaco;
        });
    }

    function registerLanguage(monaco) {
        if (monaco.languages.getLanguages().some((language) => language.id === 'jpscript')) {
            return;
        }
        monaco.languages.register({id: 'jpscript'});
        monaco.languages.setMonarchTokensProvider('jpscript', {
            tokenizer: {
                root: [
                    [/\b(?:func|function|global|var|return|if|else|while|for|foreach|print|halt|unset)\b/, 'keyword'],
                    [/\/\/.*$|#.*$/, 'comment'],
                    [/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/, 'string'],
                    [/\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/, 'number'],
                    [/[{}()[\]]/, '@brackets']
                ]
            }
        });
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
        const changes = compareEntries(section.previous, section.incoming, section.renames);
        const container = node('section', 'jps-import-review-changes');
        const changeButtons = new Map();
        const heading = node('button', 'jps-import-review-section-select', section.title);
        heading.type = 'button';
        heading.setAttribute('aria-label', section.title);
        heading.onclick = () => section.onSelect();
        container.appendChild(heading);
        if (!changes.length) {
            container.appendChild(node('p', 'jps-import-review-unchanged', translate('nochanges')));
        } else {
            const list = node('ul');
            changes.forEach((change) => {
                const {name, previousName, kind, modified} = change;
                const item = node('li', 'jps-import-review-' + kind);
                const select = node('button', 'jps-import-review-change-select');
                select.type = 'button';
                const label = previousName === undefined ? name : previousName + ' → ' + name;
                const changeLabel = translate(kind) + (modified ? ' · ' + translate('changed') : '');
                select.append(node('span', 'jps-import-review-change-kind', changeLabel), node('span', '', label));
                select.onclick = () => section.onSelect(change);
                changeButtons.set(change, select);
                item.appendChild(select);
                list.appendChild(item);
            });
            container.appendChild(list);
        }
        parent.appendChild(container);
        return {heading, changeButtons};
    }

    /** Show a context diff and resolve with the selected button value, or null when dismissed. */
    function review(options) {
        const translate = options.translate;
        let diffEditor;
        let monacoInstance;
        let originalModel;
        let modifiedModel;
        let fallbackPanels;
        let selectedDiff;
        let resolveResult;
        let settled = false;
        const result = new Promise((resolve) => {
            resolveResult = resolve;
        });
        const view = createDialog(options.title, options.opener, () => {
            if (diffEditor) {
                diffEditor.dispose();
            }
            if (originalModel) {
                originalModel.dispose();
            }
            if (modifiedModel) {
                modifiedModel.dispose();
            }
            if (!settled) {
                settled = true;
                resolveResult(null);
            }
        });
        const content = node('div', 'jps-import-review-layout');
        const details = node('div', 'jps-import-review-details');
        if (options.message) {
            details.appendChild(node('p', 'jps-import-review-operation', options.message));
        }
        if (options.warning) {
            details.appendChild(node('div', 'alert alert-warning', options.warning));
        }
        const code = node('section', 'jps-import-review-code');
        const codeTitle = node('h3', '', options.scriptTitle || translate('scriptdiff'));
        code.appendChild(codeTitle);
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
        const previousLabel = node('span', '', options.previousLabel || translate('currentscript'));
        const incomingLabel = node('span', '', options.incomingLabel || translate('importedscript'));
        labels.append(previousLabel, incomingLabel);
        code.appendChild(labels);
        const host = node('div', 'jps-import-review-monaco');
        host.textContent = translate('loading');
        code.appendChild(host);
        let renderSideBySide = true;
        let currentChangeIndex = -1;
        const changedLines = () => (diffEditor && diffEditor.getLineChanges ? diffEditor.getLineChanges() || [] : []);
        const moveChange = (direction) => {
            const changes = changedLines();
            if (!changes.length) {
                return;
            }
            if (currentChangeIndex < 0) {
                currentChangeIndex = direction > 0 ? 0 : changes.length - 1;
            } else {
                currentChangeIndex = (currentChangeIndex + direction + changes.length) % changes.length;
            }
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
        linearTab.onclick = () => {
            renderSideBySide = false;
            updateView();
        };
        columnsTab.onclick = () => {
            renderSideBySide = true;
            updateView();
        };
        updateView();

        /** Return source text for one selected comparison item. */
        const serialize = (value, format) => {
            if (format === 'jpscript') {
                return value === null || value === undefined ? '' : String(value);
            }
            if (format === 'attachment') {
                return value && typeof value.content === 'string' ? value.content : '';
            }
            if (typeof value === 'string' && format === 'text') {
                return value;
            }
            return JSON.stringify(value === undefined ? null : value, null, 2);
        };
        const languageFor = (format) => ({json: 'json', jpscript: 'jpscript'})[format] || 'plaintext';
        const renderSelectedDiff = () => {
            if (!selectedDiff) {
                return;
            }
            codeTitle.textContent = selectedDiff.title;
            previousLabel.textContent =
                selectedDiff.previousLabel || options.previousLabel || translate('currentscript');
            incomingLabel.textContent =
                selectedDiff.incomingLabel || options.incomingLabel || translate('importedscript');
            if (originalModel && modifiedModel) {
                originalModel.setValue(selectedDiff.previous);
                modifiedModel.setValue(selectedDiff.incoming);
                const language = languageFor(selectedDiff.format);
                monacoInstance.editor.setModelLanguage(originalModel, language);
                monacoInstance.editor.setModelLanguage(modifiedModel, language);
                diffEditor.layout();
                updateNavigation();
            } else if (fallbackPanels) {
                fallbackPanels.previous.textContent = selectedDiff.previous;
                fallbackPanels.incoming.textContent = selectedDiff.incoming;
            }
        };
        // Selection handles additions, removals, renames and the supported serialisation formats.
        // eslint-disable-next-line complexity
        const selectSection = (section, change) => {
            let previous = section.previous;
            let incoming = section.incoming;
            let title = section.title;
            let name;
            let format = section.format || 'json';
            if (change !== undefined) {
                name = change.name;
                const previousName = change.previousName === undefined ? name : change.previousName;
                previous = change.kind === 'added' ? undefined : entries(previous)[previousName];
                incoming = change.kind === 'removed' ? undefined : entries(incoming)[name];
                const label = change.previousName === undefined ? name : previousName + ' → ' + name;
                title += ' · ' + label;
                if (change.kind === 'renamed' && format !== 'csv') {
                    previous = {[previousName]: previous};
                    incoming = {[name]: incoming};
                }
            } else if (section.diffPrevious !== undefined || section.diffIncoming !== undefined) {
                previous = section.diffPrevious;
                incoming = section.diffIncoming;
            }
            if (format === 'csv') {
                if (change === undefined) {
                    const keys = new Set([...Object.keys(previous), ...Object.keys(incoming)]);
                    if (keys.size === 1) {
                        const key = keys.values().next().value;
                        previous = previous[key];
                        incoming = incoming[key];
                    } else {
                        // A collection has no single file's contents: show its actual records as JSON.
                        format = 'json';
                    }
                }
                if (format === 'csv') {
                    const oldFormat = previous && previous.format;
                    const newFormat = incoming && incoming.format;
                    if (oldFormat && newFormat && oldFormat !== newFormat) {
                        format = 'json';
                    } else {
                        format = 'attachment';
                    }
                }
            }
            const language =
                format === 'attachment' && ((incoming && incoming.format) || (previous && previous.format)) === 'json'
                    ? 'json'
                    : format;
            selectedDiff = {
                previous: serialize(previous, format),
                incoming: serialize(incoming, format),
                format: language,
                title
            };
            details
                .querySelectorAll('.jps-import-review-section-select, .jps-import-review-change-select')
                .forEach((button) => button.classList.remove('active'));
            if (change === undefined) {
                section.heading.classList.add('active');
            } else {
                section.changeButtons.get(change).classList.add('active');
            }
            renderSelectedDiff();
        };
        (options.sections || []).forEach((section) => {
            if (section.format === 'csv') {
                section.previous = Attachments.normalize(section.previous);
                section.incoming = Attachments.normalize(section.incoming);
            }
            section.changeButtons = new Map();
            const originalOnSelect = section.onSelect;
            section.onSelect = (change) => {
                if (originalOnSelect) {
                    originalOnSelect(change && change.name);
                }
                selectSection(section, change);
            };
            const controls = addChangeSummary(details, section, translate);
            section.heading = controls.heading;
            section.changeButtons = controls.changeButtons;
        });
        const oldCode = options.previous && typeof options.previous.script === 'string' ? options.previous.script : '';
        const newCode = options.incoming && typeof options.incoming.script === 'string' ? options.incoming.script : '';
        selectedDiff = {
            previous: oldCode,
            incoming: newCode,
            format: 'jpscript',
            title: options.scriptTitle || translate('scriptdiff')
        };
        content.append(details, code);
        const controls = node('div', 'jps-import-review-controls');
        const actionButtons = [];
        (options.buttons || []).forEach((buttonSpec) => {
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
        const enableActions = () =>
            actionButtons.forEach((button) => {
                button.disabled = false;
            });
        view.body.append(content, controls);
        const cancelButton = controls.querySelector('button');
        if (cancelButton) {
            cancelButton.focus();
        }
        loadMonaco()
            .then((monaco) => {
                if (!host.isConnected) {
                    return null;
                }
                registerLanguage(monaco);
                setReviewTheme(monaco);
                monacoInstance = monaco;
                host.replaceChildren();
                originalModel = monaco.editor.createModel(selectedDiff.previous, languageFor(selectedDiff.format));
                modifiedModel = monaco.editor.createModel(selectedDiff.incoming, languageFor(selectedDiff.format));
                diffEditor = monaco.editor.createDiffEditor(host, {
                    automaticLayout: true,
                    readOnly: true,
                    originalEditable: false,
                    renderSideBySide,
                    useInlineViewWhenSpaceIsLimited: false,
                    minimap: {enabled: false},
                    scrollBeyondLastLine: false
                });
                if (diffEditor.onDidUpdateDiff) {
                    diffEditor.onDidUpdateDiff(updateNavigation);
                }
                diffEditor.setModel({original: originalModel, modified: modifiedModel});
                updateNavigation();
                updateView();
                renderSelectedDiff();
                enableActions();
                return monaco;
            })
            .catch(() => {
                if (!host.isConnected) {
                    return;
                }
                host.replaceChildren();
                host.classList.add('jps-import-review-fallback');
                const previous = node('pre', 'jps-import-review-removed', selectedDiff.previous);
                const incoming = node('pre', 'jps-import-review-added', selectedDiff.incoming);
                fallbackPanels = {previous, incoming};
                host.append(previous, incoming);
                enableActions();
            });
        return result;
    }

    return {areEqual, compareEntries, plotEntries, review};
});
