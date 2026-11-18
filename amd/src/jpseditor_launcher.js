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
 * Javascript module that launches the JPScript editor in a popup window and pass the result back to parent.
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
define(['core/ajax', 'core/notification', 'qtype_numericaljps/jps/jpscriptIDE', 'jquery',
    'qtype_numericaljps/jps/monacoLoader'], (Ajax, Notification, IDE, $, MonacoLoader) => {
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
    /**
     * Saves the given jpscontext via AJAX call.
     * @param {*} ctx
     * @returns
     */
    async function saveContext(ctx) {
        const calls = Ajax.call([{
            methodname: 'qtype_numericaljps_save_jpscontext',
        args: { context: ctx.toJSON(), courseid: courseid }
        }]);
        window.console.log('Saving JPScript context via AJAX...', ctx);
        return calls[0]
            .then((saved) => JSON.parse(saved))
            .catch((err) => {
                window.console.log(err);
                throw err;
            });
    }
    /**
     * Runner function to execute the scripts.
     * runnerFunction is provided to run the JPScript context.
     *  Input: jpscontext with script and input_vars.
     *  Output: jpscontext with output_vars, output_console, output_plots updated.
     *  On error:
     *  {
     *    'terminated' => true,
     *    'reason' => 'Exception',
     *    'error' => $e->getMessage(),
     *    'type' => get_class($e),
     *  }
     * @param {jpscontext} jpscontext jpscontext to run.
     * @returns {Promise} Promise that resolves when the context
     */
    async function runJPScript(jpscontext) {
        const calls = Ajax.call([{
            methodname: 'qtype_numericaljps_run_jpscontext',
            args: { context: jpscontext.toJSON(), courseid: courseid }
        }]);
        window.console.log('Running JPScript via AJAX...', jpscontext);
        return calls[0].then((resultjson) => {
                window.console.log('JPScript run completed.', resultjson);
                const ctx = JSON.parse(resultjson);
                return ctx;
            });
    }
    /**
     * Initializes the JPScript editor in this window.
     * @param {string} dataholderid The id of the div holding the initial jpscontext data.
     * @param {string} controller The URL of the executor endpoint. .
     * @param {number} courseidparam The course id where this is running.
     */
    const init = (dataholderid, controller, courseidparam) => {
        courseid = courseidparam;
        const dataholder = el(dataholderid);
        if (!dataholder || !dataholder.getAttribute('data-jpscontext')) {
            Notification.alert('Error', 'No se encontró el contexto inicial del editor JPScript.', '');
            return;
        }
        const jpsContextData = dataholder.getAttribute('data-jpscontext');
        // Decode jpscontext data into UTF-8 string.
        const jpsContextparam = JSON.parse(decodeURIComponent(jpsContextData));
        const jpscontext = jpsContextparam || {
            ctx_id: null,
            name: 'Nuevo contexto',
            context_version: 1,
            script: '',
            input_vars: {},
            files: {},
            output_vars: {},
            output_console: [],
            output_plots: []
        };
        /**
         * Save the context and update parent selector.
         * @param {jpscontext} finalCtx The context to save.
         * @param {*} action The action that triggered the callback (save, exit, dirty).
         *
         */
        const IDEcallback = (finalCtx, action) => {
            const exit = (action === 'exit');
            const save = (action === 'save');
            const dirty = (action === 'dirty');
            if (dirty) {
                window.console.log('JPScript context modified.', finalCtx);
                enableCloseGuard();
            }
            if (save) {
                window.console.log('Saving JPScript context...', finalCtx);
                if (finalCtx !== null && typeof finalCtx === 'object') {
                    IDE.showToast('Guardando JPScript...', 'info', 1000);

                    return saveContext(finalCtx)
                    .then(async(savedCtx) => {
                        const warning = el('contextSharedWarningIcon');
                        if (warning) {
                            warning.title = savedCtx.sharedwarning || '';
                            warning.setAttribute('aria-label', savedCtx.sharedwarning || '');
                            warning.hidden = !savedCtx.sharedwarning;
                        }
                        // Tell opener to update with the saved context.
                        try {
                            if (typeof window.applyContextResult !== 'function') {
                                throw new Error('No se encontró la función de actualización de la ventana de origen.');
                            }
                            await window.applyContextResult(savedCtx);
                        } catch (error) {
                            window.console.warn('JPScript guardado; no se pudo actualizar la ventana de origen.', error);
                            Notification.alert('Advertencia', 'El contexto JPScript se guardó, pero no se pudo actualizar '
                                + 'la ventana de origen. Recárgala para ver los cambios.', 'Cerrar');
                        }
                        // Desactiva el guard hasta nueva modificación.
                        disableCloseGuard();
                        IDE.showToast('JPScript guardado.', 'success', 1000);
                        return savedCtx;
                    })
                    .catch((err) => {
                        // Keep window open to allow retry.
                        window.console.log('JPScript context modified.', finalCtx);

                        // Notify the reason of the failure.
                        Notification.alert('Error', 'No se pudo guardar el contexto JPScript.'
                            + (err && err.message ? err.message : err), 'Cerrar');
                        throw err;
                        });

                        // throw new Error('Save failed');
                } else {
                    Notification.alert('Error', 'No se pudo guardar el contexto JPScript. Datos inválidos.', 'Cerrar');
                }

            }
            if (exit) {
                disableCloseGuard();
                IDE.showToast('JPScript guardando.', 'info', 1000);
                window.close();
                return;
            }
        };

        return MonacoLoader.load().then(() => {
            IDE.init(jpscontext, runJPScript, IDEcallback);
        }).catch(e => {
            Notification.alert('Error', 'No se pudo iniciar el editor JPScript: ' +
                (e && e.message ? e.message : e), '');
            throw e;
        });
    };

    return { init };
});



