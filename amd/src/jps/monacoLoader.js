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
 * @module     qtype_numericaljps/jps/monacoLoader
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/** Shared loader for the vendored Monaco AMD distribution. */
define([], function () {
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
                script.src =
                    M.cfg.wwwroot + '/question/type/numericaljps/javascript/dompurify/purify.min.js?ver=3.4.18';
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
            }).catch((error) => {
                dompurifyPromise = null;
                throw error;
            });
        }
        return dompurifyPromise;
    }

    /** Load Monaco once and expose its public browser API. */
    async function load() {
        await loadDomPurify();
        if (window.monaco && window.monaco.editor) {
            window.__monaco_ready__ = true;
            return window.monaco;
        }
        if (!monacoPromise) {
            if (!window.requirejs || !window.requirejs.config) {
                throw new Error('Moodle RequireJS is unavailable');
            }
            const base = M.cfg.wwwroot + '/question/type/numericaljps/javascript/monaco/vs';
            window.requirejs.config({paths: {vs: base}});
            monacoPromise = new Promise((resolve, reject) => {
                window.requirejs(
                    ['vs/editor/editor.main'],
                    () => {
                        if (window.monaco && window.monaco.editor) {
                            window.__monaco_ready__ = true;
                            resolve(window.monaco);
                        } else {
                            reject(new Error('Monaco editor API is unavailable'));
                        }
                    },
                    reject
                );
            }).catch((error) => {
                monacoPromise = null;
                throw error;
            });
        }
        return monacoPromise;
    }

    return {load};
});
