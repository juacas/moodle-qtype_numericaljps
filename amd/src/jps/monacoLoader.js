/** Shared loader for the vendored Monaco AMD distribution. */
define([], function() {
    'use strict';

    let monacoPromise;

    /** Load Monaco once and expose its public browser API. */
    function load() {
        if (window.monaco && window.monaco.editor) {
            window.__monaco_ready__ = true;
            return Promise.resolve(window.monaco);
        }
        if (!monacoPromise) {
            if (!window.requirejs || !window.requirejs.config) {
                return Promise.reject(new Error('Moodle RequireJS is unavailable'));
            }
            const base = M.cfg.wwwroot + '/question/type/numericaljps/javascript/monaco/vs';
            window.requirejs.config({paths: {vs: base}});
            monacoPromise = new Promise((resolve, reject) => {
                window.requirejs(['vs/editor/editor.main'], () => {
                    if (window.monaco && window.monaco.editor) {
                        window.__monaco_ready__ = true;
                        resolve(window.monaco);
                    } else {
                        reject(new Error('Monaco editor API is unavailable'));
                    }
                }, reject);
            }).catch(error => {
                monacoPromise = null;
                throw error;
            });
        }
        return monacoPromise;
    }

    return {load};
});
