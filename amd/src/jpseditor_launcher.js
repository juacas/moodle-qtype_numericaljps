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
 * Javascript module that launches the JPScript editor in a popup window and pass the result to parent.
 * It resides in a new window opened from the question editing form.
 * launch jpseditor with qtype_numericaljps/jpscriptIDE AMD module.
 * jspeditor if loaded in a div inside this window.
 * jspeditor receives a onExitCallback function that is called when the user saves and exits the editor.
 * This module listens for that call, receive the jpscontext data, saves it using
 * ajax call to qtype_numericaljps save_jpscontext method, and updates the select box in the parent window.
 * @module     qtype_numericaljps/jpseditor_launcher
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/**
 * Launches JPScript IDE inside this popup window and passes the resulting jpscontext to the parent.
 * - Mounts qtype_numericaljps/jpscriptIDE in a container div in this window.
 * - Provides an onExitCallback to receive the final jpscontext.
 * - Saves the context via AJAX (qtype_numericaljps_save_jpscontext).
 * - Updates the context selector in the parent (opener) and closes the popup.
 * @module qtype_numericaljps/jpseditor_launcher
 */
define(['core/ajax', 'core/notification', 'qtype_numericaljps/jps/jpscriptIDE', 'jquery'], (Ajax, Notification, IDE) => {
    'use strict';
    /* eslint-disable no-unused-vars */
    const el = (id) => document.getElementById(id);
    window.jpslauncher = this;
    let courseid = 0;
    // Guardar cierre accidental de la ventana (solo permitir cuando se sale vía onExit).
    const CLOSE_MESSAGE = 'Si cierras esta ventana perderás los cambios no guardados.';
    let canClose = false;
    const beforeUnloadHandler = (e) => {
        if (canClose) { return; }
        e.preventDefault();
        e.returnValue = CLOSE_MESSAGE;
        return CLOSE_MESSAGE;
    };
    const enableCloseGuard = () => window.addEventListener('beforeunload', beforeUnloadHandler);
    const disableCloseGuard = () => {
        canClose = true;
        window.removeEventListener('beforeunload', beforeUnloadHandler);
    };

    const updateParentSelector = (parentWin, ctx) => {
        if (!parentWin || parentWin.closed || !ctx) { return; }
        try {
            const $parent = parentWin.jQuery || parentWin.$;
            const select = $parent ? $parent('#id_jpscontextid') : parentWin.document.getElementById('id_jpscontextid');
            const hidden = $parent ? $parent('#id_jpscontextpayload') : parentWin.document.getElementById('id_jpscontextpayload');
            if (!select) { return; }

            const id = String(ctx.id || '');
            const label = `${ctx.name || 'Context'}${ctx.context_version ? ' (v' + ctx.context_version + ')' : ''}`;

            if ($parent) {
                let $opt = select.find(`option[value="${id}"]`);
                if (!$opt.length) {
                    select.append($parent('<option>', { value: id, text: label }));
                } else {
                    $opt.text(label);
                }
                select.val(id).trigger('change');
                if (hidden && hidden.length) { hidden.val(JSON.stringify(ctx)); }
            } else {
                let opt = select.querySelector(`option[value="${id}"]`);
                if (!opt) {
                    opt = parentWin.document.createElement('option');
                    opt.value = id;
                    opt.textContent = label;
                    select.appendChild(opt);
                } else {
                    opt.textContent = label;
                }
                select.value = id;
                if (hidden) { hidden.value = JSON.stringify(ctx); }
            }
        } catch (e) {
            // Ignore cross-origin or DOM issues.
        }
    };

    const saveContext = (ctx) => {
        const calls = Ajax.call([{
            methodname: 'qtype_numericaljps_save_jpscontext',
            args: { context: ctx, courseid: courseid }
        }]);
        return calls[0]
            .then((saved) => saved)
            .catch((err) => {
                window.console.log(err);
                throw err;
            });
    };

    const init = (dataholderid, controller, courseidparam) => {
        // Activa el guard de cierre al iniciar.
        enableCloseGuard();
        courseid = courseidparam;
        const dataholder = el(dataholderid);
        if (!dataholder || !dataholder.getAttribute('data-jpscontext')) {
            Notification.alert('Error', 'No se encontró el contexto inicial del editor JPScript.', '');
            return;
        }
        const data = dataholder.getAttribute('data-jpscontext');
        // Decode jpscontext data into UTF-8 string.
        const jpsContextparam = JSON.parse(decodeURIComponent(data));

        const jpscontext = jpsContextparam || {
            ctx_id: null,
            name: 'Nuevo contexto',
            context_version: 1,
            script: '',
            input_vars: {},
            output_vars: {},
            output_console: [],
            output_plots: []
        };
        /**
         * Save the context and update parent selector.
         * @param {*} finalCtx The context to save.
         * @param {*} exit Indicates if the editor should be closed after saving.
         */
        const onExit = (finalCtx, exit) => {
            if (!finalCtx || typeof finalCtx !== 'object') {
                saveContext(finalCtx)
                .then((savedCtx) => {
                    // Tell opener to update with the saved context.
                    window.applyContextResult(savedCtx);
                    // Desactiva el guard hasta nueva modificación.
                    disableCloseGuard();
                })
                .catch((err) => {
                    // Keep window open to allow retry.
                    // Notify the reason of the failure.
                    Notification.alert('Error', 'No se pudo guardar el contexto JPScript.'
                        + (err && err.message ? err.message : err), 'Cerrar');
                    });
            }
            if (exit) {
                window.close();
                return;
            }
        };

        try {
            IDE.init(jpscontext, controller);
            IDE.setExitCallback(onExit);
        } catch (e) {
            Notification.alert('Error', 'No se pudo iniciar el editor JPScript: ' + (e && e.message ? e.message : e), '');
        }
    };

    return { init };
});



