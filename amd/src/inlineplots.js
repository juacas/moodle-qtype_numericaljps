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
 * @module     qtype_numericaljps/inlineplots
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/** Inline plot previews for the question-text TinyMCE editor. */
define(['core/ajax', 'editor_tiny/loader', 'qtype_numericaljps/jps/plotRenderer'], function (
    Ajax,
    Loader,
    PlotRenderer
) {
    'use strict';

    const WIDGET = 'jps-inline-plot';
    const MARKER = /\[plot-([^\]\r\n]+)\]/g;
    const DEFAULT_WIDTH = 560;
    const DEFAULT_HEIGHT = 320;
    const TRANSPARENT_IMAGE = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';
    const editors = new WeakSet();
    const t = (key) => M.util.get_string('inlineplot_' + key, 'qtype_numericaljps');
    const contextField = () => document.getElementById('id_jpscontextid');

    const dimension = (value, fallback) => {
        const number = Number(value);
        return Number.isInteger(number) && number >= 120 && number <= 2400 ? number : fallback;
    };

    const isQuestionEditor = (editor) => {
        const target = editor.getElement && editor.getElement();
        return (
            target &&
            (target.closest('form') ||
                /^questiontext(?:\[|$)/.test(target.name || '') ||
                target.id === 'id_questiontext')
        );
    };

    const marker = (name) => '[plot-' + name + ']';
    const alignments = {alignleft: 'left', aligncenter: 'center', alignright: 'right'};
    const validAlignment = (value) => (['left', 'center', 'right'].includes(value) ? value : '');

    const getWidgets = (editor) => Array.from(editor.getBody().querySelectorAll('.' + WIDGET + '[data-jps-plot]'));

    /**
     * Return the last node containing editable content, ignoring TinyMCE caret fillers.
     * @param {Node} root Root node to search.
     * @returns {Node|null} Last content node, if any.
     */
    const lastContentNode = (root) => {
        for (let index = root.childNodes.length - 1; index >= 0; index--) {
            const child = root.childNodes[index];
            if (child.nodeType === Node.TEXT_NODE) {
                if (child.nodeValue.trim()) {
                    return child;
                }
                continue;
            }
            if (child.nodeType !== Node.ELEMENT_NODE || child.matches('br,[data-mce-bogus]')) {
                continue;
            }
            if (child.matches('.' + WIDGET + '[data-jps-plot]')) {
                return child;
            }
            const nested = lastContentNode(child);
            return nested || child;
        }
        return null;
    };

    const createCaretParagraph = (doc) => {
        const paragraph = doc.createElement('p');
        paragraph.appendChild(doc.createElement('br')).setAttribute('data-mce-bogus', '1');
        return paragraph;
    };

    /**
     * Ensure Ctrl+End and pointer clicks have an editable position after a final plot.
     * @param {Object} editor TinyMCE editor instance.
     * @returns {Element|null} Created editable paragraph, if needed.
     */
    const ensureTrailingEditableBlock = (editor) => {
        const body = editor.getBody();
        const last = lastContentNode(body);
        if (!last || last.nodeType !== Node.ELEMENT_NODE || !last.matches('.' + WIDGET + '[data-jps-plot]')) {
            return null;
        }
        const paragraph = createCaretParagraph(editor.getDoc());
        body.appendChild(paragraph);
        return paragraph;
    };

    const trailingCaretBlock = (editor, widget) => {
        let block = widget;
        const body = editor.getBody();
        while (block.parentElement && block.parentElement !== body) {
            block = block.parentElement;
        }
        let next = block.nextElementSibling;
        while (next && !lastContentNode(next)) {
            if (next.matches('p,div')) {
                return next;
            }
            next = next.nextElementSibling;
        }
        return null;
    };

    const setSize = (widget, width, height) => {
        widget.dataset.jpsWidth = String(width);
        widget.dataset.jpsHeight = String(height);
        widget.style.width = width + 'px';
        // The editor may be narrower than the requested plot. Keep its ratio when max-width constrains it.
        widget.style.aspectRatio = width + ' / ' + height;
        widget.style.height = 'auto';
    };

    const cleanWidget = (doc, widget) => {
        const saved = doc.createElement('span');
        const name = widget.getAttribute('data-jps-plot') || '';
        saved.className = WIDGET;
        saved.setAttribute('data-jps-plot', name);
        saved.setAttribute('data-jps-width', String(dimension(widget.getAttribute('data-jps-width'), DEFAULT_WIDTH)));
        saved.setAttribute(
            'data-jps-height',
            String(dimension(widget.getAttribute('data-jps-height'), DEFAULT_HEIGHT))
        );
        saved.setAttribute('data-jps-alt', widget.getAttribute('data-jps-alt') || '');
        const alignment = validAlignment(widget.getAttribute('data-jps-align'));
        if (alignment) {
            saved.setAttribute('data-jps-align', alignment);
        }
        saved.setAttribute('contenteditable', 'false');
        saved.textContent = marker(name);
        widget.replaceWith(saved);
    };

    const serialize = (event) => {
        if ((event.format && event.format !== 'html') || !event.content || !event.content.includes(WIDGET)) {
            return;
        }
        const doc = document.implementation.createHTMLDocument('');
        const body = doc.createElement('div');
        body.innerHTML = event.content;
        body.querySelectorAll('.' + WIDGET + '[data-jps-plot]').forEach((widget) => cleanWidget(doc, widget));
        event.content = body.innerHTML;
    };

    const beforeSerialize = (event) => {
        if (!event.node) {
            return;
        }
        event.node
            .querySelectorAll('.' + WIDGET + '[data-jps-plot]')
            .forEach((widget) => cleanWidget(event.node.ownerDocument, widget));
    };

    const createWidget = (doc, name) => {
        const widget = doc.createElement('span');
        widget.className = WIDGET;
        widget.setAttribute('data-jps-plot', name);
        widget.setAttribute('data-jps-alt', '');
        widget.setAttribute('contenteditable', 'false');
        widget.setAttribute('role', 'img');
        widget.tabIndex = 0;
        setSize(widget, DEFAULT_WIDTH, DEFAULT_HEIGHT);
        widget.textContent = marker(name);
        return widget;
    };

    const installStyles = (editor) => {
        const doc = editor.getDoc();
        if (!doc || doc.getElementById('jps-inline-plot-styles')) {
            return;
        }
        const link = doc.createElement('link');
        link.id = 'jps-inline-plot-styles';
        link.rel = 'stylesheet';
        link.href = M.cfg.wwwroot + '/question/type/numericaljps/css/inlineplots.css?rev=' + M.cfg.jsrev;
        doc.head.appendChild(link);
    };

    const definitionsFor = async (state, contextId) => {
        if (!contextId) {
            return null;
        }
        if (state.contextId === contextId && state.data) {
            return state.data;
        }
        if (state.pending && state.pendingId === contextId) {
            return state.pending;
        }
        state.pendingId = contextId;
        const request = Ajax.call([
            {
                methodname: 'qtype_numericaljps_get_jpscontext_plots',
                args: {id: Number(contextId), courseid: state.courseid}
            }
        ])[0].then((response) => JSON.parse(response));
        state.pending = request;
        try {
            const data = await request;
            if (String(contextField()?.value || '') === contextId) {
                state.contextId = contextId;
                state.data = data;
            }
            return data;
        } finally {
            if (state.pending === request) {
                state.pending = null;
            }
        }
    };

    const definitionForSize = (definition, width, height) => {
        const copy = Object.assign({}, definition, {width, height});
        if (String(copy.engine || '').toLowerCase() === 'plotly') {
            copy.figure = Object.assign({}, copy.figure || {}, {
                layout: Object.assign({}, (copy.figure && copy.figure.layout) || {}, {width, height})
            });
        } else if (copy.type === 'iframe') {
            copy['aspect-ratio'] = width + ':' + height;
        }
        return copy;
    };

    const renderWidget = async (editor, state, widget, data) => {
        const name = widget.dataset.jpsPlot;
        const definition = data && data.plots && data.plots[name];
        const old = state.rendered.get(widget);
        if (old) {
            state.rendered.delete(widget);
            await PlotRenderer.destroy(old.host, old.definition).catch((error) =>
                window.console.warn('Plot cleanup failed.', error)
            );
        }
        if (!definition || definition.__error) {
            widget.textContent = (definition && definition.__error) || marker(name);
            return;
        }
        const host = editor.getDoc().createElement('span');
        host.className = 'jps-inline-plot-host';
        host.setAttribute('contenteditable', 'false');
        const control = editor.getDoc().createElement('img');
        control.className = 'jps-inline-plot-control';
        control.src = TRANSPARENT_IMAGE;
        control.alt = widget.dataset.jpsAlt || name;
        control.draggable = false;
        // TinyMCE's image resize handles require an image in editable content.
        widget.removeAttribute('contenteditable');
        widget.replaceChildren(host, control);
        widget.setAttribute('role', 'img');
        widget.setAttribute('aria-label', widget.dataset.jpsAlt || name);
        const width = dimension(widget.dataset.jpsWidth, DEFAULT_WIDTH);
        const height = dimension(widget.dataset.jpsHeight, DEFAULT_HEIGHT);
        setSize(widget, width, height);
        try {
            // Render into the visible box. Rendering at the requested width would crop the plot when
            // TinyMCE's content area is narrower than the saved image dimensions.
            const visibleWidth = widget.clientWidth || width;
            const visibleHeight = widget.clientHeight || height;
            const resized = definitionForSize(definition, visibleWidth, visibleHeight);
            await PlotRenderer.render(
                host,
                resized,
                (data.functionvars && data.functionvars[name]) || {},
                (data.functiondefinitions && data.functiondefinitions[name]) || []
            );
            if (widget.isConnected) {
                state.rendered.set(widget, {host, definition: resized});
            } else {
                await PlotRenderer.destroy(host, resized);
            }
        } catch (error) {
            widget.textContent = marker(name) + ': ' + (error.message || String(error));
        }
    };

    const replaceMarkers = (editor, data) => {
        if (!data || !data.plots) {
            return;
        }
        const body = editor.getBody();
        const walker = editor.getDoc().createTreeWalker(body, NodeFilter.SHOW_TEXT);
        const candidates = [];
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (node.parentElement.closest('.' + WIDGET + ',script,style')) {
                continue;
            }
            MARKER.lastIndex = 0;
            if (MARKER.test(node.nodeValue)) {
                candidates.push(node);
            }
        }
        candidates.forEach((node) => {
            const text = node.nodeValue;
            const fragment = editor.getDoc().createDocumentFragment();
            let offset = 0;
            MARKER.lastIndex = 0;
            for (const match of text.matchAll(MARKER)) {
                const name = match[1];
                if (!Object.prototype.hasOwnProperty.call(data.plots, name)) {
                    continue;
                }
                fragment.appendChild(editor.getDoc().createTextNode(text.slice(offset, match.index)));
                fragment.appendChild(createWidget(editor.getDoc(), name));
                offset = match.index + match[0].length;
            }
            if (!offset) {
                return;
            }
            fragment.appendChild(editor.getDoc().createTextNode(text.slice(offset)));
            node.replaceWith(fragment);
        });
    };

    const removeDiscarded = (state) => {
        for (const [widget, rendered] of state.rendered) {
            if (widget.isConnected) {
                continue;
            }
            state.rendered.delete(widget);
            PlotRenderer.destroy(rendered.host, rendered.definition).catch((error) =>
                window.console.warn('Plot cleanup failed.', error)
            );
        }
    };

    const ensureEditorRoom = (editor, state) => {
        const widgets = getWidgets(editor);
        const container = editor.getContainer();
        if (!widgets.length) {
            if (state.originalMinHeight !== undefined) {
                container.style.minHeight = state.originalMinHeight;
            }
            return;
        }
        if (state.originalMinHeight === undefined) {
            state.originalMinHeight = container.style.minHeight;
        }
        const tallest = Math.max(...widgets.map((widget) => dimension(widget.dataset.jpsHeight, DEFAULT_HEIGHT)));
        const neededArea = Math.min(600, tallest + 80);
        const currentArea = editor.getContentAreaContainer().getBoundingClientRect().height;
        if (currentArea < neededArea) {
            const currentHeight = container.getBoundingClientRect().height;
            container.style.minHeight = Math.ceil(Math.max(540, currentHeight + neededArea - currentArea)) + 'px';
        }
    };

    const refresh = async (editor, state, force = false) => {
        if (!editor.initialized) {
            return;
        }
        const contextId = String(contextField()?.value || '');
        removeDiscarded(state);
        if (!contextId) {
            for (const widget of getWidgets(editor)) {
                const old = state.rendered.get(widget);
                if (old) {
                    state.rendered.delete(widget);
                    PlotRenderer.destroy(old.host, old.definition).catch((error) =>
                        window.console.warn('Plot cleanup failed.', error)
                    );
                }
                widget.textContent = marker(widget.dataset.jpsPlot);
            }
            return;
        }
        let data;
        try {
            data = await definitionsFor(state, contextId);
        } catch (error) {
            window.console.warn('Unable to load inline plots.', error);
            return;
        }
        if (String(contextField()?.value || '') !== contextId || !editor.getBody()) {
            return;
        }
        replaceMarkers(editor, data);
        ensureTrailingEditableBlock(editor);
        ensureEditorRoom(editor, state);
        for (const widget of getWidgets(editor)) {
            if (!force && state.rendered.has(widget)) {
                continue;
            }
            await renderWidget(editor, state, widget, data);
        }
    };

    const properties = (editor, state, widget) => {
        const name = widget.dataset.jpsPlot;
        const ratio =
            dimension(widget.dataset.jpsWidth, DEFAULT_WIDTH) / dimension(widget.dataset.jpsHeight, DEFAULT_HEIGHT);
        let updatingDimensions = false;
        editor.windowManager.open({
            title: t('properties') + ': ' + name,
            body: {
                type: 'panel',
                items: [
                    {type: 'input', name: 'alt', label: t('alt')},
                    {type: 'input', name: 'width', label: t('width')},
                    {type: 'input', name: 'height', label: t('height')},
                    {type: 'checkbox', name: 'keepRatio', label: t('keepratio')}
                ]
            },
            initialData: {
                alt: widget.dataset.jpsAlt || '',
                width: widget.dataset.jpsWidth || String(DEFAULT_WIDTH),
                height: widget.dataset.jpsHeight || String(DEFAULT_HEIGHT),
                keepRatio: true
            },
            buttons: [
                {type: 'cancel', text: t('cancel')},
                {type: 'submit', text: t('save'), primary: true}
            ],
            onChange: (api, event) => {
                if (updatingDimensions) {
                    return;
                }
                const values = api.getData();
                if (!values.keepRatio) {
                    return;
                }
                const source = event.name === 'keepRatio' ? 'width' : event.name;
                if (source !== 'width' && source !== 'height') {
                    return;
                }
                const size = dimension(values[source], 0);
                if (!size) {
                    return;
                }
                const target = source === 'width' ? 'height' : 'width';
                const calculated = Math.round(source === 'width' ? size / ratio : size * ratio);
                if (!dimension(calculated, 0)) {
                    return;
                }
                updatingDimensions = true;
                api.setData(Object.assign({}, values, {[target]: String(calculated)}));
                updatingDimensions = false;
            },
            onSubmit: (api) => {
                const values = api.getData();
                const width = dimension(values.width, 0);
                const height = dimension(values.height, 0);
                if (!width || !height) {
                    editor.windowManager.alert(t('invalidsize'));
                    return;
                }
                editor.undoManager.transact(() => {
                    widget.dataset.jpsAlt = values.alt.trim();
                    widget.setAttribute('aria-label', values.alt.trim() || name);
                    const control = widget.querySelector('.jps-inline-plot-control');
                    if (control) {
                        control.alt = values.alt.trim() || name;
                    }
                    setSize(widget, width, height);
                    editor.setDirty(true);
                });
                api.close();
                refresh(editor, state, true);
            }
        });
    };

    const schedule = (editor, state) => {
        window.clearTimeout(state.timer);
        state.timer = window.setTimeout(() => refresh(editor, state), 120);
    };

    const selectedWidget = (editor, key) => {
        const node = editor.selection.getNode();
        const inside = node && node.closest && node.closest('.' + WIDGET);
        if (inside) {
            return inside;
        }
        const range = editor.selection.getRng();
        if (!range || range.startContainer !== range.endContainer) {
            return null;
        }
        const parent = range.startContainer;
        let candidate;
        if (parent.nodeType === Node.TEXT_NODE) {
            if (
                !range.collapsed ||
                (key === 'Backspace' && range.startOffset !== 0) ||
                (key === 'Delete' && range.startOffset !== parent.length)
            ) {
                return null;
            }
            candidate = key === 'Backspace' ? parent.previousSibling : parent.nextSibling;
        } else {
            candidate = parent.childNodes[range.startOffset + (key === 'Backspace' ? -1 : 0)];
        }
        return candidate && candidate.nodeType === Node.ELEMENT_NODE && candidate.matches('.' + WIDGET)
            ? candidate
            : null;
    };

    const attach = (editor) => {
        if (!isQuestionEditor(editor) || editors.has(editor)) {
            return;
        }
        editors.add(editor);
        const state = {courseid: Number(attach.courseid), rendered: new Map(), data: null};
        const ready = () => {
            installStyles(editor);
            schedule(editor, state);
            // Moodle's image toolbar also appears for the transparent resize control. Its
            // image dialog would replace that control and break the plot preview.
            state.imageButtonHandler = (event) => {
                const button = event.target.closest && event.target.closest('[data-mce-name]');
                if (!button || window.tinymce?.activeEditor !== editor) {
                    return;
                }
                const action = button.getAttribute('data-mce-name');
                if (action !== 'tiny_media_image' && action !== 'image' && !alignments[action]) {
                    return;
                }
                const selected = editor.selection.getNode();
                const widget =
                    selected &&
                    selected.matches &&
                    selected.matches('.jps-inline-plot-control') &&
                    selected.closest('.' + WIDGET);
                if (!widget) {
                    return;
                }
                event.preventDefault();
                event.stopImmediatePropagation();
                if (alignments[action]) {
                    editor.undoManager.transact(() => {
                        widget.dataset.jpsAlign = alignments[action];
                        editor.setDirty(true);
                    });
                    editor.nodeChanged();
                } else {
                    properties(editor, state, widget);
                }
            };
            document.addEventListener('click', state.imageButtonHandler, true);
            // TinyMCE consumes image double-clicks before they reach the image node.
            // Listen in the editor iframe's capture phase to open plot properties.
            state.doubleClickHandler = (event) => {
                const control = event.target.closest && event.target.closest('.jps-inline-plot-control');
                const widget = control && control.closest('.' + WIDGET);
                if (!widget) {
                    return;
                }
                event.preventDefault();
                event.stopPropagation();
                properties(editor, state, widget);
            };
            editor.getWin().addEventListener('dblclick', state.doubleClickHandler, true);
            const field = contextField();
            if (field) {
                field.addEventListener('change', () => {
                    state.contextId = null;
                    state.data = null;
                    refresh(editor, state, true);
                });
            }
        };
        if (editor.initialized) {
            ready();
        } else {
            editor.once('init', ready);
        }
        editor.on('SetContent change', () => schedule(editor, state));
        editor.on('PreProcess', beforeSerialize);
        editor.on('GetContent', serialize);
        editor.on('click', (event) => {
            const widget = event.target.closest && event.target.closest('.' + WIDGET);
            const control = widget && widget.querySelector('.jps-inline-plot-control');
            if (control) {
                editor.selection.select(control);
                editor.nodeChanged();
            }
        });
        editor.on('ObjectResizeStart', (event) => {
            if (!event.target.matches || !event.target.matches('.jps-inline-plot-control')) {
                return;
            }
            // TinyMCE sizes the drag ghost with width/height attributes. Our 100% control CSS would
            // override those attributes, so give the ghost explicit pixel dimensions instead.
            const ghost = editor.getBody().querySelector('.jps-inline-plot-control.mce-clonedresizable');
            if (ghost) {
                ghost.style.width = ghost.getAttribute('width') + 'px';
                ghost.style.height = ghost.getAttribute('height') + 'px';
            }
        });
        editor.on('ObjectResized', (event) => {
            const control = event.target;
            if (!control.matches || !control.matches('.jps-inline-plot-control')) {
                return;
            }
            const widget = control.closest('.' + WIDGET);
            const width = dimension(Math.round(event.width), 0);
            const height = dimension(Math.round(event.height), 0);
            if (!widget || !width || !height) {
                return;
            }
            editor.undoManager.transact(() => {
                setSize(widget, width, height);
                // A deliberate drag uses the dimensions shown by TinyMCE, including when the plot
                // becomes wider than the editing area. The editor can then scroll horizontally.
                widget.style.maxWidth = 'none';
                control.style.width = '100%';
                control.style.height = '100%';
                editor.setDirty(true);
            });
            refresh(editor, state, true);
        });
        editor.on('keydown', (event) => {
            if (event.key === 'Enter') {
                const widget = selectedWidget(editor, 'Enter');
                if (!widget) {
                    return;
                }
                let paragraph = trailingCaretBlock(editor, widget);
                if (!paragraph) {
                    paragraph = createCaretParagraph(editor.getDoc());
                    let block = widget;
                    while (block.parentElement && block.parentElement !== editor.getBody()) {
                        block = block.parentElement;
                    }
                    block.insertAdjacentElement('afterend', paragraph);
                }
                event.preventDefault();
                editor.selection.setCursorLocation(paragraph, 0);
                editor.focus();
                return;
            }
            if (event.key !== 'Backspace' && event.key !== 'Delete') {
                return;
            }
            const widget = selectedWidget(editor, event.key);
            if (!widget) {
                return;
            }
            event.preventDefault();
            editor.undoManager.transact(() => {
                widget.remove();
                editor.setDirty(true);
            });
            removeDiscarded(state);
            editor.nodeChanged();
        });
        editor.on('remove', () => {
            window.clearTimeout(state.timer);
            if (state.imageButtonHandler) {
                document.removeEventListener('click', state.imageButtonHandler, true);
            }
            if (state.doubleClickHandler) {
                editor.getWin().removeEventListener('dblclick', state.doubleClickHandler, true);
            }
            for (const rendered of state.rendered.values()) {
                PlotRenderer.destroy(rendered.host, rendered.definition).catch((error) =>
                    window.console.warn('Plot cleanup failed.', error)
                );
            }
            state.rendered.clear();
        });
    };

    const readyTiny = async () => {
        const current = () => window.tinymce || window.tinyMCE;
        let tiny = current();
        if (tiny && typeof tiny.get === 'function') {
            return tiny;
        }
        try {
            tiny = await Loader.getTinyMCE();
        } catch (error) {
            window.console.warn('Unable to load TinyMCE for inline plots.', error);
        }
        if (tiny && typeof tiny.get === 'function') {
            return tiny;
        }
        for (let attempt = 0; attempt < 100; attempt++) {
            await new Promise((resolve) => window.setTimeout(resolve, 100));
            tiny = current();
            if (tiny && typeof tiny.get === 'function') {
                return tiny;
            }
        }
        throw new Error('TinyMCE did not become available for inline plots.');
    };

    const init = async (courseid) => {
        attach.courseid = Number(courseid);
        window.requirejs.config({
            paths: {
                d3: M.cfg.wwwroot + '/question/type/numericaljps/javascript/d3.min',
                math: M.cfg.wwwroot + '/question/type/numericaljps/javascript/math.min'
            }
        });
        const tiny = await readyTiny();
        tiny.on('AddEditor', (event) => attach(event.editor));
        tiny.get().forEach(attach);
    };

    return {init, serialize, beforeSerialize, ensureTrailingEditableBlock};
});
