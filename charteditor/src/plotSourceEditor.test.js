const fs = require('fs');
const path = require('path');
const vm = require('vm');

function loadSourceEditor() {
    const filename = path.resolve(__dirname, '../../amd/src/jps/plotSourceEditor.js');
    const code = fs.readFileSync(filename, 'utf8');
    let api = null;
    const sandbox = {
        define: (deps, factory) => { api = factory(); },
        console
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

    test('inserts a Plotly plot into an existing plotdefs array', () => {
        const source = 'plotdefs = [{name: "legacy", samples: []}];';
        const result = editor.insertPlot(source, 'plotly', 'visual');
        expect(result.source).toContain('name: "visual"');
        expect(result.source).toContain('engine: "plotly"');
        expect(editor.locateItems(result.source)).toHaveLength(2);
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
});
