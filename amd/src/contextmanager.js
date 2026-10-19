/** Collection browser for the current user's JPScript contexts. */
/* eslint-disable jsdoc/require-jsdoc, jsdoc/require-param */
define(['core/ajax', 'core/notification'], function(Ajax, Notification) {
    'use strict';

    const node = (tag, className, text) => {
        const element = document.createElement(tag);
        if (className) { element.className = className; }
        if (text !== undefined) { element.textContent = text; }
        return element;
    };
    const date = value => value ? new Date(value * 1000).toLocaleString() : '—';
    const size = bytes => bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(1) + ' KB';
    const message = error => {
        if (typeof error === 'string') { return error; }
        if (typeof error.message === 'string') { return error.message; }
        if (error.message && typeof error.message.message === 'string') { return error.message.message; }
        if (typeof error.error === 'string') { return error.error; }
        return 'No se pudo cargar la colección de contextos.';
    };
    const report = error => Notification.alert('Error', message(error), 'Cerrar');

    /** A dialog that restores focus to its opener on close. */
    function dialog(title, opener, onDismiss) {
        const overlay = node('div', 'jps-context-overlay');
        const panel = node('section', 'jps-context-dialog');
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        const header = node('header', 'jps-context-header');
        header.appendChild(node('h2', '', title));
        const close = node('button', 'btn btn-outline-secondary', 'Cerrar');
        close.type = 'button';
        header.appendChild(close);
        const body = node('div', 'jps-context-body');
        panel.append(header, body);
        overlay.appendChild(panel);
        document.body.appendChild(overlay);
        const previous = opener || document.activeElement;
        const dismiss = () => {
            document.removeEventListener('keydown', onKeydown);
            if (onDismiss) { onDismiss(); }
            overlay.remove();
            if (previous && previous.isConnected) { previous.focus(); }
        };
        function onKeydown(event) {
            if (event.key === 'Escape' && document.body.lastElementChild === overlay) { dismiss(); }
        }
        document.addEventListener('keydown', onKeydown);
        close.onclick = dismiss;
        overlay.addEventListener('click', event => {
            if (event.target === overlay) { dismiss(); }
        });
        close.focus();
        return {body, dismiss};
    }

    function open(options) {
        const modal = dialog('Contextos JPScript', document.activeElement);
        /** Call the registered Moodle AJAX services. */
        async function request(action, args = {}) {
            const methods = {
                collection: 'get_jpscontext_collection',
                usages: 'get_jpscontext_usages',
                plots: 'get_jpscontext_plots',
                description: 'update_jpscontext_description',
                delete: 'delete_jpscontext'
            };
            const result = await Ajax.call([{
                methodname: 'qtype_numericaljps_' + methods[action],
                args: Object.assign({courseid: options.courseid}, args)
            }])[0];
            return action === 'delete' ? result : JSON.parse(result);
        }
        const detail = (action, id) => request(action, {id: Number(id)});
        let contexts = [];
        let query = '';
        let mode = 'cards';
        let sortKey = 'name';
        let descending = false;
        let initialDetail = options.initialDetail;
        const toolbar = node('div', 'jps-context-toolbar');
        const search = node('input', 'form-control');
        search.type = 'search';
        search.placeholder = 'Buscar por título o descripción';
        search.setAttribute('aria-label', search.placeholder);
        const newButton = node('button', 'btn btn-primary', 'Crear nuevo');
        newButton.type = 'button';
        const viewControls = node('div', 'btn-group jps-context-view-controls');
        viewControls.setAttribute('role', 'group');
        viewControls.setAttribute('aria-label', 'Vista de contextos');
        const tableButton = node('button', 'btn btn-outline-secondary jps-context-view-button');
        const cardsButton = node('button', 'btn btn-outline-secondary jps-context-view-button');
        [[tableButton, 'table', 'Lista', 'fa-list'], [cardsButton, 'cards', 'Tarjetas', 'fa-th-large']]
            .forEach(([button, view, label, icon]) => {
                button.type = 'button';
                button.dataset.view = view;
                button.title = label;
                button.setAttribute('aria-label', label);
                const symbol = node('i', 'fa ' + icon);
                symbol.setAttribute('aria-hidden', 'true');
                button.appendChild(symbol);
                viewControls.appendChild(button);
            });
        toolbar.append(search, newButton, viewControls);
        const list = node('div', 'jps-context-list');
        modal.body.append(toolbar, list);

        const filtered = () => contexts.filter(ctx =>
            (ctx.name + ' ' + ctx.description).toLocaleLowerCase().includes(query))
            .sort((a, b) => {
                const av = a[sortKey];
                const bv = b[sortKey];
                const result = typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv));
                return descending ? -result : result;
            });

        function select(ctx) {
            options.onSelect(Object.assign({ctx_id: ctx.id, context_version: ctx.version}, ctx));
            modal.dismiss();
        }

        function create() {
            const url = new URL(options.editorUrl, window.location.href);
            url.searchParams.set('jpscontextid', 'new');
            const child = window.open(url.toString(), '_blank');
            if (!child) { Notification.alert('Error', 'El navegador ha bloqueado la ventana del editor.', 'Cerrar'); return; }
            child.applyContextResult = async saved => {
                await reload();
                const ctx = contexts.find(item => String(item.id) === String(saved.ctx_id));
                options.onSelect(ctx ? Object.assign({ctx_id: ctx.id, context_version: ctx.version}, ctx) : saved);
                modal.dismiss();
            };
        }
        newButton.onclick = create;

        function edit(ctx) {
            const url = new URL(options.editorUrl, window.location.href);
            url.searchParams.set('jpscontextid', ctx.id);
            const child = window.open(url.toString(), '_blank');
            if (!child) { Notification.alert('Error', 'El navegador ha bloqueado la ventana del editor.', 'Cerrar'); return; }
            child.applyContextResult = async saved => {
                await reload();
                const ctx = contexts.find(item => String(item.id) === String(saved.ctx_id));
                options.onSaved(ctx ? Object.assign({ctx_id: ctx.id, context_version: ctx.version}, ctx) : saved);
            };
        }

        async function remove(ctx) {
            if (ctx.usecount) {
                Notification.alert('Contexto en uso',
                    `No se puede borrar: ${ctx.usecount} pregunta(s) lo utilizan. Consulta el enlace de usos.`,
                    'Cerrar');
                return;
            }
            if (!window.confirm('¿Borrar este contexto? Esta acción no se puede deshacer.')) { return; }
            try {
                await request('delete', {id: ctx.id});
                options.onDeleted(ctx.id);
                await reload();
            } catch (error) { report(error); }
        }

        async function editDescription(ctx, anchor) {
            const editor = dialog('Descripción de ' + ctx.name, anchor);
            const input = node('textarea', 'form-control');
            input.rows = 5;
            input.value = ctx.description || '';
            const save = node('button', 'btn btn-primary', 'Guardar');
            save.type = 'button';
            editor.body.append(input, save);
            save.onclick = async () => {
                save.disabled = true;
                try {
                    const saved = await request('description', {id: ctx.id, description: input.value});
                    editor.dismiss();
                    await reload();
                    const updated = contexts.find(item => String(item.id) === String(saved.ctx_id));
                    options.onSaved(updated ? Object.assign({ctx_id: updated.id,
                        context_version: updated.version}, updated) : saved);
                } catch (error) { save.disabled = false; report(error); }
            };
            input.focus();
        }

        async function usages(ctx, anchor) {
            const view = dialog('Usos de ' + ctx.name, anchor);
            view.body.textContent = 'Cargando…';
            try {
                const rows = await detail('usages', ctx.id);
                view.body.replaceChildren();
                if (!rows.length) { view.body.textContent = 'Este contexto no está vinculado a preguntas.'; return; }
                const table = node('table', 'table table-striped');
                const head = node('tr');
                ['Pregunta', 'Uso', 'Actividad'].forEach(label => head.appendChild(node('th', '', label)));
                table.appendChild(head);
                rows.forEach(row => {
                    const tr = node('tr');
                    tr.appendChild(node('td', '', row.questionname + ' (#' + row.questionid + ')'));
                    tr.appendChild(node('td', '', row.usageid ? '#' + row.usageid + ' · ' + row.component : 'Sin intento'));
                    const activity = node('td');
                    if (row.cmid && row.activity) {
                        const link = node('a', '', row.activity + ' (#' + row.cmid + ')');
                        link.href = M.cfg.wwwroot + '/mod/' + encodeURIComponent(row.activity) + '/view.php?id=' + row.cmid;
                        link.target = '_blank';
                        activity.appendChild(link);
                    } else { activity.textContent = '—'; }
                    tr.appendChild(activity);
                    table.appendChild(tr);
                });
                view.body.appendChild(table);
            } catch (error) { view.body.textContent = message(error); }
        }

        async function plots(ctx, anchor) {
            const rendered = [];
            const view = dialog('Plots de ' + ctx.name, anchor, () => {
                rendered.forEach(([renderer, canvas, definition]) => {
                    renderer.destroy(canvas, definition).catch(report);
                });
            });
            view.body.textContent = 'Cargando…';
            try {
                const definitions = await detail('plots', ctx.id);
                view.body.replaceChildren();
                if (!Object.keys(definitions).length) { view.body.textContent = 'No hay plots guardados.'; return; }
                // The question edit page does not otherwise need the MathPlot dependencies.
                window.requirejs.config({paths: {
                    d3: M.cfg.wwwroot + '/question/type/numericaljps/javascript/d3.min',
                    math: M.cfg.wwwroot + '/question/type/numericaljps/javascript/math.min'
                }});
                require(['qtype_numericaljps/jps/plotRenderer'], renderer => {
                    if (!view.body.isConnected) { return; }
                    Object.entries(definitions).forEach(([name, definition]) => {
                        const card = node('section', 'jps-context-plot');
                        card.appendChild(node('h3', '', name));
                        const canvas = node('div', 'jps-context-plot-canvas');
                        card.appendChild(canvas);
                        view.body.appendChild(card);
                        if (definition.__error) { canvas.textContent = definition.__error; return; }
                        renderer.render(canvas, Object.assign({width: 'auto', height: 300}, definition))
                            .then(() => {
                                if (canvas.isConnected) { rendered.push([renderer, canvas, definition]); }
                                else { renderer.destroy(canvas, definition).catch(report); }
                            })
                            .catch(error => { canvas.textContent = error.message || String(error); });
                    });
                }, report);
            } catch (error) { view.body.textContent = message(error); }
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
                action('Seleccionar', () => select(ctx), 'btn btn-primary btn-sm'),
                action('Edit', () => edit(ctx)),
                action('✎', event => editDescription(ctx, event.currentTarget)),
                action('🗑', () => remove(ctx), 'btn btn-outline-danger btn-sm')
            );
            cell.lastElementChild.title = 'Borrar contexto';
            cell.children[2].title = 'Editar descripción';
            return cell;
        }

        function usageButton(ctx) {
            const button = action(String(ctx.usecount), event => usages(ctx, event.currentTarget),
                'btn btn-link btn-sm');
            button.title = 'Ver preguntas y actividades';
            return button;
        }
        function plotButton(ctx) {
            const button = action(String(ctx.outputplots), event => plots(ctx, event.currentTarget),
                'btn btn-link btn-sm');
            button.title = 'Ver plots';
            return button;
        }
        function identity(ctx) {
            const identity = node('div');
            identity.append(node('strong', '', ctx.name), node('small', 'jps-context-uuid',
                ctx.uuid + ' · v' + ctx.version));
            if (String(ctx.id) === String(options.selected)) {
                identity.appendChild(node('span', 'badge bg-primary jps-context-selected-badge', 'Seleccionado'));
            }
            identity.appendChild(node('p', 'jps-context-description', ctx.description || 'Sin descripción'));
            return identity;
        }

        function render() {
            list.replaceChildren();
            tableButton.classList.toggle('active', mode === 'table');
            cardsButton.classList.toggle('active', mode === 'cards');
            tableButton.setAttribute('aria-pressed', String(mode === 'table'));
            cardsButton.setAttribute('aria-pressed', String(mode === 'cards'));
            const entries = filtered();
            if (!entries.length) { list.textContent = 'No se encontraron contextos.'; return; }
            if (mode === 'cards') {
                const cards = node('div', 'jps-context-cards');
                entries.forEach(ctx => {
                    const card = node('article', 'jps-context-card');
                    if (String(ctx.id) === String(options.selected)) {
                        card.classList.add('jps-context-current');
                        card.setAttribute('aria-current', 'true');
                    }
                    card.appendChild(identity(ctx));
                    card.appendChild(node('div', '', 'Creado: ' + date(ctx.timecreated)));
                    card.appendChild(node('div', '', 'Modificado: ' + date(ctx.timemodified)));
                    const stats = node('div', 'jps-context-stats');
                    stats.append(node('span', '', 'Script: ' + size(ctx.scriptsize)),
                        node('span', '', 'Output vars: ' + ctx.outputvars),
                        node('span', '', 'Usos: '));
                    stats.appendChild(usageButton(ctx));
                    stats.appendChild(node('span', '', 'Plots: '));
                    stats.appendChild(plotButton(ctx));
                    card.append(stats, actions(ctx));
                    cards.appendChild(card);
                });
                list.appendChild(cards);
                return;
            }
            const table = node('table', 'table table-striped jps-context-table');
            const header = node('tr');
            [['name', 'Nombre'], ['timecreated', 'Creación'], ['timemodified', 'Modificación'],
                ['usecount', 'Usos'], ['outputplots', 'Plots'], ['actions', 'Acciones']].forEach(([key, label]) => {
                const th = node('th');
                if (key === 'actions') { th.textContent = label; }
                else { th.appendChild(action(label + (sortKey === key ? (descending ? ' ▼' : ' ▲') : ''), () => {
                    descending = key === sortKey ? !descending : false;
                    sortKey = key;
                    render();
                }, 'btn btn-link btn-sm')); }
                header.appendChild(th);
            });
            table.appendChild(header);
            entries.forEach(ctx => {
                const tr = node('tr');
                if (String(ctx.id) === String(options.selected)) {
                    tr.classList.add('jps-context-current');
                    tr.setAttribute('aria-current', 'true');
                }
                const name = node('td');
                name.appendChild(identity(ctx));
                tr.appendChild(name);
                tr.appendChild(node('td', '', date(ctx.timecreated)));
                tr.appendChild(node('td', '', date(ctx.timemodified)));
                const use = node('td');
                use.appendChild(usageButton(ctx));
                tr.appendChild(use);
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
            list.textContent = 'Cargando…';
            try {
                contexts = await request('collection');
                render();
                if (initialDetail) {
                    const detail = initialDetail;
                    initialDetail = null;
                    const selected = contexts.find(ctx => String(ctx.id) === String(options.selected));
                    if (selected) {
                        if (detail === 'usages') { usages(selected, search); }
                        if (detail === 'plots') { plots(selected, search); }
                    }
                }
            } catch (error) { list.textContent = message(error); }
        }
        search.addEventListener('input', () => { query = search.value.toLocaleLowerCase().trim(); render(); });
        tableButton.onclick = () => { mode = 'table'; render(); };
        cardsButton.onclick = () => { mode = 'cards'; render(); };
        reload();
        search.focus();
    }

    return {open};
});
