// This file is part of Moodle - http://moodle.org/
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
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.
/**
 * JavaScript for the JPS variable inspector. Injects a collapsible div
 * with variable badges after each editor field.
 *
 * @module     qtype_numericaljps/contextselector
 * @copyright  2023-2024 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
define(['jquery', 'core/notification', 'core/ajax', 'qtype_numericaljps/contextcard'], function (
    $,
    notification,
    Ajax,
    ContextCard
) {
    'use strict';

    const el = (id) => document.getElementById(id);
    const t = (key, value) => M.util.get_string('contextui_' + key, 'qtype_numericaljps', value);
    const variableError = (error) => {
        if (typeof error?.message === 'string') {
            return error.message;
        }
        if (typeof error?.error === 'string') {
            return error.error;
        }
        return t('variableloaderror');
    };

    // Cache for variable data: { ctxid: { vars: [...], plotdefs: {...}, html: '...' } }
    const varsCache = {};

    // Pending requests: { ctxid: Promise }
    const pendingRequests = {};

    // Store select element id for inspector updates.
    let globalSelectId = null;
    let globalCourseId = null;

    // List of all inspectors for batch updates.
    const allInspectors = [];

    // Badges from different editors are rendered independently on the same page.
    let badgeCollapseId = 0;

    /**
     * Open editor in a new window.
     * @param {string} url
     * @param {Function} onResult
     */
    function openEditor(url, onResult) {
        const w = window.open(url, '_blank');
        if (!w) {
            notification.alert(t('error'), t('popupblocked'), t('close'));
            return;
        }
        w.applyContextResult = onResult;
    }

    /**
     * Get TinyMCE editor instance for a given textarea id.
     * Checks both TinyMCE 4/5 API and Moodle's editor_tinymce.
     * @param {string} textareaId - ID of the original textarea.
     * @returns {object|null} TinyMCE editor instance or null.
     */
    function getTinyMCEEditor(textareaId) {
        // Check TinyMCE 4/5/6 global API.
        if (typeof window.tinymce !== 'undefined' && window.tinymce.get) {
            const editor = window.tinymce.get(textareaId);
            if (editor) {
                return editor;
            }
        }

        // Check older tinyMCE global (capital MCE).
        if (typeof window.tinyMCE !== 'undefined' && window.tinyMCE.get) {
            const editor = window.tinyMCE.get(textareaId);
            if (editor) {
                return editor;
            }
        }

        // Check if there's an iframe with id = textareaId + '_ifr' (TinyMCE convention).
        const iframe = document.getElementById(textareaId + '_ifr');
        if (iframe) {
            // Try to get editor from tinymce by searching all editors.
            if (typeof window.tinymce !== 'undefined' && window.tinymce.editors) {
                for (const editorInstance of window.tinymce.editors) {
                    if (editorInstance.id === textareaId || editorInstance.targetElm?.id === textareaId) {
                        return editorInstance;
                    }
                }
            }
        }

        return null;
    }

    /**
     * Insert text at cursor position in an editor element.
     * Supports TinyMCE, textarea, input, and contenteditable.
     * @param {HTMLElement|string} editor - Editor element or its ID.
     * @param {string} text - Text to insert.
     * @returns {boolean} True if insertion was successful.
     */
    // Supports TinyMCE and plain text fields with their different selection APIs.
    // eslint-disable-next-line complexity
    function insertAtCursor(editor, text) {
        // If editor is a string (ID), get the element.
        if (typeof editor === 'string') {
            editor = document.getElementById(editor);
        }

        if (!editor) {
            return false;
        }

        const editorId = editor.id || '';

        // 1. Check TinyMCE first (it takes over textareas).
        const tinyEditor = getTinyMCEEditor(editorId);
        if (tinyEditor) {
            try {
                // Focus the editor first.
                tinyEditor.focus();
                // Insert content at cursor position.
                tinyEditor.insertContent(text);
                // Trigger change event for Moodle form handling.
                tinyEditor.fire('change');
                return true;
            } catch (e) {
                window.console.warn('TinyMCE insertContent failed:', e);
                // Fall through to try other methods.
            }
        }

        // 2. Check for TinyMCE iframe directly (fallback).
        const iframe = document.getElementById(editorId + '_ifr');
        if (iframe && iframe.contentDocument) {
            try {
                const iframeDoc = iframe.contentDocument;
                const iframeBody = iframeDoc.body;
                if (iframeBody && iframeBody.isContentEditable) {
                    iframeDoc.defaultView.focus();
                    iframeBody.focus();
                    const selection = iframeDoc.defaultView.getSelection();
                    if (selection && selection.rangeCount > 0) {
                        const range = selection.getRangeAt(0);
                        range.deleteContents();
                        range.insertNode(iframeDoc.createTextNode(text));
                        range.collapse(false);
                        // Trigger input event.
                        iframeBody.dispatchEvent(new Event('input', {bubbles: true}));
                        return true;
                    }
                }
            } catch (e) {
                window.console.warn('TinyMCE iframe insertion failed:', e);
            }
        }

        // 3. For input/textarea elements (when TinyMCE is not active).
        if (editor.tagName === 'INPUT' || editor.tagName === 'TEXTAREA') {
            const start = editor.selectionStart || 0;
            const end = editor.selectionEnd || 0;
            const value = editor.value;
            editor.value = value.substring(0, start) + text + value.substring(end);
            // Move cursor after inserted text.
            editor.selectionStart = editor.selectionEnd = start + text.length;
            editor.focus();
            // Trigger input event for any listeners.
            editor.dispatchEvent(new Event('input', {bubbles: true}));
            editor.dispatchEvent(new Event('change', {bubbles: true}));
            return true;
        }

        // 4. For contenteditable elements.
        if (editor.isContentEditable) {
            editor.focus();
            const selection = window.getSelection();
            if (selection && selection.rangeCount > 0) {
                const range = selection.getRangeAt(0);
                range.deleteContents();
                range.insertNode(document.createTextNode(text));
                range.collapse(false);
            } else {
                editor.textContent += text;
            }
            editor.dispatchEvent(new Event('input', {bubbles: true}));
            return true;
        }

        // 5. Fallback: append to value or textContent.
        if ('value' in editor) {
            editor.value += text;
            editor.dispatchEvent(new Event('change', {bubbles: true}));
            return true;
        } else {
            editor.textContent += text;
            return true;
        }
    }

    /**
     * Fetch variables for a context (with caching and request deduplication).
     * @param {string} ctxid
     * @param {number} courseid
     * @returns {Promise<{vars: Array, plotdefs: object}>}
     */
    function fetchVarsData(ctxid, courseid) {
        if (!hasContextId(ctxid)) {
            return Promise.reject(new Error(t('choosecontextforvars')));
        }
        // Return cached data if available.
        if (varsCache[ctxid]) {
            return Promise.resolve(varsCache[ctxid]);
        }

        // Return pending request if one exists.
        if (pendingRequests[ctxid]) {
            return pendingRequests[ctxid];
        }

        // Create new request.
        const promise = new Promise((resolve, reject) => {
            const callvars = Ajax.call([
                {
                    methodname: 'qtype_numericaljps_get_output_varnames',
                    args: {context: String(ctxid), courseid: courseid}
                }
            ]);

            callvars[0]
                .then((data) => {
                    const cacheEntry = {
                        vars: data.vars,
                        plotdefs: data.plotdefs
                    };

                    // Store in cache.
                    varsCache[ctxid] = cacheEntry;
                    delete pendingRequests[ctxid];

                    resolve(cacheEntry);
                    return cacheEntry;
                })
                .catch((err) => {
                    delete pendingRequests[ctxid];
                    reject(err);
                });
        });

        pendingRequests[ctxid] = promise;
        return promise;
    }

    /**
     * A missing context is represented by an empty field (or 0 in older forms).
     * @param {string|number} value Context ID from the form.
     * @returns {boolean} Whether the value is a persisted context ID.
     */
    function hasContextId(value) {
        return /^[1-9][0-9]*$/.test(String(value || ''));
    }

    /**
     * Escape untrusted text before inserting it into an HTML template.
     *
     * Object property names and plot identifiers are author-controlled and may
     * originate in attached JSON, so they must never be interpolated raw.
     *
     * @param {*} value Value to escape.
     * @returns {string} HTML-safe text.
     */
    function escapeHtml(value) {
        return String(value ?? '').replace(
            /[&<>'"]/g,
            (character) =>
                ({
                    '&': '&amp;',
                    '<': '&lt;',
                    '>': '&gt;',
                    "'": '&#39;',
                    '"': '&quot;'
                })[character]
        );
    }

    /**
     * Invalidate cache for a specific context (call after edit/delete).
     * @param {string} ctxid
     */
    function invalidateCache(ctxid) {
        if (ctxid) {
            delete varsCache[ctxid];
            delete pendingRequests[ctxid];
        }
    }

    /**
     * Clear all cached data.
     */
    function clearCache() {
        Object.keys(varsCache).forEach((k) => delete varsCache[k]);
        Object.keys(pendingRequests).forEach((k) => delete pendingRequests[k]);
    }

    /**
     * Generate the insert button HTML for a badge.
     * @param {string} varname - Variable name to insert.
     * @param {string} targetEditorId - ID of target editor element.
     * @returns {string} HTML string for insert button.
     */
    function generateInsertButton(varname, targetEditorId) {
        if (!targetEditorId) {
            return '';
        }
        const safeName = escapeHtml(varname);
        const safeTarget = escapeHtml(targetEditorId);
        const safeTitle = escapeHtml(t('insertvariable', '{' + varname + '}'));
        return `<button type="button"
            aria-controls="insert-[${safeName}]"
            class="badge-insert-btn"
            data-target-editor="${safeTarget}"
            data-varname="${safeName}"
            title="${safeTitle}">+</button>`;
    }

    /**
     * Generate badges HTML with insert button for inserting into editor.
     * @param {Array} vars - Object with {name, type} attributes.
     * @param {string} classnames - CSS class for badges.
     * @param {string|null} targetEditorId - ID of target editor element (null = no insertion).
     * @returns {string} HTML string.
     */
    function generateVariableBadges(vars, classnames, targetEditorId) {
        if (!Array.isArray(vars) || vars.length === 0) {
            return '';
        }
        // Build tree structure.
        const tree = {};
        vars.forEach((variable) => {
            const parts = variable.name.split('.');
            let current = tree;
            let nameid = '';
            parts.forEach((part) => {
                nameid += (nameid ? '.' : '') + part;
                if (!current[nameid]) {
                    // Store type at this level.
                    current[nameid] = {};
                }
                current = current[nameid];
            });
            // Store variable type at leaf.
            current.__type__ = variable.type;
        });

        /**
         * Recursive function to generate HTML from tree.
         * @param {object} node
         * @returns {string} html string
         */
        function generateCollapsibleTree(node) {
            let result = '';

            for (const key in node) {
                if (key === '__type__') {
                    continue;
                }
                const varType = node[key].__type__ || 'var';
                // Type decoration using fa icons.
                let typeIcon = '';
                switch (varType) {
                    case 'array':
                        typeIcon = '<i class="fa fa-table-cells" aria-hidden="true"></i> ';
                        break;
                    case 'complex':
                        typeIcon = '<i class="fa fa-square-root-variable" aria-hidden="true"></i> ';
                        break;
                    case 'real':
                    case 'double':
                    case 'integer':
                        typeIcon = '<i class="fa fa-hashtag" aria-hidden="true"></i> ';
                        break;
                    case 'string':
                        typeIcon = '<i class="fa fa-spell-check" aria-hidden="true"></i> ';
                        break;
                    case 'boolean':
                        typeIcon = '<i class="fa fa-toggle-on" aria-hidden="true"></i> ';
                        break;
                    case 'object':
                        typeIcon = '<i class="fa fa-cube" aria-hidden="true"></i> ';
                        break;
                    default:
                        typeIcon = '<i class="fa fa-question" aria-hidden="true"></i> ';
                }
                const insertBtn = generateInsertButton(key, targetEditorId);
                const safeKey = escapeHtml(key);
                const safeClassNames = escapeHtml(classnames);

                if (Object.keys(node[key]).length > 1) {
                    // Has children, create collapsible badge.
                    const collapseId = 'jps-variable-collapse-' + badgeCollapseId++;

                    result += `
                        <div class="badge badge-collapsible ${safeClassNames}"
                                style="margin-right: 12px; display: inline-flex; align-items: center;">
                            <button type="button" class="badge-collapse-toggle"
                                    aria-expanded="false" aria-controls="${collapseId}">
                                ${typeIcon} ${safeKey} <span class="badge-collapse-arrow" aria-hidden="true">&#x25BC;</span>
                            </button>
                            ${insertBtn}
                            <div class="collapse" id="${collapseId}" style="margin-top: 12px; width: 100%;">
                                ${generateCollapsibleTree(node[key])}
                            </div>
                        </div>
                    `;
                } else {
                    // Leaf node, create simple badge with insert button.
                    result += `<span class="badge ${safeClassNames}"
                        style="margin-right: 12px; display: inline-flex; align-items: center;">
                        ${typeIcon} ${safeKey}${insertBtn}</span>`;
                }
            }
            return result;
        }

        return generateCollapsibleTree(tree);
    }

    /**
     * Generate function badges HTML with insert button.
     * @param {object} plotdefs - Plot definitions.
     * @param {string|null} targetEditorId - ID of target editor element.
     * @returns {string} HTML string.
     */
    function generateFunctionBadges(plotdefs, targetEditorId) {
        if (!plotdefs || Object.keys(plotdefs).length === 0) {
            return '';
        }

        return Object.values(plotdefs)
            .map((v) => {
                const varname = `plot-${v}`;
                const insertBtn = generateInsertButton(varname, targetEditorId);
                const safeName = escapeHtml(varname);
                const graphIcon = `<i class="fa fa-chart-line" aria-hidden="true"></i>`;
                // Function badge with insert button and graph icon.
                return `<span class="badge badgejpsfunction"
                style="margin-right: 12px; display: inline-flex; align-items: center;">
                ${graphIcon} ${safeName}${insertBtn}</span>`;
            })
            .join(' ');
    }

    /**
     * Attach click handlers to insert buttons in a container.
     * @param {HTMLElement} container - Container with badges.
     */
    function attachBadgeClickHandlers(container) {
        const buttons = container.querySelectorAll('.badge-insert-btn[data-varname]');
        buttons.forEach((btn) => {
            // Remove existing handler to avoid duplicates.
            btn.removeEventListener('click', handleInsertButtonClick);
            btn.addEventListener('click', handleInsertButtonClick);
        });

        container.querySelectorAll('.badge-collapse-toggle').forEach((btn) => {
            btn.removeEventListener('click', handleBadgeCollapseClick);
            btn.addEventListener('click', handleBadgeCollapseClick);
        });
    }

    /**
     * Expand or collapse the children belonging to the clicked variable badge.
     * @param {Event} e - Click event.
     */
    function handleBadgeCollapseClick(e) {
        e.preventDefault();
        e.stopPropagation();

        const button = e.currentTarget;
        const children = button.closest('.badge-collapsible').querySelector('.collapse');
        const expanded = children.classList.toggle('show');
        button.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    }

    /**
     * Handle click on insert button to insert variable marker.
     * @param {Event} e - Click event.
     */
    function handleInsertButtonClick(e) {
        e.preventDefault();
        e.stopPropagation();

        const btn = e.currentTarget;
        const varname = btn.dataset.varname;
        const targetEditorId = btn.dataset.targetEditor;

        if (!varname || !targetEditorId) {
            return;
        }

        // Insert variable marker: {varname}
        const marker = `[${varname}]`;
        const success = insertAtCursor(targetEditorId, marker);

        // Visual feedback.
        if (success) {
            btn.classList.add('badge-insert-success');
            setTimeout(() => {
                btn.classList.remove('badge-insert-success');
            }, 300);
        } else {
            btn.classList.add('badge-insert-error');
            setTimeout(() => {
                btn.classList.remove('badge-insert-error');
            }, 300);
            window.console.warn('Failed to insert into editor:', targetEditorId);
        }
    }

    /**
     * Render the same variable and function badges for any editor field.
     * @param {HTMLElement} output Badge container.
     * @param {string} targetEditorId ID of the field receiving a selected variable.
     * @param {object} data Variables returned for the selected JPS context.
     */
    function renderInspectorOutput(output, targetEditorId, data) {
        const varnames = generateVariableBadges(data.vars, 'badgejpsvariable', targetEditorId);
        const functionnames = generateFunctionBadges(data.plotdefs, targetEditorId);
        output.innerHTML = '<div>' + varnames + '</div><div>' + functionnames + '</div>';
        attachBadgeClickHandlers(output);
    }

    /**
     * Load variables for an open Cloze answer inspector.
     * @param {HTMLElement} output Badge container.
     */
    function updateClozeAnswerInspector(output) {
        const selectEl = globalSelectId && document.getElementById(globalSelectId);
        const ctxid = selectEl && selectEl.value;
        if (!hasContextId(ctxid)) {
            output.innerHTML = '<em>' + t('choosecontextforvars') + '</em>';
            return;
        }

        output.textContent = t('loading');
        fetchVarsData(ctxid, globalCourseId)
            .then((data) => {
                // The modal can be rebuilt while the request is in progress.
                if (output.isConnected && selectEl.value === ctxid) {
                    renderInspectorOutput(output, output.dataset.targetEditor, data);
                }
                return data;
            })
            .catch((err) => {
                if (output.isConnected && selectEl.value === ctxid) {
                    output.textContent = variableError(err);
                }
                window.console.warn('Error fetching vars:', err);
            });
    }

    /**
     * Add a variable inspector to each answer in the Cloze editor modal.
     * Called again when the modal rebuilds its answer fields.
     * @param {HTMLFormElement} form Cloze editor form.
     */
    function addVarInspectorsToClozeAnswers(form) {
        form.querySelectorAll('input.tiny_cloze_answer').forEach((input) => {
            if (!input.id || input.dataset.jpsVariablesAttached) {
                return;
            }
            input.dataset.jpsVariablesAttached = 'true';

            const container = document.createElement('div');
            container.className = 'jps-cloze-vars';
            const toggle = document.createElement('button');
            toggle.type = 'button';
            toggle.className = 'btn btn-sm btn-link p-0 jps-cloze-vars-toggle';
            toggle.textContent = '</>' + t('variables');
            toggle.setAttribute('aria-expanded', 'false');

            const output = document.createElement('div');
            output.id = 'jps-vars-' + input.id;
            output.className = 'collapse jps-inspector-output jps-cloze-vars-output mt-1';
            output.dataset.targetEditor = input.id;
            toggle.setAttribute('aria-controls', output.id);

            toggle.addEventListener('click', (e) => {
                e.preventDefault();
                const expanded = output.classList.toggle('show');
                toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
                if (expanded) {
                    updateClozeAnswerInspector(output);
                }
            });

            container.append(toggle, output);
            input.insertAdjacentElement('afterend', container);
        });
    }

    /**
     * Update all registered inspectors with current context selection.
     */
    function updateAllInspectors() {
        if (!globalSelectId) {
            return;
        }

        const selectEl = document.getElementById(globalSelectId);
        if (!selectEl) {
            return;
        }

        const ctxid = selectEl.value;

        if (!hasContextId(ctxid)) {
            allInspectors.forEach((insp) => {
                insp.output.innerHTML = '<em>' + t('choosecontextforvars') + '</em>';
            });
            return;
        }

        // Show loading in all inspectors.
        allInspectors.forEach((insp) => {
            insp.output.innerHTML = t('loading');
        });

        // Single fetch for all inspectors.
        fetchVarsData(ctxid, globalCourseId)
            .then((data) => {
                allInspectors.forEach((insp) => {
                    renderInspectorOutput(insp.output, insp.targetEditorId, data);
                    insp.output.parentElement.classList.remove('flex-wrap');
                    insp.output.parentElement.classList.add('flex-nowrap');
                });
                return data;
            })
            .catch((err) => {
                allInspectors.forEach((insp) => {
                    insp.output.textContent = variableError(err);
                });
                window.console.warn('Error fetching vars:', err);
            });
    }

    /**
     * Create and insert a VarInspector after a textarea's form row.
     * @param {string} textareaId - ID of the textarea element.
     * @returns {object|null} Inspector object or null if already exists or textarea not found.
     */
    function addVarInspectorForTextarea(textareaId) {
        const textarea = document.getElementById(textareaId);
        if (!textarea) {
            window.console.warn('Textarea not found:', textareaId);
            return null;
        }

        // Check if inspector already exists for this textarea.
        const existingInspector = allInspectors.find((insp) => insp.targetEditorId === textareaId);
        if (existingInspector) {
            return existingInspector;
        }

        // Find the parent fitem row (Moodle form structure).
        let fitemRow = textarea.closest('.fitem');
        if (!fitemRow) {
            // Try alternative: parent with class containing 'row'.
            fitemRow = textarea.closest('.row');
        }
        if (!fitemRow) {
            // Fallback: use textarea's parent.
            fitemRow = textarea.parentElement;
        }

        // Create inspector container.
        const inspectorDiv = document.createElement('div');
        inspectorDiv.className = 'jps-varinspector-row mb-2 ps-md-3';
        inspectorDiv.setAttribute('data-jpsvarinspector', textareaId);
        inspectorDiv.setAttribute('data-jps-inspector-initialized', 'true');

        // Create inner structure matching Moodle form layout.
        const innerRow = document.createElement('div');
        innerRow.className = 'row';

        // Empty label column for alignment.
        const labelCol = document.createElement('div');
        labelCol.className = 'col-md-3';
        innerRow.appendChild(labelCol);

        // Content column.
        const contentCol = document.createElement('div');
        contentCol.className = 'col-md-9';

        // Create collapsible header.
        const headerDiv = document.createElement('div');
        headerDiv.className = 'd-flex align-items-center';
        const toggle = document.createElement('button');
        toggle.type = 'button';
        toggle.className = 'btn btn-sm btn-link p-0 me-2 jps-inspector-toggle';
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-controls', `jps-vars-${textareaId}`);
        toggle.title = t('showhidevariables');
        toggle.innerHTML = '<i class="fa fa-code"></i> ';
        toggle.appendChild(document.createTextNode(t('variables')));
        headerDiv.appendChild(toggle);
        // Add button to refresh variables.
        const refreshBtn = document.createElement('button');
        refreshBtn.type = 'button';
        refreshBtn.className = 'btn btn-sm btn-link p-0 me-2';
        refreshBtn.title = t('refreshvariables');
        refreshBtn.innerHTML = '<i class="fa fa-sync"></i>';
        refreshBtn.addEventListener('click', () => {
            clearCache();
            updateAllInspectors();
        });
        headerDiv.appendChild(refreshBtn);

        contentCol.appendChild(headerDiv);

        // Create output div (collapsible).
        const outputDiv = document.createElement('div');
        outputDiv.id = `jps-vars-${textareaId}`;
        outputDiv.className = 'collapse jps-inspector-output mt-1';
        outputDiv.style.fontSize = '0.85em';
        outputDiv.innerHTML = '<em>' + t('variables') + '...</em>';
        contentCol.appendChild(outputDiv);

        innerRow.appendChild(contentCol);
        inspectorDiv.appendChild(innerRow);

        // Insert after the fitem row.
        fitemRow.insertAdjacentElement('afterend', inspectorDiv);

        // Setup toggle button (Bootstrap 4 fallback).
        const toggleBtn = headerDiv.querySelector('.jps-inspector-toggle');
        if (toggleBtn) {
            toggleBtn.addEventListener('click', (e) => {
                e.preventDefault();
                const target = document.getElementById(`jps-vars-${textareaId}`);
                if (target) {
                    target.classList.toggle('show');
                    const isExpanded = target.classList.contains('show');
                    toggleBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
                }
            });
        }

        // Create inspector instance.
        const inspector = {
            container: inspectorDiv,
            output: outputDiv,
            targetEditorId: textareaId
        };

        // Register inspector.
        allInspectors.push(inspector);

        // Update with current data if available.
        if (globalSelectId) {
            const selectEl = document.getElementById(globalSelectId);
            if (selectEl && hasContextId(selectEl.value)) {
                // Fetch and update just this inspector.
                fetchVarsData(selectEl.value, globalCourseId)
                    .then((data) => {
                        renderInspectorOutput(outputDiv, textareaId, data);
                        return data;
                    })
                    .catch((err) => {
                        outputDiv.textContent = variableError(err);
                    });
            }
        }

        return inspector;
    }

    /**
     * Find all textareas in editor fields and add VarInspectors after them.
     * Looks for textareas inside elements with data-fieldtype="editor".
     */
    function addVarInspectorsToAllEditors() {
        // Find all editor fields in the form.
        const editorFields = document.querySelectorAll('[data-fieldtype="editor"]');

        editorFields.forEach((field) => {
            const textarea = field.querySelector('textarea');
            if (textarea && textarea.id) {
                addVarInspectorForTextarea(textarea.id);
            }
        });
    }

    /**
     * Init inspector of variables.
     * Create a div to show the variables of the selected context.
     * All inspectors share cached data for the same ctxid.
     * @param {string} selectid id of dom element of the contextid selector.
     * @param {number} courseid id of the course where contexts are managed.
     */
    function initVarInspector(selectid, courseid) {
        const ATTR_INSPECTOR = 'data-jpsvarinspector';
        const selectEl = document.getElementById(selectid);
        const outputDivs = document.querySelectorAll(`[${ATTR_INSPECTOR}]`);

        // Store global references for dynamic inspector creation.
        globalSelectId = selectid;
        globalCourseId = courseid;

        if (!selectEl) {
            return;
        }

        // Initialize existing inspectors from HTML.
        outputDivs.forEach((containerDiv) => {
            // Evita doble inicialización del mismo contenedor.
            if (containerDiv.dataset.jpsInspectorInitialized) {
                return;
            }
            containerDiv.dataset.jpsInspectorInitialized = 'true';

            // Get target editor id from attribute (optional).
            const targetEditorId = containerDiv.getAttribute(ATTR_INSPECTOR) || null;

            // Add output area.
            const outputDiv = document.createElement('div');
            outputDiv.innerText = t('variables') + ' ...';
            outputDiv.style.marginBottom = '8px';
            containerDiv.appendChild(outputDiv);

            // Store inspector instance.
            allInspectors.push({
                container: containerDiv,
                output: outputDiv,
                targetEditorId: targetEditorId
            });
        });

        // Actualizar automáticamente cuando cambie el selector.
        selectEl.addEventListener('change', () => {
            updateAllInspectors();
            document.querySelectorAll('.jps-cloze-vars-output.show').forEach(updateClozeAnswerInspector);
        });

        // Carga inicial si hay un contexto seleccionado.
        if (hasContextId(selectEl.value)) {
            updateAllInspectors();
        }
    }

    /**
     * Bind to buttons and selector to open the JPS editor and handle context selection.
     * @param {string} selectid id of the hidden context ID field.
     * @param {string} managebtnid id of dom element of the collection manager button.
     * @param {number} courseid id of the course where contexts are managed
     * @param {number} cmid id of the course module containing the question bank.
     */
    function init(selectid, managebtnid, courseid, cmid) {
        const selectEl = el(selectid);
        const manageBtn = el(managebtnid);
        const card = el('jps-selected-context-card');
        const editorUrl = manageBtn ? manageBtn.getAttribute('data-editor-url') : null;
        let selectedMeta = card && card.dataset.contextMeta ? JSON.parse(card.dataset.contextMeta) : {};
        if (!selectEl) {
            throw new Error(t('missingfield'));
        }
        const originalContextId = String(selectEl.value || '');
        let savedContextNotice = false;
        window.addEventListener('focus', () => {
            if (!savedContextNotice) {
                return;
            }
            savedContextNotice = false;
            if (String(selectEl.value) === originalContextId) {
                notification.alert(t('idesavedtitle'), t('idesavedmessage'), t('close'));
            }
        });

        /**
         * Remember a saved edit until the user returns to the question form.
         * @param {object} ctx Saved context.
         */
        function noticeIDESave(ctx) {
            const id = String((ctx && (ctx.ctx_id || ctx.id)) || '');
            if (hasContextId(originalContextId) && id === originalContextId && String(selectEl.value) === id) {
                savedContextNotice = true;
            }
        }

        renderCard(selectedMeta && selectedMeta.id ? selectedMeta : null);

        // Enable var inspectors.
        initVarInspector(selectid, courseid);
        /**
         * Render the selected context without exposing a second selector.
         * @param {object|null} ctx Context metadata.
         */
        function renderCard(ctx) {
            if (!card) {
                return;
            }
            if (!ctx) {
                selectedMeta = {};
                delete card.dataset.contextMeta;
                ContextCard.render(card, null);
                return;
            }
            const id = ctx.id || ctx.ctx_id;
            if (String(id) !== String(selectedMeta.id)) {
                selectedMeta = {};
            }
            selectedMeta = ContextCard.mergeMetadata(selectedMeta, Object.assign({}, ctx, {id}));
            card.dataset.contextMeta = JSON.stringify(selectedMeta);
            ContextCard.render(card, selectedMeta, {
                selected: true,
                // Clicks are handled by the delegated listener below. Supplying
                // this callback makes detail metrics accessible buttons.
                onDetail: () => null,
                onEditDetails: (anchor) =>
                    require(['qtype_numericaljps/contextmanager'], (Manager) => {
                        Manager.editContextDetails(courseid, selectedMeta, anchor, applyResult);
                    })
            });
        }
        /**
         * Store the selected context and refresh the card and variable inspectors.
         * @param {object} ctx
         */
        function applyResult(ctx) {
            if (!ctx || typeof ctx !== 'object' || !ctx.ctx_id) {
                return;
            }
            if (!selectEl) {
                return;
            }

            const id = String(ctx.ctx_id);
            invalidateCache(id);
            selectEl.value = id;
            renderCard(ctx);
            selectEl.dispatchEvent(new Event('change'));
        }

        /**
         * Open the collection of contexts.
         */
        function openManager() {
            require(['qtype_numericaljps/contextmanager'], (Manager) =>
                Manager.open({
                    courseid,
                    cmid,
                    selected: hasContextId(selectEl.value) ? selectEl.value : null,
                    editorUrl,
                    onSelect: (ctx) => applyResult(ctx),
                    onSaved: (ctx) => {
                        if (selectEl.value === String(ctx.ctx_id)) {
                            applyResult(ctx);
                        }
                    },
                    onIDESave: noticeIDESave,
                    onDeleted: (id) => {
                        invalidateCache(id);
                        if (selectEl.value === String(id)) {
                            selectEl.value = '';
                            renderCard(null);
                            selectEl.dispatchEvent(new Event('change'));
                        }
                    }
                }));
        }
        if (manageBtn) {
            manageBtn.addEventListener('click', (event) => {
                event.preventDefault();
                openManager();
            });
        }
        if (card) {
            card.addEventListener('click', (event) => {
                const edit = event.target.closest('[data-jps-action="edit"]');
                if (edit && hasContextId(selectEl.value) && editorUrl) {
                    event.preventDefault();
                    const url = new URL(editorUrl, window.location.origin);
                    url.searchParams.set('jpscontextid', selectEl.value);
                    openEditor(url.toString(), (ctx) => {
                        applyResult(ctx);
                        noticeIDESave(ctx);
                    });
                    return;
                }
                const detail = event.target.closest('[data-jps-detail]');
                const upload = event.target.closest('[data-jps-action="import"]');
                if (upload && hasContextId(selectEl.value)) {
                    event.preventDefault();
                    require(['qtype_numericaljps/contextmanager'], (Manager) =>
                        Manager.importContext({
                            courseid,
                            context: selectedMeta,
                            opener: upload,
                            onSaved: applyResult
                        }));
                    return;
                }
                const download = event.target.closest('[data-jps-action="export"]');
                if (download && hasContextId(selectEl.value)) {
                    event.preventDefault();
                    require(['qtype_numericaljps/contextmanager'], (Manager) =>
                        Manager.exportContext({
                            courseid,
                            context: selectedMeta,
                            opener: download
                        }));
                    return;
                }
                if (detail && hasContextId(selectEl.value)) {
                    event.preventDefault();
                    require(['qtype_numericaljps/contextmanager'], (Manager) =>
                        Manager.openDetail({
                            courseid,
                            cmid,
                            type: detail.dataset.jpsDetail,
                            context: {id: Number(selectEl.value), name: selectedMeta.name},
                            opener: detail
                        }));
                }
            });
        }
    }

    return {
        init: init,
        initVarInspector: initVarInspector,
        invalidateCache: invalidateCache,
        clearCache: clearCache,
        fetchVarsData: fetchVarsData,
        renderInspectorOutput: renderInspectorOutput,
        insertAtCursor: insertAtCursor,
        addVarInspectorForTextarea: addVarInspectorForTextarea,
        addVarInspectorsToAllEditors: addVarInspectorsToAllEditors,
        addVarInspectorsToClozeAnswers: addVarInspectorsToClozeAnswers,
        updateAllInspectors: updateAllInspectors
    };
});
