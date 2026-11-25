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
