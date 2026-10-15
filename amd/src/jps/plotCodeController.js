define([
    'qtype_numericaljps/jps/plotSourceEditor',
    'qtype_numericaljps/jps/plotlyChartEditorAdapter'
], function(SourceEditor, ChartEditor) {
    'use strict';

    let initialized = false;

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

    async function insertNewPlot() {
        const engine = askEngine();
        if (!engine) { return; }
        const source = getSource();
        const name = askName(source, engine);
        if (!name) { return; }

        const inserted = SourceEditor.insertPlot(source, engine, name);
        replaceModelText(inserted.source);

        if (engine === 'plotly') {
            const definition = {
                name: name,
                engine: 'plotly',
                figure: {
                    data: [{type: 'scatter', mode: 'lines+markers', x: [0, 1, 2, 3], y: [0, 1, 4, 9]}],
                    layout: {title: {text: 'New Plotly chart'}},
                    config: {responsive: true, displaylogo: false}
                }
            };
            await editResolvedPlot(definition);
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
            if (typeof onPreview === 'function') {
                onPreview(nextFigure);
            }
        });
    }

    function init() {
        if (initialized) { return; }
        initialized = true;
        const button = document.getElementById('addPlotBtn');
        if (button) {
            button.addEventListener('click', function() {
                insertNewPlot().catch(function(error) {
                    window.console.error('Unable to insert plot.', error);
                    window.alert(error.message);
                });
            });
        }
    }

    return {
        init: init,
        insertNewPlot: insertNewPlot,
        editResolvedPlot: editResolvedPlot,
        rewriteFigureOnly: rewriteFigureOnly,
        getSource: getSource,
        replaceModelText: replaceModelText
    };
});