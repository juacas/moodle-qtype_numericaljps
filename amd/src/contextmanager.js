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
 * @module     qtype_numericaljps/contextmanager
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/** Collection browser for the current user's JPScript contexts. */
// The context service uses snake_case JSON field names.
/* eslint-disable jsdoc/require-jsdoc, jsdoc/require-param, camelcase */
define([
    'core/ajax',
    'core/notification',
    'qtype_numericaljps/contextselector',
    'qtype_numericaljps/contextcard',
    'qtype_numericaljps/contextdiff'
], function (Ajax, Notification, ContextSelector, ContextCard, ContextDiff) {
    'use strict';

    const t = (key, value) => M.util.get_string('contextui_' + key, 'qtype_numericaljps', value);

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
    const date = (value) => (value ? new Date(value * 1000).toLocaleString() : '—');
    const message = (error) => {
        if (typeof error === 'string') {
            return error;
        }
        if (typeof error.message === 'string') {
            return error.message;
        }
        if (error.message && typeof error.message.message === 'string') {
            return error.message.message;
        }
        if (typeof error.error === 'string') {
            return error.error;
        }
        return t('loaderror');
    };
    const report = (error) => Notification.alert(t('error'), message(error), t('close'));

    /** A dialog that restores focus to its opener on close. */
    function dialog(title, opener, onDismiss) {
        const overlay = node('div', 'jps-context-overlay');
        const panel = node('section', 'jps-context-dialog');
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        const header = node('header', 'jps-context-header');
        header.appendChild(node('h2', '', title));
        const close = node('button', 'btn btn-outline-secondary', t('close'));
        close.type = 'button';
        header.appendChild(close);
        const body = node('div', 'jps-context-body');
        panel.append(header, body);
        overlay.appendChild(panel);
        document.body.appendChild(overlay);
        const previous = opener || document.activeElement;
        const dismiss = () => {
            document.removeEventListener('keydown', onKeydown);
            if (onDismiss) {
                onDismiss();
            }
            overlay.remove();
            if (previous && previous.isConnected) {
                previous.focus();
            }
        };
        function onKeydown(event) {
            if (event.key === 'Escape' && document.body.lastElementChild === overlay) {
                dismiss();
            }
        }
        document.addEventListener('keydown', onKeydown);
        close.onclick = dismiss;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) {
                dismiss();
            }
        });
        close.focus();
        return {body, dismiss};
    }

    /** Open the shared name and description editor for a context. */
    function editContextDetails(courseid, ctx, anchor, onSaved) {
        const editor = dialog(t('editdetailsfor', ctx.name), anchor);
        const warning = ContextCard.usageWarning(ctx);
        if (warning) {
            editor.body.appendChild(node('div', 'alert alert-warning', warning));
        }
        const nameLabel = node('label', 'form-label', t('name'));
        const nameInput = node('input', 'form-control');
        nameInput.type = 'text';
        nameInput.maxLength = 255;
        nameInput.value = ctx.name || '';
        nameInput.id = 'jps-context-name-input';
        nameLabel.htmlFor = nameInput.id;
        const descriptionLabel = node('label', 'form-label mt-3', t('description'));
        const descriptionInput = node('textarea', 'form-control');
        descriptionInput.rows = 5;
        descriptionInput.value = ctx.description || '';
        descriptionInput.id = 'jps-context-description-input';
        descriptionLabel.htmlFor = descriptionInput.id;
        const save = node('button', 'btn btn-primary mt-3', t('save'));
        save.type = 'button';
        editor.body.append(nameLabel, nameInput, descriptionLabel, descriptionInput, save);
        save.onclick = async () => {
            if (!nameInput.value.trim()) {
                nameInput.setCustomValidity(t('namerequired'));
                nameInput.reportValidity();
                return;
            }
            save.disabled = true;
            try {
                const response = await Ajax.call([
                    {
                        methodname: 'qtype_numericaljps_update_jpscontext_description',
                        args: {
                            id: Number(ctx.id),
                            courseid,
                            name: nameInput.value.trim(),
                            description: descriptionInput.value
                        }
                    }
                ])[0];
                const saved = JSON.parse(response);
                editor.dismiss();
                if (onSaved) {
                    await onSaved(saved);
                }
            } catch (error) {
                save.disabled = false;
                report(error);
            }
        };
        nameInput.addEventListener('input', () => nameInput.setCustomValidity(''));
        nameInput.focus();
    }

    function createDetailViews(courseid, cmid) {
        /** Call the registered Moodle AJAX services. */
        async function request(action, args = {}) {
            const methods = {
                collection: 'get_jpscontext_collection',
                usages: 'get_jpscontext_usages',
                definitions: 'get_jpscontext_definitions',
                plots: 'get_jpscontext_plots',
                'export': 'load_jpscontext',
                'import': 'save_jpscontext',
                description: 'update_jpscontext_description',
                'delete': 'delete_jpscontext'
            };
            const result = await Ajax.call([
                {
                    methodname: 'qtype_numericaljps_' + methods[action],
                    args: Object.assign({courseid: courseid}, args)
                }
            ])[0];
            return action === 'delete' ? result : JSON.parse(result);
        }
        const detail = (action, id) => request(action, {id: Number(id)});
        function questionLink(row, label) {
            const link = node('a', '', label || row.questionname + ' (#' + row.questionid + ')');
            const path = cmid
                ? '/question/bank/editquestion/question.php?id=' +
                  encodeURIComponent(row.questionid) +
                  '&cmid=' +
                  encodeURIComponent(cmid)
                : '/question/bank/previewquestion/preview.php?id=' +
                  encodeURIComponent(row.questionid) +
                  '&restartversion=0';
            link.href = M.cfg.wwwroot + path;
            link.target = '_blank';
            link.rel = 'noopener';
            return link;
        }
        async function definitions(ctx, anchor) {
            const view = dialog(t('definitionsfor', ctx.name), anchor);
            view.body.textContent = t('loading');
            try {
                const rows = await detail('definitions', ctx.id);
                view.body.replaceChildren();
                if (!rows.length) {
                    view.body.textContent = t('nodefinitions');
                    return;
                }
                const table = node('table', 'table table-striped jps-context-definitions-table');
                const thead = node('thead');
                const head = node('tr');
                [t('question'), t('version'), t('category'), t('questionbank')].forEach((label) =>
                    head.appendChild(node('th', '', label))
                );
                thead.appendChild(head);
                table.appendChild(thead);
                const tbody = node('tbody');
                const grouped = new Map();
                rows.forEach((row) => {
                    const entryid = row.questionbankentryid || row.questionid;
                    if (!grouped.has(entryid)) {
                        grouped.set(entryid, {versions: []});
                    }
                    const group = grouped.get(entryid);
                    group.versions.push(row);
                    group.latest = row;
                });
                grouped.forEach((group) => {
                    const row = group.latest;
                    const tr = node('tr');
                    const question = node('td');
                    question.appendChild(questionLink(row));
                    tr.appendChild(question);
                    const versions = node('td');
                    group.versions.forEach((version, index) => {
                        if (index) {
                            versions.appendChild(document.createTextNode(', '));
                        }
                        versions.appendChild(
                            questionLink(
                                version,
                                version.version === null || version.version === undefined ? '—' : 'v' + version.version
                            )
                        );
                    });
                    tr.appendChild(versions);
                    const category = node('td');
                    if (row.categoryname && row.categoryurl) {
                        const link = node('a', '', row.categoryname);
                        link.href = row.categoryurl;
                        link.target = '_blank';
                        link.rel = 'noopener';
                        category.appendChild(link);
                    } else {
                        category.textContent = row.categoryname || '—';
                    }
                    tr.appendChild(category);
                    const bank = node('td');
                    if (row.bankname && row.bankurl) {
                        const link = node('a', '', row.bankname);
                        link.href = row.bankurl;
                        link.target = '_blank';
                        link.rel = 'noopener';
                        bank.appendChild(link);
                    } else {
                        bank.textContent = row.bankname || '—';
                    }
                    tr.appendChild(bank);
                    tbody.appendChild(tr);
                });
                table.appendChild(tbody);
                const scroller = node('div', 'jps-context-definitions-scroll');
                scroller.appendChild(table);
                view.body.appendChild(scroller);
            } catch (error) {
                view.body.textContent = message(error);
            }
        }
        async function usages(ctx, anchor) {
            const view = dialog(t('activityusagesfor', ctx.name), anchor);
            view.body.textContent = t('loading');
            try {
                const rows = await detail('usages', ctx.id);
                view.body.replaceChildren();
                if (!rows.length) {
                    view.body.textContent = t('noactivityusages');
                    return;
                }
                const table = node('table', 'table table-striped');
                const head = node('tr');
                [t('question'), t('usage'), t('activity'), t('activitytitle')].forEach((label) =>
                    head.appendChild(node('th', '', label))
                );
                table.appendChild(head);
                rows.forEach((row) => {
                    const tr = node('tr');
                    const question = node('td');
                    question.appendChild(questionLink(row));
                    tr.appendChild(question);
                    tr.appendChild(
                        node('td', '', row.usageid ? '#' + row.usageid + ' · ' + row.component : t('noattempt'))
                    );
                    tr.appendChild(node('td', '', row.activity || '—'));
                    const activitytitle = node('td');
                    if (row.cmid && row.activity && row.activitytitle) {
                        const link = node('a', '', row.activitytitle + ' (#' + row.cmid + ')');
                        link.href =
                            M.cfg.wwwroot + '/mod/' + encodeURIComponent(row.activity) + '/view.php?id=' + row.cmid;
                        link.target = '_blank';
                        activitytitle.appendChild(link);
                    } else {
                        activitytitle.textContent = '—';
                    }
                    tr.appendChild(activitytitle);
                    table.appendChild(tr);
                });
                view.body.appendChild(table);
            } catch (error) {
                view.body.textContent = message(error);
            }
        }

        async function variables(ctx, anchor) {
            const view = dialog(t('variablesfor', ctx.name), anchor);
            view.body.textContent = t('loading');
            try {
                const data = await ContextSelector.fetchVarsData(ctx.id, courseid);
                if (!view.body.isConnected) {
                    return;
                }
                if (!(data.vars || []).length && !Object.keys(data.plotdefs || {}).length) {
                    view.body.textContent = t('novariables');
                    return;
                }
                view.body.replaceChildren();
                ContextSelector.renderInspectorOutput(view.body, null, data);
            } catch (error) {
                if (view.body.isConnected) {
                    view.body.textContent = message(error);
                }
            }
        }

        async function plots(ctx, anchor) {
            const rendered = [];
            const view = dialog(t('plotsfor', ctx.name), anchor, () => {
                rendered.forEach(([renderer, canvas, definition]) => {
                    renderer.destroy(canvas, definition).catch(report);
                });
            });
            view.body.textContent = t('loading');
            try {
                const plotdata = await detail('plots', ctx.id);
                const definitions = plotdata.plots || {};
                const functionvars = plotdata.functionvars || {};
                const functiondefinitions = plotdata.functiondefinitions || {};
                view.body.replaceChildren();
                if (!Object.keys(definitions).length) {
                    view.body.textContent = t('noplots');
                    return;
                }
                // The question edit page does not otherwise need the MathPlot dependencies.
                window.requirejs.config({
                    paths: {
                        d3: M.cfg.wwwroot + '/question/type/numericaljps/javascript/d3.min',
                        math: M.cfg.wwwroot + '/question/type/numericaljps/javascript/math.min'
                    }
                });
                require(['qtype_numericaljps/jps/plotRenderer'], (renderer) => {
                    if (!view.body.isConnected) {
                        return;
                    }
                    Object.entries(definitions).forEach(([name, definition]) => {
                        const card = node('section', 'jps-context-plot');
                        card.appendChild(node('h3', '', name));
                        const canvas = node('div', 'jps-context-plot-canvas');
                        card.appendChild(canvas);
                        view.body.appendChild(card);
                        if (definition.__error) {
                            canvas.textContent = definition.__error;
                            return;
                        }
                        renderer
                            .render(
                                canvas,
                                Object.assign({width: 'auto', height: 300}, definition),
                                functionvars[name] || {},
                                functiondefinitions[name] || []
                            )
                            .then(async () => {
                                if (canvas.isConnected) {
                                    rendered.push([renderer, canvas, definition]);
                                } else {
                                    await renderer.destroy(canvas, definition);
                                }
                                return canvas;
                            })
                            .catch((error) => {
                                canvas.textContent = error.message || String(error);
                            });
                    });
                }, report);
            } catch (error) {
                view.body.textContent = message(error);
            }
        }

        return {request, usages, definitions, variables, plots};
    }

    function openDetail(options) {
        const views = createDetailViews(options.courseid, options.cmid);
        const show = {
            definitions: views.definitions,
            activityuses: views.usages,
            usages: views.usages,
            plots: views.plots,
            variables: views.variables
        }[options.type];
        if (!show) {
            throw new Error('Unknown context detail');
        }
        return show(options.context, options.opener);
    }

    async function exportContext(options) {
        const button = options.opener;
        if (button) {
            button.disabled = true;
        }
        try {
            const ctx = await createDetailViews(options.courseid).request('export', {id: String(options.context.id)});
            const blob = new Blob([JSON.stringify(ctx, null, 2) + '\n'], {type: 'application/json;charset=utf-8'});
            const url = window.URL.createObjectURL(blob);
            const link = node('a');
            const name = Array.from(ctx.name || ctx.uuid || 'jpscontext')
                .filter((char) => char.charCodeAt(0) >= 32)
                .join('')
                .replace(/[\\/:*?"<>|]/g, '_');
            link.href = url;
            link.download = (name || 'jpscontext') + '.json';
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => window.URL.revokeObjectURL(url), 0);
        } catch (error) {
            report(error);
        } finally {
            if (button) {
                button.disabled = false;
            }
        }
    }

    function readContextFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new window.FileReader();
            reader.onload = () => resolve(String(reader.result).replace(/^\uFEFF/, ''));
            reader.onerror = () => reject(new Error(t('filereaderror')));
            reader.readAsText(file, 'UTF-8');
        });
    }

    function contextFileInput() {
        const input = node('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.hidden = true;
        input.setAttribute('aria-label', t('import'));
        return input;
    }

    /** Review the current and incoming context before replacing the saved version. */
    function confirmImport(ctx, previous, incoming, message, opener) {
        const translate = (key, value) => t(key, value);
        return ContextDiff.review({
            title: t('importreviewtitle'),
            message,
            warning: ContextCard.usageWarning(ctx),
            previous,
            incoming,
            previousLabel: t('currentscript'),
            incomingLabel: t('importedscript'),
            translate,
            opener,
            sections: [
                {title: t('attachments'), format: 'csv', previous: previous.files, incoming: incoming.files},
                {
                    title: t('plots'),
                    format: 'json',
                    previous: ContextDiff.plotEntries(previous, (name) => t('inlineplot', name)),
                    incoming: ContextDiff.plotEntries(incoming, (name) => t('inlineplot', name))
                }
            ],
            buttons: [
                {value: 'cancel', label: t('cancel'), className: 'btn btn-outline-secondary'},
                {value: 'confirm', label: t('confirmimport'), className: 'btn btn-primary'}
            ]
        }).then((action) => action === 'confirm');
    }

    /** Import one selected file through the context API, with explicit UUID choices. */
    async function importContextFile(file, options) {
        const json = await readContextFile(file);
        let data;
        try {
            data = JSON.parse(json);
        } catch (error) {
            throw new Error(t('invalidjson'));
        }
        const {request} = createDetailViews(options.courseid);
        const args = {context: json, 'import': true};
        let collection;
        if (options.context) {
            const ctx = options.context;
            const previous = await request('export', {id: String(ctx.id)});
            if (!(await confirmImport(ctx, previous, data, t('importtarget', ctx.name), options.opener))) {
                return null;
            }
            args.targetid = Number(ctx.id);
        } else {
            collection = await request('collection');
            const existing =
                data &&
                typeof data.uuid === 'string' &&
                collection.find((ctx) => String(ctx.uuid).toLowerCase() === data.uuid.toLowerCase());
            if (existing) {
                const previous = await request('export', {id: String(existing.id)});
                if (
                    !(await confirmImport(existing, previous, data, t('importreplace', existing.name), options.opener))
                ) {
                    return null;
                }
            }
        }
        let saved;
        try {
            saved = await request('import', args);
        } catch (error) {
            if (options.context || error.errorcode !== 'contextui_foreignuuid') {
                throw error;
            }
            // This confirmation precedes a second import with a new UUID.
            // eslint-disable-next-line no-alert
            if (!window.confirm(t('importforeignuuid'))) {
                return null;
            }
            saved = await request('import', Object.assign({}, args, {newuuid: true}));
        }
        return {saved, collection};
    }

    /** Select a replacement JSON file from a context card outside the manager. */
    function importContext(options) {
        const input = contextFileInput();
        document.body.appendChild(input);
        input.oncancel = () => input.remove();
        input.onchange = async () => {
            const button = options.opener;
            if (button) {
                button.disabled = true;
            }
            try {
                if (!input.files[0]) {
                    return;
                }
                const result = await importContextFile(input.files[0], options);
                if (!result) {
                    return;
                }
                ContextSelector.invalidateCache(String(result.saved.ctx_id));
                if (options.onSaved) {
                    options.onSaved(result.saved);
                }
            } catch (error) {
                report(error);
            } finally {
                if (button) {
                    button.disabled = false;
                }
                input.remove();
            }
        };
        input.click();
    }

    function open(options) {
        const modal = dialog(t('title'), document.activeElement);
        const {request, usages, definitions, variables, plots} = createDetailViews(options.courseid, options.cmid);
        let contexts = [];
        let query = '';
        let mode = 'cards';
        let sortKey = 'name';
        let descending = false;
        let recentlyEditedId = null;
        let importTarget = null;
        let importOpener = null;
        let initialDetail = options.initialDetail;
        const toolbar = node('div', 'jps-context-toolbar');
        const search = node('input', 'form-control');
        search.type = 'search';
        search.placeholder = t('search');
        search.setAttribute('aria-label', search.placeholder);
        const newButton = node('button', 'btn btn-primary', t('create'));
        newButton.type = 'button';
        const importButton = node('button', 'btn btn-outline-secondary jps-context-import');
        importButton.type = 'button';
        importButton.title = t('import');
        importButton.setAttribute('aria-label', t('import'));
        const importIcon = node('i', 'fa fa-upload');
        importIcon.setAttribute('aria-hidden', 'true');
        importButton.appendChild(importIcon);
        const fileInput = contextFileInput();
        const chooseImport = (ctx, opener) => {
            importTarget = ctx;
            importOpener = opener;
            fileInput.click();
        };
        importButton.onclick = () => chooseImport(null, importButton);
        const viewControls = node('div', 'btn-group jps-context-view-controls');
        viewControls.setAttribute('role', 'group');
        viewControls.setAttribute('aria-label', t('viewgroup'));
        const tableButton = node('button', 'btn btn-outline-secondary jps-context-view-button');
        const cardsButton = node('button', 'btn btn-outline-secondary jps-context-view-button');
        [
            [tableButton, 'table', t('list'), 'fa-list'],
            [cardsButton, 'cards', t('cards'), 'fa-th-large']
        ].forEach(([button, view, label, icon]) => {
            button.type = 'button';
            button.dataset.view = view;
            button.title = label;
            button.setAttribute('aria-label', label);
            const symbol = node('i', 'fa ' + icon);
            symbol.setAttribute('aria-hidden', 'true');
            button.appendChild(symbol);
            viewControls.appendChild(button);
        });
        toolbar.append(search, newButton, importButton, fileInput, viewControls);
        const importStatus = node('div', 'jps-context-import-status');
        importStatus.setAttribute('role', 'status');
        importStatus.hidden = true;
        const list = node('div', 'jps-context-list');
        modal.body.append(toolbar, importStatus, list);

        fileInput.onchange = async () => {
            const file = fileInput.files[0];
            if (!file) {
                return;
            }
            const target = importTarget;
            const opener = importOpener;
            importTarget = null;
            importOpener = null;
            importButton.disabled = true;
            if (opener) {
                opener.disabled = true;
            }
            try {
                const result = await importContextFile(file, {courseid: options.courseid, context: target, opener});
                if (!result) {
                    return;
                }
                const {saved, collection} = result;
                if (collection) {
                    contexts = collection;
                }
                query = '';
                search.value = '';
                const updated = applyIDESave(saved, saved.ctx_id, true);
                if (options.onSaved) {
                    options.onSaved(updated);
                }
                importStatus.replaceChildren(node('div', 'alert alert-success', t('imported', saved.name)));
                if (saved.sharedwarning) {
                    importStatus.appendChild(node('div', 'alert alert-warning', saved.sharedwarning));
                }
                importStatus.hidden = false;
            } catch (error) {
                report(error);
            } finally {
                importButton.disabled = false;
                if (opener) {
                    opener.disabled = false;
                }
                fileInput.value = '';
            }
        };

        const filtered = () =>
            contexts
                .filter((ctx) =>
                    [ctx.name, ctx.description, ctx.uuid].filter(Boolean).join(' ').toLocaleLowerCase().includes(query)
                )
                .sort((a, b) => {
                    const av = a[sortKey];
                    const bv = b[sortKey];
                    const result = typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv));
                    return descending ? -result : result;
                });

        /** Apply the saved IDE context directly to its card. */
        function applyIDESave(saved, originalId, highlight = false) {
            const id = saved && (saved.ctx_id || saved.id || originalId);
            if (!id) {
                throw new Error(t('loaderror'));
            }
            const index = contexts.findIndex((item) => String(item.id) === String(id));
            const previous = index >= 0 ? contexts[index] : {};
            const updated = ContextCard.mergeMetadata(previous, Object.assign({}, saved, {id: Number(id)}));
            if (index >= 0) {
                contexts[index] = updated;
            } else {
                contexts.push(updated);
            }
            if (highlight) {
                recentlyEditedId = String(id);
            }
            ContextSelector.invalidateCache(String(id));
            render();
            return Object.assign({ctx_id: updated.id, context_version: updated.version}, updated);
        }

        function select(ctx) {
            options.onSelect(Object.assign({ctx_id: ctx.id, context_version: ctx.version}, ctx));
            modal.dismiss();
        }

        function create() {
            const url = new URL(options.editorUrl, window.location.href);
            url.searchParams.set('jpscontextid', 'new');
            const initialName = search.value.trim();
            if (initialName) {
                url.searchParams.set('name', initialName);
            }
            const child = window.open(url.toString(), '_blank');
            if (!child) {
                Notification.alert(t('error'), t('popupblocked'), t('close'));
                return;
            }
            child.applyContextResult = async (saved) => {
                const ctx = await applyIDESave(saved);
                options.onSelect(ctx);
                modal.dismiss();
            };
        }
        newButton.onclick = create;

        function edit(ctx) {
            const url = new URL(options.editorUrl, window.location.href);
            url.searchParams.set('jpscontextid', ctx.id);
            const child = window.open(url.toString(), '_blank');
            if (!child) {
                Notification.alert(t('error'), t('popupblocked'), t('close'));
                return;
            }
            child.applyContextResult = async (saved) => {
                const updated = await applyIDESave(saved, ctx.id, true);
                options.onSaved(updated);
                if (options.onIDESave) {
                    options.onIDESave(updated);
                }
            };
        }

        async function remove(ctx) {
            const counts = {
                definitions: Number(ctx.definitioncount ?? ctx.usecount ?? 0),
                activities: Number(ctx.activitycount || 0)
            };
            if (counts.definitions || counts.activities) {
                Notification.alert(t('inuse_title'), t('inuse_message', counts), t('close'));
                return;
            }
            // Keep the destructive action synchronous with the existing manager flow.
            // eslint-disable-next-line no-alert
            if (!window.confirm(t('deleteconfirm'))) {
                return;
            }
            try {
                await request('delete', {id: ctx.id});
                options.onDeleted(ctx.id);
                await reload();
            } catch (error) {
                report(error);
            }
        }

        async function editDetails(ctx, anchor) {
            editContextDetails(options.courseid, ctx, anchor, async (saved) => {
                await reload();
                const updated = contexts.find((item) => String(item.id) === String(saved.ctx_id));
                options.onSaved(
                    updated ? Object.assign({ctx_id: updated.id, context_version: updated.version}, updated) : saved
                );
            });
        }

        function action(label, handler, className) {
            const button = node('button', className || 'btn btn-outline-secondary btn-sm', label);
            button.type = 'button';
            button.onclick = handler;
            return button;
        }

        function actions(ctx) {
            const cell = node('div', 'jps-context-actions');
            cell.append(
                action(t('select'), () => select(ctx), 'btn btn-primary btn-sm'),
                action(t('edit'), () => edit(ctx)),
                action('🗑', () => remove(ctx), 'btn btn-outline-danger btn-sm')
            );
            cell.lastElementChild.title = t('delete');
            cell.lastElementChild.setAttribute('aria-label', t('delete'));
            cell.appendChild(
                ContextCard.downloadButton((opener) =>
                    exportContext({
                        courseid: options.courseid,
                        context: ctx,
                        opener
                    })
                )
            );
            cell.appendChild(ContextCard.uploadButton((opener) => chooseImport(ctx, opener)));
            return cell;
        }

        function usageButton(ctx) {
            return ContextCard.metric(
                'definitions',
                t('definitions'),
                ctx.definitioncount ?? ctx.usecount,
                (kind, anchor) => definitions(ctx, anchor)
            );
        }
        function activityUsageButton(ctx) {
            return ContextCard.metric('activityuses', t('activityuses'), ctx.activitycount, (kind, anchor) =>
                usages(ctx, anchor)
            );
        }
        function variableButton(ctx) {
            return ContextCard.metric('variables', t('outputvars'), ctx.outputvars, (kind, anchor) =>
                variables(ctx, anchor)
            );
        }
        function plotButton(ctx) {
            return ContextCard.metric('plots', t('plots'), ctx.outputplots, (kind, anchor) => plots(ctx, anchor));
        }
        function render() {
            list.replaceChildren();
            tableButton.classList.toggle('active', mode === 'table');
            cardsButton.classList.toggle('active', mode === 'cards');
            tableButton.setAttribute('aria-pressed', String(mode === 'table'));
            cardsButton.setAttribute('aria-pressed', String(mode === 'cards'));
            const entries = filtered();
            if (!entries.length) {
                list.textContent = t('noresults');
                return;
            }
            if (mode === 'cards') {
                const cards = node('div', 'jps-context-cards');
                entries.forEach((ctx) => {
                    const card = node('article', 'jps-context-card');
                    ContextCard.render(card, ctx, {
                        selected: String(ctx.id) === String(options.selected),
                        recent: String(ctx.id) === recentlyEditedId,
                        onEditDetails: (anchor) => editDetails(ctx, anchor),
                        onDetail: (kind, anchor) => {
                            if (kind === 'variables') {
                                variables(ctx, anchor);
                            }
                            if (kind === 'definitions') {
                                definitions(ctx, anchor);
                            }
                            if (kind === 'activityuses') {
                                usages(ctx, anchor);
                            }
                            if (kind === 'plots') {
                                plots(ctx, anchor);
                            }
                        },
                        onSelect: () => select(ctx),
                        onEdit: () => edit(ctx),
                        onExport: (opener) => exportContext({courseid: options.courseid, context: ctx, opener}),
                        onImport: (opener) => chooseImport(ctx, opener),
                        onDelete: () => remove(ctx)
                    });
                    cards.appendChild(card);
                });
                list.appendChild(cards);
                return;
            }
            const table = node('table', 'table table-striped jps-context-table');
            const header = node('tr');
            [
                ['name', t('name')],
                ['timecreated', t('created')],
                ['timemodified', t('modified')],
                ['outputvars', t('outputvars')],
                ['definitioncount', t('definitions')],
                ['activitycount', t('activityuses')],
                ['outputplots', t('plots')],
                ['actions', t('actions')]
            ].forEach(([key, label]) => {
                const th = node('th');
                if (key === 'actions') {
                    th.textContent = label;
                } else {
                    let sortIndicator = '';
                    if (sortKey === key) {
                        sortIndicator = descending ? ' ▼' : ' ▲';
                    }
                    th.appendChild(
                        action(
                            label + sortIndicator,
                            () => {
                                descending = key === sortKey ? !descending : false;
                                sortKey = key;
                                render();
                            },
                            'btn btn-link btn-sm'
                        )
                    );
                }
                header.appendChild(th);
            });
            table.appendChild(header);
            entries.forEach((ctx) => {
                const tr = node('tr');
                if (String(ctx.id) === String(options.selected)) {
                    tr.classList.add('jps-context-current');
                    tr.setAttribute('aria-current', 'true');
                }
                const name = node('td');
                name.appendChild(
                    ContextCard.identity(ctx, {
                        selected: String(ctx.id) === String(options.selected),
                        onEditDetails: (anchor) => editDetails(ctx, anchor)
                    })
                );
                tr.appendChild(name);
                tr.appendChild(node('td', '', date(ctx.timecreated)));
                tr.appendChild(node('td', '', date(ctx.timemodified)));
                const variable = node('td');
                variable.appendChild(variableButton(ctx));
                tr.appendChild(variable);
                const use = node('td');
                use.appendChild(usageButton(ctx));
                tr.appendChild(use);
                const activityUse = node('td');
                activityUse.appendChild(activityUsageButton(ctx));
                tr.appendChild(activityUse);
                const plot = node('td');
                plot.appendChild(plotButton(ctx));
                tr.appendChild(plot);
                const buttons = node('td');
                buttons.appendChild(actions(ctx));
                tr.appendChild(buttons);
                table.appendChild(tr);
            });
            list.appendChild(table);
        }

        async function reload() {
            list.textContent = t('loading');
            try {
                contexts = await request('collection');
                render();
                if (initialDetail) {
                    const detail = initialDetail;
                    initialDetail = null;
                    const selected = contexts.find((ctx) => String(ctx.id) === String(options.selected));
                    if (selected) {
                        if (detail === 'definitions') {
                            definitions(selected, search);
                        }
                        if (detail === 'usages' || detail === 'activityuses') {
                            usages(selected, search);
                        }
                        if (detail === 'plots') {
                            plots(selected, search);
                        }
                    }
                }
            } catch (error) {
                list.textContent = message(error);
            }
        }
        search.addEventListener('input', () => {
            query = search.value.toLocaleLowerCase().trim();
            render();
        });
        tableButton.onclick = () => {
            mode = 'table';
            render();
        };
        cardsButton.onclick = () => {
            mode = 'cards';
            render();
        };
        reload();
        search.focus();
    }

    return {open, openDetail, exportContext, importContext, editContextDetails};
});
