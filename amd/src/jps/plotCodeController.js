define([
    'qtype_numericaljps/jps/plotSourceEditor',
    'qtype_numericaljps/jps/plotlyChartEditorAdapter',
    'qtype_numericaljps/jps/mathPlotEditor'
], function(SourceEditor, ChartEditor, MathPlotEditor) {
    'use strict';

    let initialized = false;
    let loadedPlotName = null;
    let codeEditor = null;
    let outputVars = {};
    const resolvedPlots = new Map();
    const resolvedPlotsByIndex = new Map();

    function getModel() {
        if (codeEditor) {
            return codeEditor.getModel();
        }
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

    function getPlotlySourceItems() {
        return SourceEditor.locateItems(getSource(), outputVars).filter(function(item) {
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
        return new Promise(function(resolve) {
            const overlay = document.createElement('div');
            overlay.className = 'jps-add-plot-overlay';
            const dialog = document.createElement('div');
            dialog.className = 'jps-add-plot-dialog';
            dialog.setAttribute('role', 'dialog');
            dialog.setAttribute('aria-modal', 'true');
            dialog.setAttribute('aria-label', 'Añadir plot');
            const title = document.createElement('h2');
            title.textContent = 'Añadir plot';
            const actions = document.createElement('div');
            actions.className = 'jps-add-plot-actions';
            const previousFocus = document.activeElement;
            function close(engine) {
                document.removeEventListener('keydown', onKeyDown);
                overlay.remove();
                if (previousFocus && typeof previousFocus.focus === 'function') { previousFocus.focus(); }
                resolve(engine);
            }
            function onKeyDown(event) {
                if (event.key === 'Escape') { event.preventDefault(); close(null); }
            }
            [['mathplot', 'Añadir Mathplot'], ['plotly', 'Añadir Plotly']].forEach(function(option) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'btn btn-primary';
                button.textContent = option[1];
                button.onclick = function() { close(option[0]); };
                actions.appendChild(button);
            });
            const cancel = document.createElement('button');
            cancel.type = 'button';
            cancel.className = 'btn btn-outline-secondary';
            cancel.textContent = 'Cancelar';
            cancel.onclick = function() { close(null); };
            actions.appendChild(cancel);
            dialog.append(title, actions);
            overlay.appendChild(dialog);
            overlay.onclick = function(event) { if (event.target === overlay) { close(null); } };
            document.body.appendChild(overlay);
            document.addEventListener('keydown', onKeyDown);
            actions.querySelector('button').focus();
        });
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
        const duplicate = SourceEditor.locateItems(source, outputVars).some(item => item.name === name);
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

    function applyDataOverrides(source, rawOverrides) {
        if (!rawOverrides.length) { return source; }
        const loc = SourceEditor.locatePlot(source, '__jps_plot__', 0);
        const ast = SourceEditor.parseObject(loc.text);
        const figure = ast.entries.find(entry => entry.key === 'figure');
        const data = figure && figure.node.entries && figure.node.entries.find(entry => entry.key === 'data');
        if (!data || data.node.type !== 'array') {
            throw new Error('Unable to locate Plotly trace data after visual edit.');
        }
        const edits = rawOverrides.map(function(override) {
            const trace = data.node.items[override.index];
            const field = trace && trace.entries && trace.entries.find(entry => entry.key === override.key);
            if (!field) { throw new Error('Unable to locate Plotly data field ' + override.key + '.'); }
            return {start: loc.start + field.node.start, end: loc.start + field.node.end, text: override.source};
        });
        edits.sort(function(a, b) { return b.start - a.start; });
        edits.forEach(function(edit) {
            source = source.slice(0, edit.start) + edit.text + source.slice(edit.end);
        });
        return source;
    }

    function rewriteFigureOnly(source, resolvedDefinition, nextFigure, index, rawOverrides) {
        const loc = SourceEditor.locatePlot(source, resolvedDefinition && resolvedDefinition.name, index, outputVars);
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
        let rewrittenSynthetic = SourceEditor.replaceResolved(
            syntheticSource,
            syntheticOriginal,
            syntheticEdited,
            0
        );
        rewrittenSynthetic = applyDataOverrides(rewrittenSynthetic, rawOverrides || []);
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

    function currentSourceTextFor(name, index) {
        try {
            return SourceEditor.locatePlot(getSource(), name, index, outputVars).text;
        } catch (ignore) {
            return null;
        }
    }

    function assertResolvedPlotIsCurrent(name, registered) {
        if (!registered) {
            throw new Error('Run the JPScript first. The editor needs output_vars.plotdefs to resolve variables and expressions.');
        }
        if (!registered.sourceText) {
            throw new Error('No se encontró en el código el objeto de plotdefs con el atributo name "' + name +
                '". Ejecuta JPScript de nuevo.');
        }
        const currentText = currentSourceTextFor(registered.definition.name, registered.index);
        if (!currentText) {
            throw new Error('Plot "' + name + '" is no longer present in the current plotdefs source.');
        }
        if (registered.sourceText && registered.sourceText !== currentText) {
            throw new Error('Plot "' + name + '" changed after the last Run. Run the JPScript again before loading it into Chart Editor.');
        }
    }

    function setOutputVars(vars) {
        outputVars = vars && typeof vars === 'object' ? vars : {};
    }

    function prepareDataSources(definition, dataBindings) {
        const dataSources = Object.create(null);
        const dataSourceOptions = [];
        const sourceById = Object.create(null);
        const figure = definition.figure || {};
        const traces = Array.isArray(figure.data) ? figure.data : [];
        const editorDefinition = Object.assign({}, definition, {
            figure: Object.assign({}, figure, {data: traces.map(trace => Object.assign({}, trace))})
        });
        Object.keys(outputVars).forEach(function(name) {
            if (name === 'plotdefs' || !/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) ||
                !Array.isArray(outputVars[name])) { return; }
            dataSources[name] = outputVars[name];
            dataSourceOptions.push({label: name, value: name});
            sourceById[name] = name;
        });
        dataBindings.forEach(function(bindings, index) {
            Object.keys(bindings).forEach(function(key) {
                const binding = bindings[key];
                const trace = editorDefinition.figure.data[index];
                if (!trace || !Array.isArray(trace[key])) { return; }
                let id = binding.source;
                if (binding.kind !== 'expression' || !Object.prototype.hasOwnProperty.call(dataSources, id)) {
                    id = '__jps_' + binding.kind + '_' + index + '_' + key;
                    while (Object.prototype.hasOwnProperty.call(dataSources, id)) { id += '_'; }
                    dataSources[id] = trace[key];
                    dataSourceOptions.push({
                        label: binding.kind === 'inline'
                            ? 'Inline: ' + (trace.name || 'Serie ' + (index + 1)) + '.' + key
                            : binding.source,
                        value: id
                    });
                    sourceById[id] = binding.source;
                }
                trace[key + 'src'] = id;
            });
        });
        return {definition: editorDefinition, options: {
            dataSources: dataSources, dataSourceOptions: dataSourceOptions, sourceById: sourceById
        }};
    }

    function cleanEditorFigure(nextFigure, sourceById) {
        const rawOverrides = [];
        const data = (nextFigure.data || []).map(function(trace, index) {
            const clean = Object.assign({}, trace);
            Object.keys(clean).forEach(function(key) {
                if (!key.endsWith('src')) { return; }
                const field = key.slice(0, -3);
                const id = clean[key];
                if (Array.isArray(clean[field])) {
                    if (typeof id === 'string' && Object.prototype.hasOwnProperty.call(sourceById, id)) {
                        rawOverrides.push({index: index, key: field, source: sourceById[id]});
                    } else if (Array.isArray(id) && id.length && id.every(function(value) {
                        return Object.prototype.hasOwnProperty.call(sourceById, value);
                    })) {
                        rawOverrides.push({
                            index: index,
                            key: field,
                            source: '[' + id.map(value => sourceById[value]).join(', ') + ']'
                        });
                    }
                }
                delete clean[key];
            });
            return clean;
        });
        return {figure: Object.assign({}, nextFigure, {data: data}), rawOverrides: rawOverrides};
    }

    async function insertNewPlot() {
        const engine = await askEngine();
        if (!engine) { return; }
        const source = getSource();
        const name = askName(source, engine);
        if (!name) { return; }

        const inserted = SourceEditor.insertPlot(source, engine, name);
        replaceModelText(inserted.source);
        const position = getModel().getPositionAt(SourceEditor.locatePlot(inserted.source, name).start);
        if (codeEditor) {
            codeEditor.setPosition(position);
            codeEditor.revealPositionInCenter(position);
            codeEditor.focus();
        }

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
        const located = SourceEditor.locatePlot(sourceBefore, resolvedDefinition.name, index, outputVars);
        const sourceAst = SourceEditor.parseObject(located.text);
        if (!sourceAst.entries.some(entry => entry.key === 'figure')) {
            throw new Error('Plotly definition has no figure property in source.');
        }

        const figureEntry = sourceAst.entries.find(entry => entry.key === 'figure');
        const dataEntry = figureEntry.node.entries && figureEntry.node.entries.find(entry => entry.key === 'data');
        const dataBindings = [];
        if (dataEntry && dataEntry.node.type === 'array') {
            dataEntry.node.items.forEach(function(trace) {
                const bindings = {};
                if (trace.type === 'object') {
                    trace.entries.forEach(function(entry) {
                        if (entry.node.type === 'expression') {
                            bindings[entry.key] = {kind: 'expression', source: entry.node.raw};
                        } else if (entry.node.type === 'array') {
                            bindings[entry.key] = {
                                kind: 'inline', source: located.text.slice(entry.node.start, entry.node.end)
                            };
                        }
                    });
                }
                dataBindings.push(bindings);
            });
        }

        const prepared = prepareDataSources(resolvedDefinition, dataBindings);
        return ChartEditor.open(prepared.definition, function(nextFigure) {
            const cleaned = cleanEditorFigure(nextFigure, prepared.options.sourceById);
            const currentSource = getSource();
            const nextSource = rewriteFigureOnly(
                currentSource, resolvedDefinition, cleaned.figure, index, cleaned.rawOverrides
            );
            replaceModelText(nextSource);
            resolvedDefinition.figure = cleaned.figure;
            const registered = Number.isInteger(index) ? resolvedPlotsByIndex.get(index) :
                resolvedPlots.get(resolvedDefinition.name);
            if (registered) {
                registered.definition = resolvedDefinition;
                registered.sourceText = currentSourceTextFor(resolvedDefinition.name, registered.index);
            }
            if (typeof onPreview === 'function') {
                onPreview(cleaned.figure);
            }
        }, prepared.options);
    }

    async function editResolvedMathPlot(registered) {
        const definition = registered.definition;
        const index = registered.index;
        const located = SourceEditor.locatePlot(getSource(), definition.name, index, outputVars);
        const ast = SourceEditor.parseObject(located.text);
        const samples = ast.entries.find(entry => entry.key === 'samples');
        const bindings = [];
        if (samples && samples.node.type === 'array') {
            samples.node.items.forEach((sample, sampleIndex) => {
                if (sample.type !== 'object') { return; }
                const sampleBindings = {};
                sample.entries.forEach(entry => {
                    if (['x_data', 'y_data'].includes(entry.key) && entry.node.type === 'expression' &&
                            /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(entry.node.raw)) {
                        sampleBindings[entry.key] = entry.node.raw;
                    }
                });
                bindings[sampleIndex] = sampleBindings;
            });
        }
        return MathPlotEditor.open(definition, function(edited, nextBindings) {
            const rawOverrides = {};
            nextBindings.forEach((sample, sampleIndex) => {
                Object.keys(sample || {}).forEach(key => {
                    rawOverrides['samples[' + sampleIndex + '].' + key] = sample[key];
                });
            });
            const nextSource = SourceEditor.replaceResolved(
                getSource(), definition, edited, index, rawOverrides
            );
            replaceModelText(nextSource);
            Object.keys(definition).forEach(key => { delete definition[key]; });
            Object.assign(definition, edited);
            registered.sourceText = currentSourceTextFor(definition.name, index);
            if (typeof registered.onPreview === 'function') { registered.onPreview(definition); }
        }, {outputVars: outputVars, bindings: bindings});
    }

    function registerResolvedPlot(definition, onPreview, index) {
        if (!definition || (!definition.name && !Number.isInteger(index))) { return; }
        const engine = String(definition.engine || 'mathplot').toLowerCase();
        const registered = {
            definition: definition,
            onPreview: typeof onPreview === 'function' ? onPreview : null,
            index: Number.isInteger(index) ? index : undefined,
            sourceText: currentSourceTextFor(definition.name, index)
        };
        if (definition.name && engine === 'plotly') { resolvedPlots.set(definition.name, registered); }
        if (Number.isInteger(index)) { resolvedPlotsByIndex.set(index, registered); }
        if (engine === 'plotly') {
            try { refreshPlotSelect(getPlotlySourceItems()); } catch (ignore) {}
            if (loadedPlotName === definition.name) { updateButtons(); }
        }
    }

    function clearResolvedPlots() {
        resolvedPlots.clear();
        resolvedPlotsByIndex.clear();
        loadedPlotName = null;
        updateButtons();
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
        await editResolvedPlot(registered.definition, registered.index, registered.onPreview);
    }

    async function editPlotFromCode() {
        const loaded = loadPlotFromCode();
        if (!loaded) { return; }
        await editLoadedPlot();
    }

    async function editPlotByName(name) {
        if (Array.from(resolvedPlotsByIndex.values()).filter(plot => plot.definition.name === name).length > 1) {
            throw new Error('Hay varios plots con el nombre "' + name + '". Usa el botón Editar del plot correspondiente.');
        }
        const registered = resolvedPlots.get(name);
        assertResolvedPlotIsCurrent(name, registered);
        await editResolvedPlot(registered.definition, registered.index, registered.onPreview);
    }

    async function editPlotByIndex(index) {
        const registered = resolvedPlotsByIndex.get(index);
        const name = registered && (registered.definition.name || 'Plot #' + (index + 1));
        assertResolvedPlotIsCurrent(name, registered);
        if (String(registered.definition.engine || 'mathplot').toLowerCase() === 'plotly') {
            await editResolvedPlot(registered.definition, index, registered.onPreview);
        } else {
            await editResolvedMathPlot(registered);
        }
    }

    function init(editor) {
        if (editor) { codeEditor = editor; }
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
        editPlotByName: editPlotByName,
        editPlotByIndex: editPlotByIndex,
        registerResolvedPlot: registerResolvedPlot,
        clearResolvedPlots: clearResolvedPlots,
        setOutputVars: setOutputVars,
        rewriteFigureOnly: rewriteFigureOnly,
        refreshPlotSelect: refreshPlotSelect,
        getSource: getSource,
        replaceModelText: replaceModelText
    };
});
