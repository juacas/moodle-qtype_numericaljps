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
 * @module     qtype_numericaljps/jps/plotRenderer
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
define([], function () {
    'use strict';

    const DEFAULT_ENGINE = 'mathplot';
    const renderers = {};

    const normalizeEngine = function (definition) {
        if (!definition || !definition.engine) {
            return DEFAULT_ENGINE;
        }
        return String(definition.engine).toLowerCase();
    };

    const registerRenderer = function (engine, renderer) {
        if (!engine || !renderer || typeof renderer.render !== 'function') {
            throw new Error('Invalid plot renderer registration.');
        }
        renderers[String(engine).toLowerCase()] = renderer;
    };

    const loadBuiltinRenderer = function (engine) {
        const modules = {
            mathplot: 'qtype_numericaljps/jps/mathPlotRenderer',
            plotly: 'qtype_numericaljps/jps/plotlyRenderer',
            iframe: 'qtype_numericaljps/jps/iframePlotRenderer'
        };
        const moduleName = modules[engine];
        if (!moduleName) {
            return Promise.reject(new Error('Unknown plot engine: ' + engine));
        }
        return new Promise(function (resolve, reject) {
            require([moduleName], function (renderer) {
                registerRenderer(engine, renderer);
                resolve(renderer);
            }, reject);
        });
    };

    const getRenderer = function (engine) {
        if (renderers[engine]) {
            return Promise.resolve(renderers[engine]);
        }
        return loadBuiltinRenderer(engine);
    };

    const render = async function (container, definition, functionScope, functionDefinitions) {
        if (!container) {
            throw new Error('Plot container is required.');
        }
        const engine = normalizeEngine(definition);
        const renderer = await getRenderer(engine);
        // Leave functionDefinitions undefined when the caller has no separate
        // list. Mathplot definitions may already carry their compiled JPScript
        // functions, and an artificial empty array would mask that fallback.
        return renderer.render(container, definition || {}, functionScope || {}, functionDefinitions);
    };

    const destroy = async function (container, definition) {
        if (!container) {
            return;
        }
        const engine = normalizeEngine(definition);
        const renderer = await getRenderer(engine);
        if (typeof renderer.destroy === 'function') {
            await renderer.destroy(container, definition || {});
            return;
        }
        container.innerHTML = '';
    };

    return {
        DEFAULT_ENGINE: DEFAULT_ENGINE,
        normalizeEngine: normalizeEngine,
        registerRenderer: registerRenderer,
        getRenderer: getRenderer,
        render: render,
        destroy: destroy
    };
});
