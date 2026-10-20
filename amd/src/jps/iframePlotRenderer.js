/** Render a web page as an external URL plot. */
define(['qtype_numericaljps/jps/plotFullscreen'], function(PlotFullscreen) {
    'use strict';

    const allowedProtocols = ['http:', 'https:'];
    const instances = new WeakMap();

    function aspectRatioFor(definition) {
        const value = String(definition && definition['aspect-ratio'] || '16:9').trim();
        const match = value.match(/^([0-9]+(?:\.[0-9]+)?)\s*[:/]\s*([0-9]+(?:\.[0-9]+)?)$/);
        if (!match || Number(match[1]) <= 0 || Number(match[2]) <= 0) {
            throw new Error('La proporción del plot iframe debe ser ancho:alto, por ejemplo 16:9.');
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
            throw new Error('Indica una URL para el plot iframe.');
        }
        let url;
        try {
            url = new URL(definition.url.trim(), document.baseURI);
        } catch (error) {
            throw new Error('La URL del plot iframe no es válida.');
        }
        if (!allowedProtocols.includes(url.protocol)) {
            throw new Error('El plot iframe solo admite URL HTTP o HTTPS.');
        }
        const params = definition.params || {};
        if (!params || typeof params !== 'object' || (Array.isArray(params) && params.length > 0)) {
            throw new Error('Los parámetros del plot iframe deben ser un objeto.');
        }
        Object.keys(params).forEach(key => {
            if (!key.trim()) { throw new Error('Los parámetros del plot iframe necesitan nombre.'); }
            const value = params[key];
            if (value === null || value === undefined) { return; }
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
            position: 'relative', width: '100%', height: 'auto', aspectRatio: aspectRatio.css,
            background: '#fff', margin: '0 auto'
        });
        const iframe = document.createElement('iframe');
        iframe.className = 'jps-iframe-plot';
        iframe.title = definition.title || definition.name || 'Plot externo';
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
        const requestedHeight = Number(definition.height) || 400;
        const maxHeight = Math.max(150, Math.min(2000, requestedHeight));
        const fit = expanded => {
            if (expanded) {
                const viewportWidth = window.innerWidth || container.clientWidth || 800;
                const viewportHeight = window.innerHeight || maxHeight;
                const width = Math.min(viewportWidth, viewportHeight * aspectRatio.value);
                const height = width / aspectRatio.value;
                Object.assign(iframe.style, {
                    position: 'absolute', inset: 'auto', left: '50%', top: '50%',
                    transform: 'translate(-50%, -50%)', width: width + 'px', height: height + 'px'
                });
                return;
            }
            Object.assign(iframe.style, {
                position: 'absolute', inset: '0', left: '0', top: '0', transform: '',
                width: '100%', height: '100%'
            });
            const availableWidth = container.clientWidth || container.getBoundingClientRect().width;
            if (availableWidth > 0) {
                const width = Math.min(availableWidth, maxHeight * aspectRatio.value);
                wrapper.style.width = width + 'px';
                wrapper.style.height = (width / aspectRatio.value) + 'px';
            } else {
                wrapper.style.width = '100%';
                wrapper.style.height = 'auto';
            }
        };
        fit(false);
        let resizeObserver = null;
        const onWindowResize = () => {
            if (document.fullscreenElement !== wrapper && wrapper.style.position !== 'fixed') { fit(false); }
        };
        if (typeof ResizeObserver !== 'undefined') {
            resizeObserver = new ResizeObserver(() => onWindowResize());
            resizeObserver.observe(container);
        } else {
            window.addEventListener('resize', onWindowResize);
        }
        PlotFullscreen.attach(wrapper, fit);
        const handle = {
            engine: 'iframe',
            instance: iframe,
            destroy: function() {
                if (instances.get(container) !== handle) { return; }
                PlotFullscreen.destroy(wrapper);
                if (resizeObserver) { resizeObserver.disconnect(); }
                window.removeEventListener('resize', onWindowResize);
                wrapper.remove();
                instances.delete(container);
            }
        };
        instances.set(container, handle);
        return handle;
    }

    /** Remove a rendered iframe and its fullscreen listener. */
    function destroy(container) {
        const current = instances.get(container);
        if (current) { current.destroy(); }
        else { container.replaceChildren(); }
    }

    return {render: render, urlFor: urlFor, aspectRatioFor: aspectRatioFor, destroy: destroy};
});
