const fs = require('fs');
const path = require('path');
const vm = require('vm');
const M = require('./ideStringsHelper');

function loadSourceEditor() {
    const filename = path.resolve(__dirname, '../../amd/src/jps/plotSourceEditor.js');
    const code = fs.readFileSync(filename, 'utf8');
    let api = null;
    const sandbox = {
        define: (deps, factory) => { api = factory(); },
        console,
        M
    };
    vm.runInNewContext(code, sandbox, {filename});
    if (!api) {
        throw new Error('plotSourceEditor AMD module did not initialize.');
    }
    return api;
}

describe('plotSourceEditor', () => {
    const editor = loadSourceEditor();

    test('locates Plotly definitions by unique name', () => {
        const source = 'plotdefs = [{name: "a", engine: "plotly", figure: {data: []}}];';
        const plot = editor.locatePlot(source, 'a');
        expect(plot.name).toBe('a');
        expect(plot.engine).toBe('plotly');
    });

    test('keeps the legacy default when engine is omitted', () => {
        const source = `plotdefs = [
            {name: "legacy", samples: []},
            {name: "plotly", engine: "plotly", figure: {data: []}}
        ];`;
        const items = editor.locateItems(source);
        expect(items.map(item => [item.name, item.engine])).toEqual([
            ['legacy', 'mathplot'],
            ['plotly', 'plotly']
        ]);
    });

    test('locates keyed legacy plots using their map keys even when name is missing or different', () => {
        const source = 'plotdefs = {"Graff": {name: "grafff", samples: []}, areas: {engine: "plotly", figure: {data: []}}};';
        expect(editor.locateCollection(source).kind).toBe('object');
        expect(editor.locateArray(source)).toBeNull();
        const items = editor.locateItems(source);
        expect(items.map(item => [item.name, item.engine])).toEqual([
            ['Graff', 'mathplot'], ['areas', 'plotly']
        ]);
        expect(items.map(item => source.slice(item.start, item.end))).toEqual(items.map(item => item.text));
        expect(editor.locatePlot(source, 'areas').key).toBe('areas');
    });

    test('inserts a Plotly plot into an existing plotdefs array', () => {
        const source = 'plotdefs = [{name: "legacy", samples: []}];';
        const result = editor.insertPlot(source, 'plotly', 'visual');
        expect(result.source).toContain('name: "visual"');
        expect(result.source).toContain('engine: "plotly"');
        expect(editor.locateItems(result.source)).toHaveLength(2);
    });

    test('inserts a canonical Plotly definition when plotdefs does not exist', () => {
        const result = editor.insertPlot('a = 1;', 'plotly', 'new-plot');
        expect(result.name).toBe('new-plot');
        expect(result.source).toContain('plotdefs = [');
        expect(result.source).toContain('name: "new-plot"');
        expect(result.source).toContain('engine: "plotly"');
    });

    test('preserves dynamic JPScript expressions when resolved value is unchanged', () => {
        const source = [
            'xvalues = range(0, 3);',
            'plotdefs = [{',
            '    name: "dynamic",',
            '    engine: "plotly",',
            '    figure: {',
            '        data: [{type: "scatter", x: xvalues, y: [0, 1, 4, 9]}],',
            '        layout: {title: {text: "Old title"}},',
            '        config: {responsive: true}',
            '    }',
            '}];'
        ].join('\n');

        const originalResolved = {
            name: 'dynamic',
            engine: 'plotly',
            figure: {
                data: [{type: 'scatter', x: [0, 1, 2, 3], y: [0, 1, 4, 9]}],
                layout: {title: {text: 'Old title'}},
                config: {responsive: true}
            }
        };
        const editedResolved = JSON.parse(JSON.stringify(originalResolved));
        editedResolved.figure.layout.title.text = 'Edited title';

        const result = editor.replaceResolved(source, originalResolved, editedResolved);
        expect(result).toContain('x: xvalues');
        expect(result).not.toContain('x: [\n');
        expect(result).toContain('text: "Edited title"');
    });

    test('materializes an expression only when its resolved value is edited', () => {
        const source = 'plotdefs = [{name: "p", engine: "plotly", figure: {data: [{x: xvalues, y: [1, 2]}]}}];';
        const originalResolved = {
            name: 'p', engine: 'plotly',
            figure: {data: [{x: [1, 2], y: [1, 2]}]}
        };
        const editedResolved = {
            name: 'p', engine: 'plotly',
            figure: {data: [{x: [5, 6], y: [1, 2]}]}
        };
        const result = editor.replaceResolved(source, originalResolved, editedResolved);
        expect(result).not.toContain('x: xvalues');
        expect(result).toContain('5');
        expect(result).toContain('6');
    });

    test('round-trips scatter3d while preserving symbolic coordinate arrays', () => {
        const source = `plotdefs = [{
            name: "three-d",
            engine: "plotly",
            figure: {
                data: [{type: "scatter3d", mode: "markers", x: xs, y: ys, z: zs}],
                layout: {scene: {aspectmode: "cube"}},
                config: {responsive: true}
            }
        }];`;
        const originalResolved = {
            name: 'three-d',
            engine: 'plotly',
            figure: {
                data: [{type: 'scatter3d', mode: 'markers', x: [1, 2], y: [3, 4], z: [5, 6]}],
                layout: {scene: {aspectmode: 'cube'}},
                config: {responsive: true}
            }
        };
        const editedResolved = JSON.parse(JSON.stringify(originalResolved));
        editedResolved.figure.data[0].marker = {size: 9};

        const result = editor.replaceResolved(source, originalResolved, editedResolved);
        expect(result).toContain('x: xs');
        expect(result).toContain('y: ys');
        expect(result).toContain('z: zs');
        expect(result).toContain('marker');
        expect(result).toContain('size: 9');
    });

    test('locates the executed plotdefs assignment after comments and earlier assignments', () => {
        const source = `// plotdefs = [{name: "commented", engine: "plotly"}];
            note = "plotdefs = [{name: 'string'}]";
            plotdefs = [{name: "old", engine: "plotly"}];
            plotdefs = [{name: "scatter-3d", engine: "plotly", figure: {data: []}}];`;
        expect(editor.locateItems(source).map(item => item.name)).toEqual(['scatter-3d']);
        expect(editor.locatePlot(source, 'scatter-3d').text).toContain('scatter-3d');
    });

    test('resolves a plot name variable from output vars for source binding', () => {
        const source = 'plotname = "scatter-3d"; plotdefs = [{name: plotname, engine: "plotly", figure: {data: []}}];';
        expect(editor.locatePlot(source, 'scatter-3d', undefined, {plotname: 'scatter-3d'}).text)
            .toContain('name: plotname');
    });

    test('does not use an index when the source object has a different literal name', () => {
        const source = 'plotdefs = [{name: "changed", engine: "plotly", figure: {data: []}}];';
        expect(() => editor.locatePlot(source, 'scatter-3d', 0)).toThrow(/posición renderizada/);
    });

    test('rejects ambiguous duplicate plot names', () => {
        const source = `plotdefs = [
            {name: "same", engine: "plotly", figure: {}},
            {name: "same", engine: "plotly", figure: {}}
        ];`;
        expect(() => editor.locatePlot(source, 'same')).toThrow(/no es único/);
        expect(editor.locatePlot(source, 'same', 0).start).toBe(editor.locateItems(source)[0].start);
        expect(editor.locatePlot(source, 'same', 1).start).toBe(editor.locateItems(source)[1].start);
    });

    test('writes a selected series as a variable while preserving other expressions', () => {
        const source = 'plotdefs = [{name: "math", samples: [{x_data: xs, y_data: [1, 2]}]}];';
        const original = {name: 'math', samples: [{x_data: [0, 1], y_data: [1, 2]}]};
        const edited = {name: 'math', samples: [{x_data: [0, 1], y_data: [4, 5]}]};
        const rewritten = editor.replaceResolved(source, original, edited, 0,
            {'samples[0].y_data': 'ys'});
        expect(rewritten).toContain('x_data: xs');
        expect(rewritten).toContain('y_data: ys');
    });
});
