define([], function() {
    'use strict';

    var configured = false;

    var ensureLocalPaths = function() {
        if (configured) {
            return;
        }
        configured = true;

        if (typeof require !== 'function' || !require.config) {
            return;
        }

        var wwwroot = (window.M && M.cfg && M.cfg.wwwroot) ? M.cfg.wwwroot : '';
        require.config({
            paths: {
                d3: wwwroot + '/question/type/numericaljps/javascript/d3.min',
                math: wwwroot + '/question/type/numericaljps/javascript/math.min',
                // react-chart-editor 0.46.1 requires plotly.js < 3. Keep the runtime on the same major
                // for the prototype. This CDN path is intentionally pinned; vendor locally before release.
                plotly: 'https://cdn.plot.ly/plotly-2.27.0.min'
            },
            shim: {
                // The Plotly CDN bundle exposes window.Plotly instead of an AMD define().
                // RequireJS therefore needs an explicit shim to return that global.
                plotly: {
                    exports: 'Plotly'
                }
            }
        });
    };

    var init = function() {
        ensureLocalPaths();
        require(['qtype_numericaljps/init_mathplotwidgets'], function(module) {
            if (module && typeof module.init === 'function') {
                module.init();
            }
        });
    };

    return { init: init, ensureLocalPaths: ensureLocalPaths };
});
