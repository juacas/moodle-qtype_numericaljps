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
 * @module     qtype_numericaljps/jps/plotFullscreen
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/** Floating fullscreen control shared by plot renderers. */
define([], function () {
    'use strict';

    const websiteStrings = {
        en: {plotfullscreen: 'Fullscreen', plotrestore: 'Restore size'},
        es: {plotfullscreen: 'Pantalla completa', plotrestore: 'Restaurar tamaño'}
    };
    const text = (key) => {
        if (typeof M !== 'undefined' && M.util && typeof M.util.get_string === 'function') {
            return M.util.get_string('jpside_' + key, 'qtype_numericaljps');
        }
        const language = document.documentElement.lang === 'es' ? 'es' : 'en';
        return websiteStrings[language][key];
    };

    const controls = new WeakMap();

    /**
     * Attach a fullscreen button to a rendered plot.
     * @param {HTMLElement} container Plot container.
     * @param {Function} resize Callback to resize the plot.
     * @param {Function} position Callback to position the control.
     * @returns {Object} Fullscreen control handlers.
     */
    function attach(container, resize, position) {
        destroy(container);
        const saved = {};
        ['position', 'inset', 'width', 'height', 'zIndex', 'background', 'overflow'].forEach((key) => {
            saved[key] = container.style[key];
        });
        const computedPosition = window.getComputedStyle ? window.getComputedStyle(container).position : 'static';
        if (!container.style.position || computedPosition === 'static') {
            container.style.position = 'relative';
        }
        const restoreStyles = (keepAnchor) => {
            ['position', 'inset', 'width', 'height', 'zIndex', 'background', 'overflow'].forEach((key) => {
                container.style[key] = saved[key];
            });
            // Keep each plot as the containing block for its own floating button.
            if (keepAnchor && (!saved.position || computedPosition === 'static')) {
                container.style.position = 'relative';
            }
        };
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'jps-plot-fullscreen';
        Object.assign(button.style, {
            position: 'absolute',
            top: '8px',
            zIndex: '10000',
            width: '36px',
            height: '36px',
            border: '1px solid #687481',
            borderRadius: '4px',
            background: 'rgba(255, 255, 255, .94)',
            color: '#263747',
            cursor: 'pointer',
            fontSize: '22px',
            lineHeight: '1'
        });
        button.style[position === 'left' ? 'left' : 'right'] = '8px';
        let fallback = false;
        let expanded = false;
        let disposed = false;
        const notifyResize = (value) => {
            if (typeof resize === 'function') {
                const schedule = window.requestAnimationFrame || ((callback) => window.setTimeout(callback, 0));
                schedule(() => {
                    if (!disposed) {
                        resize(value);
                    }
                });
            }
        };
        const update = () => {
            if (disposed) {
                return;
            }
            const next = fallback || document.fullscreenElement === container;
            if (next !== expanded) {
                expanded = next;
                if (next) {
                    Object.assign(container.style, {
                        width: '100vw',
                        height: '100vh',
                        background: '#fff',
                        overflow: 'hidden'
                    });
                } else {
                    restoreStyles(true);
                }
                notifyResize(next);
            }
            button.textContent = next ? '❐' : '⛶';
            button.title = text(next ? 'plotrestore' : 'plotfullscreen');
            button.setAttribute('aria-label', button.title);
        };
        const restoreFallback = () => {
            fallback = false;
            update();
        };
        const enterFallback = () => {
            if (disposed) {
                return;
            }
            fallback = true;
            Object.assign(container.style, {position: 'fixed', inset: '0', zIndex: '2147483647'});
            update();
        };
        const onKeydown = (event) => {
            if (event.key === 'Escape' && (fallback || document.fullscreenElement === container)) {
                event.preventDefault();
                event.stopImmediatePropagation();
                if (fallback) {
                    restoreFallback();
                } else {
                    Promise.resolve(document.exitFullscreen()).catch(() => {});
                }
            }
        };
        const onWindowResize = () => {
            if (expanded) {
                notifyResize(true);
            }
        };
        button.addEventListener('click', () => {
            if (fallback) {
                restoreFallback();
            } else if (document.fullscreenElement === container) {
                Promise.resolve(document.exitFullscreen()).catch(() => {});
            } else if (typeof container.requestFullscreen === 'function') {
                try {
                    Promise.resolve(container.requestFullscreen()).then(update).catch(enterFallback);
                } catch (error) {
                    enterFallback();
                }
            } else {
                enterFallback();
            }
        });
        document.addEventListener('fullscreenchange', update);
        document.addEventListener('keydown', onKeydown, true);
        window.addEventListener('resize', onWindowResize);
        update();
        container.appendChild(button);
        const control = {
            destroy: () => {
                if (disposed) {
                    return;
                }
                disposed = true;
                document.removeEventListener('fullscreenchange', update);
                document.removeEventListener('keydown', onKeydown, true);
                window.removeEventListener('resize', onWindowResize);
                if (document.fullscreenElement === container && document.exitFullscreen) {
                    Promise.resolve(document.exitFullscreen()).catch(() => {});
                }
                restoreStyles(false);
                button.remove();
                controls.delete(container);
            }
        };
        controls.set(container, control);
        return control;
    }

    /**
     * Remove a plot's fullscreen control.
     * @param {HTMLElement} container Plot container.
     * @returns {void} No return value.
     */
    function destroy(container) {
        const control = controls.get(container);
        if (control) {
            control.destroy();
        }
    }

    return {attach, destroy};
});
