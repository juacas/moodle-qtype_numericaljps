define(['qtype_numericaljps/jps/plotlyRuntime'], function (PlotlyRuntime) {
    'use strict';

    const text = (key, params) => M.util.get_string('jpside_' + key, 'qtype_numericaljps', params);

    let loadPromise = null;

    const loadBundle = async function () {
        // The Webpack bundle externalizes plotly.js/dist/plotly as JPSPlotlyRuntime.
        // Ensure the runtime exists before executing the bundle, including the case
        // where a newly inserted Plotly definition is edited before the first Run.
        await PlotlyRuntime.load();

        if (window.JPSPlotlyChartEditor) {
            return window.JPSPlotlyChartEditor;
        }
        if (loadPromise) {
            return loadPromise;
        }

        loadPromise = new Promise(function (resolve, reject) {
            const wwwroot = window.M && M.cfg && M.cfg.wwwroot ? M.cfg.wwwroot : '';
            const url = wwwroot + '/question/type/numericaljps/javascript/plotly-chart-editor.bundle.js';
            let script = document.querySelector('script[data-jps-plotly-chart-editor="1"]');

            const finish = function () {
                if (window.JPSPlotlyChartEditor) {
                    resolve(window.JPSPlotlyChartEditor);
                    return;
                }
                loadPromise = null;
                reject(new Error(text('plotadaptermissingapi')));
            };

            if (script) {
                if (script.dataset.loaded === '1') {
                    finish();
                    return;
                }
                script.addEventListener('load', finish, {once: true});
                script.addEventListener(
                    'error',
                    function () {
                        loadPromise = null;
                        reject(new Error(text('plotadapterloadfailed')));
                    },
                    {once: true}
                );
                return;
            }

            script = document.createElement('script');
            script.src = url;
            script.async = true;
            script.dataset.jpsPlotlyChartEditor = '1';
            script.addEventListener(
                'load',
                function () {
                    script.dataset.loaded = '1';
                    finish();
                },
                {once: true}
            );
            script.addEventListener(
                'error',
                function () {
                    loadPromise = null;
                    reject(new Error(text('plotadapterloadurlfailed', url)));
                },
                {once: true}
            );
            document.head.appendChild(script);
        });

        return loadPromise;
    };

    const open = async function (definition, onApply, editorOptions) {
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
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '.5rem',
            padding: '.5rem',
            borderBottom: '1px solid #ddd'
        });

        const title = document.createElement('strong');
        title.textContent = text('plotlyeditortitle', (definition && definition.name) || '');

        const actions = document.createElement('div');
        Object.assign(actions.style, {display: 'flex', gap: '.5rem'});

        const cancel = document.createElement('button');
        cancel.type = 'button';
        cancel.textContent = text('cancel');
        cancel.className = 'btn btn-outline-secondary';
        const apply = document.createElement('button');
        apply.type = 'button';
        apply.textContent = text('apply');
        apply.className = 'btn btn-primary';

        const host = document.createElement('div');
        Object.assign(host.style, {flex: '1 1 auto', minHeight: '0', overflow: 'hidden'});

        actions.append(cancel, apply);
        toolbar.append(title, actions);
        dialog.append(toolbar, host);
        overlay.appendChild(dialog);
        document.body.appendChild(overlay);

        let currentFigure = JSON.parse(
            JSON.stringify(Object.assign({data: [], layout: {}, config: {}, frames: []}, definition.figure || {}))
        );
        const mounted = editorApi.mount(
            host,
            currentFigure,
            function (nextFigure) {
                currentFigure = nextFigure;
            },
            editorOptions || {}
        );

        const close = function () {
            if (mounted && typeof mounted.destroy === 'function') {
                mounted.destroy();
            }
            document.removeEventListener('keydown', onKeyDown);
            overlay.remove();
        };

        const onKeyDown = function (event) {
            if (event.key === 'Escape') {
                event.preventDefault();
                close();
            }
        };
        document.addEventListener('keydown', onKeyDown);

        cancel.onclick = close;
        apply.onclick = function () {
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
