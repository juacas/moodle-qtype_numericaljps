define([], function() {
    'use strict';

    let loadPromise = null;

    const loadBundle = function() {
        if (window.JPSPlotlyChartEditor) {
            return Promise.resolve(window.JPSPlotlyChartEditor);
        }
        if (loadPromise) {
            return loadPromise;
        }

        loadPromise = new Promise(function(resolve, reject) {
            const wwwroot = (window.M && M.cfg && M.cfg.wwwroot) ? M.cfg.wwwroot : '';
            const script = document.createElement('script');
            script.src = wwwroot + '/question/type/numericaljps/javascript/plotly-chart-editor.bundle.js';
            script.async = true;
            script.onload = function() {
                if (window.JPSPlotlyChartEditor) {
                    resolve(window.JPSPlotlyChartEditor);
                } else {
                    reject(new Error('Plotly chart editor bundle loaded without global API.'));
                }
            };
            script.onerror = function() {
                reject(new Error('Unable to load Plotly chart editor prototype bundle.'));
            };
            document.head.appendChild(script);
        });
        return loadPromise;
    };

    const open = async function(definition, onApply) {
        const editorApi = await loadBundle();
        const overlay = document.createElement('div');
        overlay.className = 'jps-plotly-editor-overlay';
        Object.assign(overlay.style, {
            position: 'fixed',
            inset: '0',
            zIndex: '10000',
            background: 'rgba(0,0,0,.45)',
            display: 'flex',
            alignItems: 'stretch',
            justifyContent: 'center',
            padding: '2rem'
        });

        const dialog = document.createElement('div');
        Object.assign(dialog.style, {
            background: '#fff',
            color: '#111',
            width: 'min(1400px, 96vw)',
            height: '90vh',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 8px 30px rgba(0,0,0,.35)'
        });

        const toolbar = document.createElement('div');
        Object.assign(toolbar.style, {
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '.5rem',
            padding: '.5rem',
            borderBottom: '1px solid #ddd'
        });

        const cancel = document.createElement('button');
        cancel.type = 'button';
        cancel.textContent = 'Cancel';
        const apply = document.createElement('button');
        apply.type = 'button';
        apply.textContent = 'Apply';
        apply.className = 'btn btn-primary';

        const host = document.createElement('div');
        Object.assign(host.style, {flex: '1 1 auto', minHeight: '0', overflow: 'hidden'});

        toolbar.append(cancel, apply);
        dialog.append(toolbar, host);
        overlay.appendChild(dialog);
        document.body.appendChild(overlay);

        let currentFigure = Object.assign({data: [], layout: {}, config: {}}, definition.figure || {});
        const mounted = editorApi.mount(host, currentFigure, function(nextFigure) {
            currentFigure = nextFigure;
        });

        const close = function() {
            if (mounted && typeof mounted.destroy === 'function') {
                mounted.destroy();
            }
            overlay.remove();
        };

        cancel.onclick = close;
        apply.onclick = function() {
            if (typeof onApply === 'function') {
                onApply(currentFigure);
            }
            close();
        };

        return {close: close};
    };

    return {
        loadBundle: loadBundle,
        open: open
    };
});
