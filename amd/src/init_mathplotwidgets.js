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
 * @module     qtype_numericaljps/init_mathplotwidgets
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
define(['qtype_numericaljps/jps/plotRenderer'], (PlotRenderer) => {
    'use strict';

    const WIDGET_MARK = '__jpsPlotWidget__';

    /**
     * Initialise plot containers. Legacy data-mathplotwidget markup is retained;
     * the plot definition selects the rendering engine (mathplot by default).
     */
    const init = () => {
        const nodes = document.querySelectorAll('[data-mathplotwidget], [data-jpsplot]');
        nodes.forEach((el) => {
            if (el[WIDGET_MARK]) {
                return;
            }

            const raw = el.getAttribute('data-jpsplot') || el.getAttribute('data-mathplotwidget');
            if (!raw) {
                return;
            }

            let definition;
            let functionScope = {};
            let functionDefinitions = [];
            try {
                definition = JSON.parse(decodeURIComponent(raw));
                const rawScope = el.getAttribute('data-jpsplotvars');
                if (rawScope) {
                    functionScope = JSON.parse(decodeURIComponent(rawScope));
                }
                const rawFunctions = el.getAttribute('data-jpsplotfunctions');
                if (rawFunctions) {
                    functionDefinitions = JSON.parse(decodeURIComponent(rawFunctions));
                }
            } catch (e) {
                return;
            }

            // Mark before asynchronous rendering to avoid duplicate initialisation.
            el[WIDGET_MARK] = {definition: definition, pending: true};
            PlotRenderer.render(el, definition || {}, functionScope, functionDefinitions)
                .then((widget) => {
                    el[WIDGET_MARK] = widget || {definition: definition};
                    return widget;
                })
                .catch((error) => {
                    el[WIDGET_MARK] = {definition: definition, error: error};
                    el.textContent = M.util.get_string(
                        'jpside_plotdisplayerror',
                        'qtype_numericaljps',
                        error.message || String(error)
                    );
                    window.console.error('Unable to render plot.', error);
                });
        });
    };

    return {init};
});
