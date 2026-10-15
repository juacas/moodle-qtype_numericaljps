define([
    'qtype_numericaljps/jps/plotSourceEditor',
    'qtype_numericaljps/jps/plotlyChartEditorAdapter'
], function(SourceEditor, ChartEditor) {
    'use strict';

    let initialized = false;
    let loadedPlotName = null;
    const resolvedPlots = new Map();

    function getModel() {
        if (!window.monaco || !monaco.editor || typeof monaco.editor.getModels !== 'function') {
            throw new Error('Monaco editor is not available.');
        }
        const models = monaco.editor.getModels();
        if (!models.length) {
            throw new Error('JPScript Monaco model is not available.');
        }
        return models[0];
    }

    function replaceModelText(nextText) {
        const model = getModel();
        const fullRange = model.getFullModelRange();
        model.pushEditOperations([], [{range: fullRange, text: nextText}], function() { return null; });
    }

    function getSource() {
        return getModel().getValue();
    }

    function normalizeEngine(value) {
        const engine = String(value || '').trim().toLowerCase();
        return engine === 'mathplot' ? 'mathplot' : engine === 'plotly' ? 'plotly' : null;
    }

    function getPlotlySourceItems() {
        return SourceEditor.locateItems(getSource()).filter(function(item) {
            return item.name && item.engine === 'plotly';
        });
    }

    function refreshPlotSelect(items) {
        const select = document.getElementById('plotSelect');
        if (!select) { return items || []; }
        const plotItems = items || getPlotlySourceItems();
        const preferred = loadedPlotName || select.value;

        select.innerHTML = '';
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = plotItems.length ? 'Select Plotly…' : 'No Plotly';
        select.appendChild(placeholder);

        plotItems.forEach(function(item) {
            const option = document.createElement('option');
            option.value = item.name;
            option.textContent = item.name;
            select.appendChild(option);
        });

        select.disabled = plotItems.length === 0;
        if (preferred && plotItems.some(function(item) { return item.name === preferred; })) {
            select.value = preferred;
        } else if (plotItems.length === 1) {
            select.value = plotItems[0].name;
        }
        return plotItems;
    }

    function updateButtons() {
        const loadButton = document.getElementById('loadPlotBtn');
        const editButton = document.getElementById('editPlotBtn');
        const select = document.getElementById('plotSelect');
        if (loadButton) {
            loadButton.title = loadedPlotName
                ? 'Loaded Plotly definition: ' + loadedPlotName + '. Click to reload the selected plot.'
                : 'Load selected Plotly configuration from plotdefs';
        }
        if (editButton) {
            editButton.disabled = !loadedPlotName;
            editButton.title = loadedPlotName
                ? 'Edit "' + loadedPlotName + '" in Chart Editor'
                : 'Load a Plotly configuration first';
        }
        if (select && loadedPlotName && Array.from(select.options).some(function(option) {
            return option.value === loadedPlotName;
        })) {
            select.value = loadedPlotName;
        }
    }

    function askEngine() {
        const answer = window.prompt('Plot type: "mathplot" or "plotly"', 'plotly');
        if (answer === null) { return null; }
        const engine = normalizeEngine(answer);
        if (!engine) {
            window.alert('Unknown plot type. Use "mathplot" or "plotly".');
            return null;
        }
        return engine;
    }

    function askName(source, engine) {
        const suggested = SourceEditor.insertPlot(source, engine).name;
        const answer = window.prompt('Plot name (must be unique):', suggested);
        if (answer === null) { return null; }
        const name = answer.trim();
        if (!name) {
            window.alert('Plot name cannot be empty.');
            return null;
        }
        const duplicate = SourceEditor.locateItems(source).some(item => item.name === name);
        if (duplicate) {
            window.alert('A plot named "' + name + '" already exists.');
            return null;
        }
        return name;
    }

    function choosePlotlyName(items) {
        const plotItems = refreshPlotSelect(items);
        if (!plotItems.length) {
            window.alert('No named Plotly definitions found in plotdefs.');
            return null;
        }
        const select = document.getElementById('plotSelect');
        if (select && select.value && plotItems.some(function(item) { return item.name === select.value; })) {
            return select.value;
        }
        if (plotItems.length === 1) {
            return plotItems[0].name;
        }
        window.alert('Select a Plotly definition in the toolbar before loading it.');
        return null;
    }

    function rewriteFigureOnly(source, resolvedDefinition, nextFigure, index) {
        const loc = SourceEditor.locatePlot(source, resolvedDefinition && resolvedDefinition.name, index);
        const ast = SourceEditor.parseObject(loc.text);
        const figureEntry = ast.entries.find(entry => entry.key === 'figure');
        if (!figureEntry) {
            throw new Error('Plotly definition has no figure property in source.');
        }

        const rawFigure = loc.text.slice(figureEntry.node.start, figureEntry.node.end);
        const syntheticSource = 'plotdefs = [{name: "__jps_plot__", figure: ' + rawFigure + '}];';
        const syntheticOriginal = {
            name: '__jps_plot__',
            figure: resolvedDefinition.figure || {}
        };
        const syntheticEdited = {
            name: '__jps_plot__',
            figure: nextFigure || {}
        };
        const rewrittenSynthetic = SourceEditor.replaceResolved(
            syntheticSource,
            syntheticOriginal,
            syntheticEdited,
            0
        );
        const rewrittenLoc = SourceEditor.locatePlot(rewrittenSynthetic, '__jps_plot__', 0);
        const rewrittenAst = SourceEditor.parseObject(rewrittenLoc.text);
        const rewrittenFigureEntry = rewrittenAst.entries.find(entry => entry.key === 'figure');
        if (!rewrittenFigureEntry) {
            throw new Error('Unable to reconstruct Plotly figure after visual edit.');
        }
        const rewrittenFigure = rewrittenLoc.text.slice(
            rewrittenFigureEntry.node.start,
            rewrittenFigureEntry.node.end
        );

        const figureStart = loc.start + figureEntry.node.start;
        const figureEnd = loc.start + figureEntry.node.end;
        return source.slice(0, figureStart) + rewrittenFigure + source.slice(figureEnd);
    }

    function currentSourceTextFor(name) {
        try {
            return SourceEditor.locatePlot(getSource(), name).text;
        } catch (ignore) {
            return null;
        }
    }

    function assertResolvedPlotIsCurrent(name, registered) {
        if (!registered) {
            throw new Error('Run the JPScript first. The editor needs output_vars.plotdefs to resolve variables and expressions.');
        }
        const currentText = currentSourceTextFor(name);
        if (!currentText) {
            throw new Error('Plot "' + name + '" is no longer present in plotdefs.');
        }
        if (registered.sourceText && registered.sourceText !== currentText) {
            throw new Error('Plot "' + name + '" changed after the last Run. Run the JPScript again before loading it into Chart Editor.');
        }
    }

    async function insertNewPlot() {
        const engine = askEngine();
        if (!engine) { return; }
        const source = getSource();
        const name = askName(source, engine);
        if (!name) { return; }

        const inserted = SourceEditor.insertPlot(source, engine, name);
        replaceModelText(inserted.source);

        if (engine === 'plotly') {
            loadedPlotName = name;
            const definition = {
                name: name,
                engine: 'plotly',
                figure: {
                    data: [{type: 'scatter', mode: 'lines+markers', x: [0, 1, 2, 3], y: [0, 1, 4, 9]}],
                    layout: {title: {text: 'New Plotly chart'}},
                    config: {responsive: true, displaylogo: false}
                }
            };
            resolvedPlots.set(name, {
                definition: definition,
                onPreview: null,
                sourceText: currentSourceTextFor(name)
            });
            refreshPlotSelect(getPlotlySourceItems());
            const select = document.getElementById('plotSelect');
            if (select) { select.value = name; }
            updateButtons();
        }
    }

    async function editResolvedPlot(resolvedDefinition, index, onPreview) {
        if (!resolvedDefinition || String(resolvedDefinition.engine || 'mathplot').toLowerCase() !== 'plotly') {
            throw new Error('Only Plotly definitions can be edited with Chart Editor.');
        }

        const sourceBefore = getSource();
        const located = SourceEditor.locatePlot(sourceBefore, resolvedDefinition.name, index);
        const sourceAst = SourceEditor.parseObject(located.text);
        if (!sourceAst.entries.some(entry => entry.key === 'figure')) {
            throw new Error('Plotly definition has no figure property in source.');
        }

        return ChartEditor.open(resolvedDefinition, function(nextFigure) {
            const currentSource = getSource();
            const nextSource = rewriteFigureOnly(currentSource, resolvedDefinition, nextFigure, index);
            replaceModelText(nextSource);
            resolvedDefinition.figure = nextFigure;
            if (resolvedDefinition.name && resolvedPlots.has(resolvedDefinition.name)) {
                const registered = resolvedPlots.get(resolvedDefinition.name);
                registered.definition = resolvedDefinition;
                registered.sourceText = currentSourceTextFor(resolvedDefinition.name);
            }
            if (typeof onPreview === 'function') {
                onPreview(nextFigure);
            }
        });
    }

    function registerResolvedPlot(definition, onPreview) {
        if (!definition || !definition.name) { return; }
        resolvedPlots.set(definition.name, {
            definition: definition,
            onPreview: typeof onPreview === 'function' ? onPreview : null,
            sourceText: currentSourceTextFor(definition.name)
        });
        try {
            refreshPlotSelect(getPlotlySourceItems());
        } catch (ignore) {}
        if (loadedPlotName === definition.name) {
            updateButtons();
        }
    }

    function loadPlotFromCode() {
        const items = getPlotlySourceItems();
        const name = choosePlotlyName(items);
        if (!name) { return null; }
        const registered = resolvedPlots.get(name);
        assertResolvedPlotIsCurrent(name, registered);
        loadedPlotName = name;
        updateButtons();
        return registered.definition;
    }

    async function editLoadedPlot() {
        if (!loadedPlotName) {
            window.alert('Load a Plotly configuration first.');
            return;
        }
        const registered = resolvedPlots.get(loadedPlotName);
        assertResolvedPlotIsCurrent(loadedPlotName, registered);
        await editResolvedPlot(registered.definition, undefined, registered.onPreview);
    }

    async function editPlotFromCode() {
        const loaded = loadPlotFromCode();
        if (!loaded) { return; }
        await editLoadedPlot();
    }

    function init() {
        if (initialized) { return; }
        initialized = true;
        updateButtons();

        const addButton = document.getElementById('addPlotBtn');
        if (addButton) {
            addButton.addEventListener('click', function() {
                insertNewPlot().catch(function(error) {
                    window.console.error('Unable to insert plot.', error);
                    window.alert(error.message);
                });
            });
        }

        const select = document.getElementById('plotSelect');
        if (select) {
            select.addEventListener('focus', function() {
                try { refreshPlotSelect(getPlotlySourceItems()); } catch (ignore) {}
            });
            select.addEventListener('change', function() {
                if (select.value !== loadedPlotName) {
                    loadedPlotName = null;
                    updateButtons();
                }
            });
        }

        const loadButton = document.getElementById('loadPlotBtn');
        if (loadButton) {
            loadButton.addEventListener('click', function() {
                try {
                    loadPlotFromCode();
                } catch (error) {
                    window.console.error('Unable to load Plotly configuration.', error);
                    window.alert(error.message);
                }
            });
        }

        const editButton = document.getElementById('editPlotBtn');
        if (editButton) {
            editButton.addEventListener('click', function() {
                editLoadedPlot().catch(function(error) {
                    window.console.error('Unable to edit Plotly configuration.', error);
                    window.alert(error.message);
                });
            });
        }
    }

    return {
        init: init,
        insertNewPlot: insertNewPlot,
        loadPlotFromCode: loadPlotFromCode,
        editLoadedPlot: editLoadedPlot,
        editResolvedPlot: editResolvedPlot,
        editPlotFromCode: editPlotFromCode,
        registerResolvedPlot: registerResolvedPlot,
        rewriteFigureOnly: rewriteFigureOnly,
        refreshPlotSelect: refreshPlotSelect,
        getSource: getSource,
        replaceModelText: replaceModelText
    };
});
