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
 * @module     qtype_numericaljps/jps/iframePlotRenderer
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/** Render a web page as an external URL plot. */
define(['qtype_numericaljps/jps/plotFullscreen'], function (PlotFullscreen) {
    'use strict';

    const allowedProtocols = ['http:', 'https:'];
    const instances = new WeakMap();
    const websiteStrings = {
        en: {
            externalplot: 'External plot',
            iframeparamname: 'Each iframe plot parameter needs a name.',
            iframeparamsobject: 'The iframe plot parameters must be an object.',
            iframeprotocolinvalid: 'The iframe plot only supports HTTP or HTTPS URLs.',
            iframeratioinvalid: 'The iframe plot aspect ratio must be width:height, for example 16:9.',
            iframeurlinvalid: 'The iframe plot URL is invalid.',
            iframeurlrequired: 'Enter a URL for the iframe plot.'
        },
        es: {
            externalplot: 'Plot externo',
            iframeparamname: 'Cada parámetro del plot iframe necesita un nombre.',
            iframeparamsobject: 'Los parámetros del plot iframe deben ser un objeto.',
            iframeprotocolinvalid: 'El plot iframe solo admite URL HTTP o HTTPS.',
            iframeratioinvalid: 'La proporción del plot iframe debe ser ancho:alto, por ejemplo 16:9.',
            iframeurlinvalid: 'La URL del plot iframe no es válida.',
            iframeurlrequired: 'Indica una URL para el plot iframe.'
        }
    };
    const text = (key, params) => {
        if (typeof M !== 'undefined' && M.util && typeof M.util.get_string === 'function') {
            return M.util.get_string('jpside_' + key, 'qtype_numericaljps', params);
        }
        const language = document.documentElement.lang === 'es' ? 'es' : 'en';
        return websiteStrings[language][key];
    };

    /**
     * @param {Object} definition Plot definition.
     */
    function aspectRatioFor(definition) {
        const value = String((definition && definition['aspect-ratio']) || '16:9').trim();
        const match = value.match(/^([0-9]+(?:\.[0-9]+)?)\s*[:/]\s*([0-9]+(?:\.[0-9]+)?)$/);
        if (!match || Number(match[1]) <= 0 || Number(match[2]) <= 0) {
            throw new Error(text('iframeratioinvalid'));
        }
        return {css: match[1] + ' / ' + match[2], value: Number(match[1]) / Number(match[2])};
    }

    /**
     * Compose the final iframe URL from a materialized definition.
     * @param {Object} definition Plot definition.
     * @returns {string} URL including encoded query parameters.
     */
    function urlFor(definition) {
        if (typeof definition.url !== 'string' || !definition.url.trim()) {
            throw new Error(text('iframeurlrequired'));
        }
        let url;
        try {
            url = new URL(definition.url.trim(), document.baseURI);
        } catch (error) {
            throw new Error(text('iframeurlinvalid'));
        }
        if (!allowedProtocols.includes(url.protocol)) {
            throw new Error(text('iframeprotocolinvalid'));
        }
        const params = definition.params || {};
        if (!params || typeof params !== 'object' || (Array.isArray(params) && params.length > 0)) {
            throw new Error(text('iframeparamsobject'));
        }
        Object.keys(params).forEach((key) => {
            if (!key.trim()) {
                throw new Error(text('iframeparamname'));
            }
            const value = params[key];
            if (value === null || value === undefined) {
                return;
            }
            url.searchParams.set(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
        });
        return url.href;
    }

    /**
     * Insert a sandboxed iframe into the plot container.
     * @param {HTMLElement} container Plot container.
     * @param {Object} definition Materialized plot definition.
     * @returns {Object} Rendered plot handle.
     */
    function render(container, definition) {
        const src = urlFor(definition || {});
        const aspectRatio = aspectRatioFor(definition || {});
        destroy(container);
        const wrapper = document.createElement('div');
        wrapper.className = 'jps-iframe-plot-wrapper';
        Object.assign(wrapper.style, {
            position: 'relative',
            width: '100%',
            height: 'auto',
            aspectRatio: aspectRatio.css,
            background: '#fff',
            margin: '0 auto'
        });
        const iframe = document.createElement('iframe');
        iframe.className = 'jps-iframe-plot';
        iframe.title = definition.title || definition.name || text('externalplot');
        iframe.loading = 'lazy';
        iframe.referrerPolicy = 'no-referrer';
        iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
        Object.assign(iframe.style, {position: 'absolute', inset: '0', width: '100%', height: '100%'});
        iframe.style.border = '0';
        iframe.style.display = 'block';
        iframe.src = src;
        wrapper.appendChild(iframe);
        container.style.height = 'auto';
        container.replaceChildren(wrapper);
        const fit = (expanded) => {
            if (expanded) {
                Object.assign(iframe.style, {
                    position: 'absolute',
                    inset: '0',
                    left: '0',
                    top: '0',
                    transform: '',
                    width: '100%',
                    height: '100%'
                });
                return;
            }
            Object.assign(iframe.style, {
                position: 'absolute',
                inset: '0',
                left: '0',
                top: '0',
                transform: '',
                width: '100%',
                height: '100%'
            });
            wrapper.style.width = '100%';
            wrapper.style.height = 'auto';
        };
        fit(false);
        PlotFullscreen.attach(wrapper, fit);
        const handle = {
            engine: 'iframe',
            instance: iframe,
            destroy: function () {
                if (instances.get(container) !== handle) {
                    return;
                }
                PlotFullscreen.destroy(wrapper);
                wrapper.remove();
                instances.delete(container);
            }
        };
        instances.set(container, handle);
        return handle;
    }

    /**
     * Remove a rendered iframe and its fullscreen listener.
     * @param {HTMLElement} container Plot container.
     * @returns {void} No return value.
     */
    function destroy(container) {
        const current = instances.get(container);
        if (current) {
            current.destroy();
        } else {
            container.replaceChildren();
        }
    }

    return {render: render, urlFor: urlFor, aspectRatioFor: aspectRatioFor, destroy: destroy};
});
