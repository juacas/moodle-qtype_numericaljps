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


define(['jquery', 'core/notification', 'core/ajax'], function ($, notification, Ajax) {
    'use strict';
    const el = (id) => document.getElementById(id);
    /**
     *
     * @param {*} url
     * @param {*} onResult
     * @returns
     */
    function openEditor(url, onResult) {
        const w = window.open(url, '_blank');
        if (!w) {
            notification.alert('Popup blocked', 'Allow popups to edit JPS context.', '');
            return;
        }
        w.applyContextResult = onResult;
    }
    /**
     * Bind to buttons and selector to open the JPS editor and handle context selection.
     * @param {string} buttonid id of dom element of the editor open button
     * @param {string} selectid id of dom element of the context selector
     * @param {string} hiddenid id of dom element of the hidden input for context data
     * @param {string} newbtnid id of dom element of the new context button
     * @param {string} deletebtnid id of dom element of the delete context button.
     * @param {number} courseid id of the course where contexts are managed
     */
    function init(buttonid, selectid, hiddenid, newbtnid, deletebtnid, courseid) {
        const editorBtn = el(buttonid);
        const selectEl = el(selectid);
        const newBtn = el(newbtnid);
        const delBtn = el(deletebtnid);
        const editorUrl = editorBtn ? editorBtn.getAttribute('data-editor-url') : null;
        /**
         * Fill the selector and hidden input with the given context data.
         * @param {*} ctx
         * @returns
         */
        function applyResult(ctx) {
            if (!ctx || typeof ctx !== 'object' || !ctx.ctx_id) { return; }
            const hiddenEl = $('#' + hiddenid);
            if (!selectEl) { return; }

            const id = String(ctx.ctx_id || '');
            const label = `${ctx.name || 'Context'}${ctx.context_version ? ' (v' + ctx.context_version + ')' : ''}`;

            let $opt = selectEl.querySelector(`option[value="${id}"]`);
            if ($opt === null) {
                let $option = document.createElement('option');
                $option.value = id;
                $option.text = label;
                selectEl.add($option);
            } else {
                $opt.text = label;
            }
            selectEl.value = id;
            if (hiddenEl !== null) {
                hiddenEl.value = JSON.stringify(ctx);
            }

        }
        applyResult(null); // Inicializa el hidden input.
        // Open editor on button click.
        if (editorBtn && editorUrl) {
            //   editorBtn.addEventListener('click', () => openEditor(editorUrl));
            editorBtn.onclick = function (e) {
                e.preventDefault();
                const url = $(this).data('editor-url');
                // Add cjpscontextid to url.
                const contextid = selectEl.value;
                if (contextid) {
                    const openEditorUrl = new URL(url, window.location.origin);
                    openEditorUrl.searchParams.set('jpscontextid', contextid);
                    openEditor(openEditorUrl.toString(), applyResult);
                } else {
                    notification.alert('Aviso', 'Seleccione un JPScript para editar.', 'OK');
                }
            };
        }
        // New button acts like selecting "new" and opens editor.
        if (newBtn) {
            newBtn.onclick = function (e) {
                e.preventDefault();
                const url = $(this).data('editor-url');
                const openEditorUrl = new URL(url, window.location.origin);
                openEditorUrl.searchParams.set('jpscontextid', 'new');
                openEditor(openEditorUrl.toString(), applyResult);
            };
        }

        // Delete button with confirmation + AJAX call.
        if (delBtn) {
            delBtn.onclick = function (e) {
                e.preventDefault();
                let ctxid = selectEl ? selectEl.value : null;
                doDelete(ctxid, courseid);
            };
        }
        /**
         * Delete the given context via AJAX call and update the selector.
         * @param {*} contextId
         * @param {*} courseid
         * @returns
         */
        function doDelete(contextId, courseid) {
            if (!contextId || contextId === 'new') {
                notification.alert('Aviso', 'Seleccione un script existente para borrar.', 'OK');
                return;
            }
            const ok = window.confirm('¿Seguro que quieres borrar este script? Esta acción no se puede deshacer.');
            if (!ok) { return; }

            const calls = Ajax.call([{
                methodname: 'qtype_numericaljps_delete_jpscontext', // Implementar servicio en server-side.
                args: { id: String(contextId), courseid: courseid }
            }]);

            calls[0].then(() => {
                // Remove option from selector.
                const sel = el(selectid);
                if (sel) {
                    const opt = sel.querySelector(`option[value="${contextId}"]`);
                    if (opt) { opt.remove(); }
                }
                // Clear payload.
                const hidden = el(hiddenid);
                if (hidden && hidden.value === contextId) {
                    hidden.value = '';
                }
                notification.addNotification({ message: 'Script borrado', type: 'success' });
            }).catch((err) => {
                notification.alert( 'Error', err.message || err, 'OK' );
            });
        }

    }


    return {
        init: init
    };
});