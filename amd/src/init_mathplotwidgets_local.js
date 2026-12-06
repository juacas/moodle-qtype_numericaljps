define([], function () {
    'use strict';

    var configured = false;

    var ensureLocalPaths = function () {
        if (configured) {
            return;
        }
        configured = true;

        if (typeof require !== 'function' || !require.config) {
            return;
        }

        var wwwroot = window.M && M.cfg && M.cfg.wwwroot ? M.cfg.wwwroot : '';
        require.config({
            paths: {
                d3: wwwroot + '/question/type/numericaljps/javascript/d3.min',
                math: wwwroot + '/question/type/numericaljps/javascript/math.min'
            }
        });
    };

    var init = function () {
        ensureLocalPaths();
        require(['qtype_numericaljps/init_mathplotwidgets'], function (module) {
            if (module && typeof module.init === 'function') {
                module.init();
            }
        });
    };

    return {init: init, ensureLocalPaths: ensureLocalPaths};
});
