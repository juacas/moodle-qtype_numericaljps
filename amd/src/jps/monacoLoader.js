/** Shared loader for the vendored Monaco AMD distribution. */
define([], function() {
    'use strict';

    let monacoPromise;
    let dompurifyPromise;

    /** Load the patched, shared DOMPurify dependency before Monaco initializes. */
    function loadDomPurify() {
        if (window.DOMPurify && window.DOMPurify.version === '3.4.18') {
            return Promise.resolve(window.DOMPurify);
        }
        if (!dompurifyPromise) {
            dompurifyPromise = new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = M.cfg.wwwroot + '/question/type/numericaljps/javascript/dompurify/purify.min.js?ver=3.4.18';
                script.async = true;
                script.onload = () => {
                    if (window.DOMPurify && window.DOMPurify.version === '3.4.18') {
                        resolve(window.DOMPurify);
                    } else {
                        reject(new Error('DOMPurify 3.4.18 is unavailable'));
                    }
                };
                script.onerror = () => reject(new Error('Unable to load DOMPurify 3.4.18'));
                document.head.appendChild(script);
            }).catch(error => {
                dompurifyPromise = null;
                throw error;
            });
        }
        return dompurifyPromise;
    }

    /** Load Monaco once and expose its public browser API. */
    function load() {
        return loadDomPurify().then(() => {
            if (window.monaco && window.monaco.editor) {
                window.__monaco_ready__ = true;
                return window.monaco;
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
        });
    }

    return {load};
});
