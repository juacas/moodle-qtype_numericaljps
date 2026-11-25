/**
 * JpscriptIDE.js
 * Main application module for the JPScript web IDE.
 * Accept a callback on exit to save the context.
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

/* global monaco */
define('jpscriptIDE', [
    'qtype_numericaljps/jps/split-amd',
    'qtype_numericaljps/jps/jpscriptEditor',
    'qtype_numericaljps/jps/jpscriptValidation',
    'qtype_numericaljps/jps/varsManager',
    'qtype_numericaljps/jps/jpscontext',
    'qtype_numericaljps/jps/dataFileManager',
    'qtype_numericaljps/jps/plotCodeController',
    'qtype_numericaljps/jps/plotBindings',
    'qtype_numericaljps/jps/plotFunctionScope',
    'qtype_numericaljps/jps/plotFullscreen',
    'qtype_numericaljps/jps/mathPlotWidget',
    'qtype_numericaljps/contextdiff',
    'qtype_numericaljps/jps/contextObjectIdentity'
], (
    Split,
    jpscriptEditor,
    validation,
    vars,
    jpscontext,
    dataFileManager,
    PlotCodeController,
    PlotBindings,
    PlotFunctionScope,
    PlotFullscreen,
    MathPlotWidget,
    ContextDiff,
    ContextObjectIdentity
) => {
    /**
     * Application state and functions.
     * jpscontext: initial script and vars context object
     * {
     * ctx_id: int (only if saved on server),
     * context_version: 1,
     * last_run: null,
     *  script: "code...",
     *  input_vars: {...},
     *  output_vars: {...},
     *  output_console: [...],
     *  output_plots: [...],
     *  }
     */
    let activejpscontext = null;
    /** Final scalar output values used to evaluate MathPlot expressions. */
    let currentOutputVars = {};
    let currentPlotFunctionDefinitions = {};
    let activeObjectTab = 'plots';
    let attachmentViews = [];
    const objectIdentity = ContextObjectIdentity.create();
    /**
     * Last saved context for dirty check.
     */
    let savedcontext = null;
    /**
     * Shortcut to get element by id.
     * @param {*} id
     * @returns
     */
    function el(id) {
        return document.getElementById(id);
    }
    const ideString = (key, value) => M.util.get_string('jpside_' + key, 'qtype_numericaljps', value);
    const getString = (key, value) => M.util.get_string('contextui_' + key, 'qtype_numericaljps', value);

    /**
     * Build the shared context review options for exit confirmation and the warning-icon viewer.
     * @param {Object} context Current edited context.
     * @param {Object} previous Last saved context.
     * @param {HTMLElement} opener Element that opened the dialog.
     * @param {string} title Dialog title.
     * @param {string} message Dialog message.
     * @param {Object[]} buttons Dialog actions.
     * @returns {Object} Options for the context diff viewer.
     */
    function contextReviewOptions(context, previous, opener, title, message, buttons) {
        const inlinePlotLabel = (name) => getString('inlineplot', name);
        // The JPScript section represents the whole editable context header as well as
        // its source. Include name and description in the selected diff so that changes
        // to these fields are visible when the section itself is opened.
        const contextSource = (value) =>
            [
                '// ' + getString('name') + ': ' + JSON.stringify(value.name || ''),
                '// ' + getString('description') + ': ' + JSON.stringify(value.description || ''),
                value.script || ''
            ].join('\n');
        return {
            title,
            message,
            warning: context.sharedwarning || '',
            previous,
            incoming: context,
            previousLabel: getString('currentscript'),
            incomingLabel: getString('unsavedscript'),
            translate: (key) => getString(key),
            opener,
            sections: [
                {
                    title: getString('contextdetails'),
                    format: 'jpscript',
                    diffPrevious: contextSource(previous),
                    diffIncoming: contextSource(context),
                    previous: {script: previous.script || '', name: previous.name, description: previous.description},
                    incoming: {script: context.script || '', name: context.name, description: context.description}
                },
                {
                    title: getString('inputvariables'),
                    format: 'json',
                    previous: previous.input_vars,
                    incoming: context.input_vars
                },
                {
                    title: getString('attachments'),
                    format: 'csv',
                    previous: previous.files,
                    incoming: context.files,
                    renames: objectIdentity.getRenames('files', activejpscontext.files)
                },
                {
                    title: getString('plots'),
                    format: 'json',
                    previous: ContextDiff.plotEntries(previous, inlinePlotLabel),
                    incoming: ContextDiff.plotEntries(context, inlinePlotLabel),
                    renames: objectIdentity.getRenames('plots', activejpscontext.plots)
                }
            ],
            buttons
        };
    }

    /**
     * Open a read-only comparison of the saved context and current editor contents.
     * @param {HTMLElement} opener Element that opened the dialog.
     * @returns {Promise<string|null>} Dialog result.
     */
    function openContextChangeViewer(opener) {
        const context = getContext();
        checkDirty();
        const previous = savedcontext ? savedcontext.clone() : {};
        return ContextDiff.review(
            contextReviewOptions(
                context,
                previous,
                opener,
                getString('changeviewtitle'),
                getString('changeviewmessage'),
                [{value: 'cancel', label: getString('close'), className: 'btn btn-outline-secondary'}]
            )
        );
    }

    let lastPlotDefs = [];
    let commandHistory = [];
    let historyIndex = -1;
    let breakpoints = new Set();
    let breakpointsEnabled = true;
    let lastSteps = 0;
    let breakpointDecorations = [];
    let debugMode = false;
    let monacoEditor = null;
    // Track modifications to context/script.
    let isDirtyFlag = true;
    // Callback invoked on exit/save. Signature: function(context, exit|save|savecopy|dirty)
    let onIDECallback = () => {};
    let hasCallback = false;
    /** Callback to run the JPScript context */
    let runnerFunction = null;
    /**
     * Toggle a breakpoint on a given line number.
     * @param {number} lineNumber
     */
    function toggleBreakpoint(lineNumber) {
        if (breakpoints.has(lineNumber)) {
            breakpoints.delete(lineNumber);
        } else {
            breakpoints.add(lineNumber);
        }
        updateBreakpointDecorations();
        updateDebugUI();
        appendConsoleLine(
            ideString('console_breakpoint', {
                line: lineNumber,
                state: ideString(breakpoints.has(lineNumber) ? 'console_on' : 'console_off')
            })
        );
    }
    /**
     * Update the visual decorations for breakpoints in the editor.
     */
    function updateBreakpointDecorations() {
        if (!monacoEditor) {
            return;
        }
        const decorations = [];
        for (const line of breakpoints) {
            decorations.push({
                range: new monaco.Range(line, 1, line, 1),
                options: {
                    isWholeLine: true,
                    className: breakpointsEnabled ? 'breakpoint-line' : 'breakpoint-line-disabled',
                    linesDecorationsClassName: breakpointsEnabled
                        ? 'breakpoint-decoration'
                        : 'breakpoint-decoration-disabled',
                    overviewRuler: {
                        color: breakpointsEnabled ? '#e51400' : '#666',
                        position: monaco.editor.OverviewRulerLane.Left
                    }
                }
            });
        }
        breakpointDecorations = monacoEditor.deltaDecorations(breakpointDecorations, decorations);
    }
    /**
     * Inject breakpoint calls into the code at the specified lines.
     * @param {string} code - The original code.
     * @returns {string} - The code with breakpoints injected.
     */
    function injectBreakpoints(code) {
        if (!breakpointsEnabled || breakpoints.size === 0) {
            return code;
        }
        const lines = code.split('\n');
        const injected = [];
        for (let i = 0; i < lines.length; i++) {
            const lineNum = i + 1;
            if (breakpoints.has(lineNum)) {
                const indent = lines[i].match(/^\s*/)[0];
                injected.push(indent + `bp(${lastSteps});` + lines[i].slice(indent.length));
            } else {
                injected.push(lines[i]);
            }
        }
        return injected.join('\n');
    }

    /**
     * Setup validation for the editor.
     * @param {Object} editor - The Monaco editor instance.
     * @returns {Function} - The function to run validation.
     */
    function setupValidation(editor) {
        /**
         * Run validation on the editor content.
         */
        function run() {
            const {markers, errors} = validation.validate(editor.getValue());
            monaco.editor.setModelMarkers(editor.getModel(), 'jpscriptValidation', markers);
            const ul = el('errorList');
            ul.innerHTML = '';
            errors.forEach((err) => {
                const li = document.createElement('li');
                li.textContent = err;
                ul.appendChild(li);
            });
            return errors.length === 0;
        }
        // Mark dirty on content change.
        editor.onDidChangeModelContent(() => {
            run();
            updateMigratePlotsButton();
            checkDirty();
        });
        run();
        return run;
    }

    /**
     * Append a line to the console output.
     * @param {string} line - The line to append.
     */
    function appendConsoleLine(line) {
        const c = el('console');
        const atBottom = c.scrollHeight - c.clientHeight - c.scrollTop <= 4;
        c.textContent = c.textContent ? c.textContent + '\n' + line : line;
        if (atBottom) {
            c.scrollTop = c.scrollHeight;
        }
    }

    /**
     * Render the variables in the output panel.
     * @param {jpscontext} ctx - The variables object to render.
     */
    function renderOutputVars(ctx) {
        if (!ctx || !ctx.output_vars) {
            return;
        }
        const container = el('outputVarsPanel');
        container.innerHTML = '';
        const table = document.createElement('table');
        table.id = 'outputVarsTable';
        const thead = document.createElement('thead');
        const heading = document.createElement('tr');
        [
            [ideString('name'), '30%'],
            [ideString('type'), '15%'],
            [ideString('value'), '']
        ].forEach(([label, width]) => {
            const th = document.createElement('th');
            th.textContent = label;
            if (width) {
                th.style.width = width;
            }
            heading.appendChild(th);
        });
        thead.appendChild(heading);
        table.appendChild(thead);
        const tbody = document.createElement('tbody');

        /**
         * Detect the type of a variable array, object or primitive.
         * @param {*} v - The variable to detect the type of.
         * @returns {string} - The type of the variable.
         */
        function detectType(v) {
            if (Array.isArray(v)) {
                return 'array';
            }
            if (v === null) {
                return 'null';
            }
            return typeof v === 'object' ? 'object' : typeof v;
        }
        const vars = ctx.output_vars || {};
        Object.keys(vars).forEach((name) => {
            const v = vars[name];
            const type = detectType(v);
            const tr = document.createElement('tr');
            const tdName = document.createElement('td');
            const tdType = document.createElement('td');
            const tdVal = document.createElement('td');
            tdName.textContent = name;
            tdType.textContent = ideString('datatype_' + type);
            if (type === 'array' || type === 'object') {
                const details = document.createElement('details');
                details.className = 'output-array';
                const summary = document.createElement('summary');
                summary.textContent =
                    type === 'array' ? ideString('arraycount', v.length) : ideString('datatype_object');
                const pre = document.createElement('pre');
                pre.textContent = JSON.stringify(v, null, 2);
                details.appendChild(summary);
                details.appendChild(pre);
                tdVal.appendChild(details);
            } else {
                tdVal.textContent = String(v);
            }
            tr.append(tdName, tdType, tdVal);
            tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        container.appendChild(table);
    }

    /** Update the legacy plot migration button visibility. */
    function updateMigratePlotsButton() {
        const button = el('migratePlotsBtn');
        if (button) {
            button.hidden =
                activeObjectTab !== 'plots' ||
                !PlotCodeController.hasLegacyPlots(monacoEditor ? monacoEditor.getValue() : '');
        }
    }

    /**
     * Render the result output, errors, and variables.
     * @param {jpscontext} ctx - The context object.
     */
    function renderResult(ctx) {
        currentOutputVars = ctx && ctx.output_vars && typeof ctx.output_vars === 'object' ? ctx.output_vars : {};
        currentPlotFunctionDefinitions = (ctx && ctx.plot_function_definitions) || {};
        PlotCodeController.setOutputVars(ctx && ctx.output_vars);
        PlotCodeController.setAvailableFunctionDefinitions(ctx && ctx.available_plot_functions);
        updateMigratePlotsButton();
        const c = el('console');
        c.textContent = '';
        if (ctx !== null) {
            (ctx.output_console || []).forEach((l) => appendConsoleLine(l));
            if (ctx.runtimeinfo.error) {
                appendConsoleLine('ERROR: ' + ctx.error);
            }
            appendConsoleLine(ideString('console_summary'));
            if (ctx.runtimeinfo.terminated) {
                appendConsoleLine(ideString('console_stopped', ctx.runtimeinfo.reason ?? ''));
            }
            appendConsoleLine(
                ideString('console_lineinfo', {
                    line: ctx.runtimeinfo.line ?? '-',
                    col: ctx.runtimeinfo.col ?? '-',
                    steps: ctx.runtimeinfo.steps ?? '-',
                    server: ctx.runtimeinfo.executionTimeMs ?? '-',
                    parse: ctx.runtimeinfo.parseTime ?? '-'
                })
            );
            if (ctx.runtimeinfo.lastValue !== undefined) {
                appendConsoleLine(ideString('console_lastvalue', JSON.stringify(ctx.runtimeinfo.lastValue)));
            }
        }
        renderOutputVars(ctx);
        // Persistent definitions are bound only to the final output variables.
        if (PlotCodeController.ids().length) {
            lastPlotDefs = PlotCodeController.ids().map((id) => PlotCodeController.resolved(id));
        } else if (Array.isArray(ctx.output_vars.plotdefs)) {
            // Directly use the array keys are 0,1,2,...
            lastPlotDefs = ctx.output_vars.plotdefs.map((def) => PlotBindings.materialize(def, ctx.output_vars));
        } else if (typeof ctx.output_vars.plotdefs === 'object' && ctx.output_vars.plotdefs !== null) {
            // Get properties values as array.
            lastPlotDefs = Object.values(ctx.output_vars.plotdefs).map((def) =>
                PlotBindings.materialize(def, ctx.output_vars)
            );
        } else {
            lastPlotDefs = [];
        }
        if (lastPlotDefs.length) {
            appendConsoleLine(ideString('console_plots', lastPlotDefs.length));
        }
        renderPlots();
        updateObjectCounts();
        c.scrollTop = c.scrollHeight;
    }

    /**
     * Clear all plots from the plots container.
     * @returns
     */
    function clearPlots() {
        el('plotsContainer')
            .querySelectorAll('.jps-plot-fullscreen')
            .forEach((button) => {
                PlotFullscreen.destroy(button.parentElement);
            });
        el('plotsContainer').innerHTML = '';
    }
    /**
     * Render the plots based on the last plot definitions.
     * @returns
     */
    function renderPlots() {
        const panel = el('plotPanel');
        const plotsContainer = el('plotsContainer');
        const savedScrollTop = plotsContainer.scrollTop;
        const containerRect = plotsContainer.getBoundingClientRect();
        const visiblePlot = Array.from(plotsContainer.querySelectorAll('.plot-widget-box')).find((box) => {
            const rect = box.getBoundingClientRect();
            return rect.bottom > containerRect.top && rect.top < containerRect.bottom;
        });
        const scrollAnchor = visiblePlot
            ? {
                  id: visiblePlot.dataset.plotId,
                  index: Array.prototype.indexOf.call(plotsContainer.children, visiblePlot),
                  offset: visiblePlot.getBoundingClientRect().top - containerRect.top
              }
            : null;
        const restoreScroll = () => {
            window.requestAnimationFrame(() =>
                window.requestAnimationFrame(() => {
                    let anchor =
                        scrollAnchor &&
                        Array.from(plotsContainer.querySelectorAll('.plot-widget-box')).find(
                            (box) => box.dataset.plotId === scrollAnchor.id
                        );
                    if (!anchor && scrollAnchor && plotsContainer.children[scrollAnchor.index]) {
                        anchor = plotsContainer.children[scrollAnchor.index];
                    }
                    if (anchor) {
                        const currentOffset =
                            anchor.getBoundingClientRect().top - plotsContainer.getBoundingClientRect().top;
                        plotsContainer.scrollTop += currentOffset - scrollAnchor.offset;
                    } else {
                        plotsContainer.scrollTop = savedScrollTop;
                    }
                })
            );
        };
        PlotCodeController.clearResolvedPlots();
        updateObjectCounts();
        if (!lastPlotDefs.length) {
            clearPlots();
            panel.style.display = 'flex';
            return;
        }
        panel.style.display = 'flex';
        clearPlots();
        lastPlotDefs.forEach((def, i) => {
            const box = document.createElement('div');
            box.className = 'plot-widget-box';
            box.id = 'jps-plot-card-' + i;
            box.dataset.plotId = def.name || 'Plot #' + (i + 1);
            const title = document.createElement('div');
            title.className = 'plot-widget-title';
            const nameGroup = document.createElement('span');
            nameGroup.className = 'plot-widget-name';
            const label = document.createElement('span');
            const id = def.name || 'Plot #' + (i + 1);
            label.textContent = id + (def.title ? ' - ' + def.title : '');
            const canRename = PlotCodeController.ids().includes(id);
            if (canRename) {
                label.title = ideString('plotdoubleclick');
                label.ondblclick = () => PlotCodeController.rename(id);
            }
            nameGroup.appendChild(label);
            if (canRename) {
                const rename = document.createElement('button');
                rename.type = 'button';
                rename.id = 'jps-plot-rename-' + i;
                rename.className = 'icon-btn plot-name-edit';
                rename.textContent = '✎';
                rename.title = ideString('plotrename');
                rename.setAttribute('aria-label', ideString('plotrename') + ' ' + id);
                rename.onclick = (event) => {
                    event.stopPropagation();
                    // The controller's change callback refreshes the panel.
                    PlotCodeController.rename(id);
                };
                nameGroup.appendChild(rename);
            }
            title.appendChild(nameGroup);
            const actions = document.createElement('span');
            let editButton = null;
            const edit = document.createElement('button');
            edit.type = 'button';
            edit.id = 'jps-plot-edit-' + i;
            edit.className = 'icon-btn';
            edit.textContent = ideString('edit');
            edit.title = ideString('plotedit');
            edit.disabled = true;
            edit.onclick = () =>
                PlotCodeController.editPlotByName(id).catch((error) => {
                    window.console.error('Unable to edit plot configuration.', error);
                    window.alert(error.message);
                });
            actions.appendChild(edit);
            const source = document.createElement('button');
            source.type = 'button';
            source.id = 'jps-plot-source-' + i;
            source.className = 'icon-btn';
            source.textContent = '</>';
            source.title = ideString('ploteditsource');
            source.disabled = !PlotCodeController.ids().includes(id);
            source.onclick = () => PlotCodeController.source(id);
            actions.appendChild(source);
            // The renderer or the MathPlot path registers the definition after rendering.
            editButton = edit;
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.id = 'jps-plot-delete-' + i;
            remove.className = 'icon-btn';
            remove.title = ideString('plotdelete');
            remove.setAttribute('aria-label', ideString('plotdelete') + ' ' + id);
            remove.innerHTML = '<i class="fa fa-trash" aria-hidden="true"></i>';
            remove.disabled = !PlotCodeController.ids().includes(id);
            remove.onclick = () => PlotCodeController.remove(id);
            actions.appendChild(remove);
            title.appendChild(actions);
            const canvas = document.createElement('div');
            canvas.className = 'plot-widget-canvas';
            box.appendChild(title);
            box.appendChild(canvas);
            el('plotsContainer').appendChild(box);
            if (def.__error) {
                canvas.textContent = def.__error;
                const isUrlPlot = def.engine === 'iframe' || def.type === 'iframe';
                edit.disabled = !isUrlPlot || !PlotCodeController.ids().includes(id);
                edit.title = isUrlPlot ? ideString('ploturlfix') : ideString('plotrefsfix');
                return;
            }
            const opts = Object.assign(
                {
                    width: 'auto',
                    height: 'auto',
                    autoScale: true,
                    showGrid: true,
                    margin: {top: 15, right: 20, bottom: 40, left: 40},
                    highlightAxes: true,
                    highlightAxesColor: '#333',
                    highlightAxesWidth: 2,
                    highlightAxesOpacity: 0.8,
                    enableZoomPan: true,
                    zoomScaleExtent: [1, 10],
                    axes: {xLabel: 'x', yLabel: 'f(x)'},
                    showCursorReadout: true
                },
                def,
                {jpsFunctionDefinitions: currentPlotFunctionDefinitions[id] || []}
            );
            let rendering;
            try {
                rendering = new MathPlotWidget(
                    canvas,
                    opts,
                    i,
                    PlotFunctionScope.forPlot(currentOutputVars, opts, opts.jpsFunctionDefinitions)
                );
            } catch (error) {
                canvas.textContent = error.message;
                editButton.disabled =
                    !(def.engine === 'iframe' || def.type === 'iframe') || !PlotCodeController.ids().includes(id);
                return;
            }
            if (String(def.engine || 'mathplot').toLowerCase() === 'mathplot' && def.type !== 'iframe') {
                PlotCodeController.registerResolvedPlot(def, (next) => rendering.update(next), i);
            }
            if (editButton) {
                Promise.resolve(rendering)
                    .then(() => {
                        editButton.disabled = !PlotCodeController.ids().includes(id);
                        return null;
                    })
                    .catch((error) => {
                        window.console.error('Unable to render chart.', error);
                        editButton.title = error.message;
                    });
            }
        });
        restoreScroll();
    }

    /** Update the two counters from the same collections used by the panels. */
    function updateObjectCounts() {
        const plotsTab = el('plotsTab');
        const filesTab = el('attachmentsTab');
        if (plotsTab) {
            plotsTab.textContent = plotsTab.dataset.label + ' (' + lastPlotDefs.length + ')';
        }
        if (filesTab) {
            filesTab.textContent =
                filesTab.dataset.label + ' (' + Object.keys(activejpscontext?.files || {}).length + ')';
        }
    }

    /** Rebuild attachment cards and release their embedded Monaco instances. */
    function renderAttachments() {
        const container = el('attachmentsContainer');
        if (!container || !activejpscontext) {
            return;
        }
        const scrollTop = container.scrollTop;
        const drafts = new Map(
            attachmentViews
                .map((view) => view.getDraft())
                .filter(Boolean)
                .map((draft) => [draft.key, draft])
        );
        attachmentViews.forEach((view) => view.close());
        attachmentViews = [];
        container.replaceChildren();
        updateObjectCounts();
        if (activeObjectTab !== 'attachments') {
            return;
        }
        Object.keys(activejpscontext.files || {}).forEach((name, index) => {
            const card = document.createElement('div');
            card.className = 'plot-widget-box jps-attachment-card';
            card.id = 'jps-attachment-card-' + index;
            card.dataset.attachmentName = name;
            const header = document.createElement('div');
            header.className = 'plot-widget-title';
            const nameGroup = document.createElement('span');
            nameGroup.className = 'plot-widget-name';
            const formatBadge = document.createElement('span');
            formatBadge.className = 'jps-file-format';
            formatBadge.id = 'jps-attachment-format-' + index;
            const updateFormat = (format) => {
                formatBadge.textContent = format ? format.toUpperCase() : '';
                formatBadge.hidden = !format;
                formatBadge.title = format ? ideString('formatlabel') + ': ' + format.toUpperCase() : '';
            };
            updateFormat(activejpscontext.files[name].format);
            const label = document.createElement('span');
            label.className = 'jps-attachment-name';
            label.textContent = name;
            const rename = document.createElement('button');
            rename.type = 'button';
            rename.className = 'icon-btn plot-name-edit';
            rename.textContent = '✎';
            rename.id = 'jps-attachment-rename-' + index;
            rename.title = ideString('attachmentrename');
            rename.setAttribute('aria-label', rename.title + ' ' + name);
            rename.onclick = () => {
                try {
                    dataFileManager.rename(activejpscontext.files, name, attachmentsChanged);
                } catch (error) {
                    window.alert(error.message);
                }
            };
            nameGroup.append(formatBadge, label, rename);
            const actions = document.createElement('span');
            const edit = document.createElement('button');
            edit.type = 'button';
            edit.className = 'icon-btn';
            edit.textContent = ideString('edit');
            edit.id = 'jps-attachment-edit-' + index;
            edit.title = ideString('attachmentedit') + ' ' + name;
            edit.onclick = () => dataFileManager.open(activejpscontext.files, attachmentsChanged, {selectedName: name});
            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'icon-btn';
            remove.id = 'jps-attachment-delete-' + index;
            remove.title = ideString('attachmentdelete') + ' ' + name;
            remove.setAttribute('aria-label', remove.title);
            remove.innerHTML = '<i class="fa fa-trash" aria-hidden="true"></i>';
            remove.onclick = () => {
                if (!window.confirm(ideString('deletefileconfirm', name))) {
                    return;
                }
                delete activejpscontext.files[name];
                attachmentsChanged();
            };
            actions.append(edit, remove);
            header.append(nameGroup, actions);
            const viewer = document.createElement('div');
            viewer.className = 'jps-attachment-view';
            viewer.id = 'jps-attachment-view-' + index;
            card.append(header, viewer);
            container.appendChild(card);
            attachmentViews.push(
                dataFileManager.open(activejpscontext.files, attachmentsChanged, {
                    container: viewer,
                    selectedName: name,
                    idPrefix: 'jps-attachment-' + index,
                    draft: drafts.get(name),
                    onContentChange: checkDirty,
                    onFormatChange: updateFormat
                })
            );
        });
        container.scrollTop = scrollTop;
    }

    /** Synchronize attachment cards and the context dirty flag after a saved edit. */
    function attachmentsChanged() {
        renderAttachments();
        checkDirty();
    }

    /**
     * Select a panel and update the corresponding toolbar.
     * @param {string} tab Selected panel.
     * @returns {void}
     */
    function selectObjectTab(tab) {
        activeObjectTab = tab;
        const plots = tab === 'plots';
        el('plotsTab').setAttribute('aria-selected', String(plots));
        el('attachmentsTab').setAttribute('aria-selected', String(!plots));
        el('plotsContainer').hidden = !plots;
        el('attachmentsContainer').hidden = plots;
        el('addPlotBtn').title = plots ? ideString('addplot') : ideString('managelinks');
        el('addPlotBtn').setAttribute('aria-label', el('addPlotBtn').title);
        updateMigratePlotsButton();
        if (!plots) {
            if (!attachmentViews.length) {
                renderAttachments();
            }
        } else {
            renderPlots();
        }
    }

    /**
     * Update the debug UI elements based on the current state.
     * @returns
     */
    function updateDebugUI() {
        const runBtn = el('runBtn');
        const continueBtn = el('continueBtn');
        const stopBtn = el('stopDebugBtn');

        if (breakpointsEnabled && breakpoints.size > 0) {
            continueBtn.disabled = false;
        } else {
            continueBtn.disabled = true;
        }

        if (debugMode) {
            runBtn.disabled = true;
            continueBtn.disabled = false;
            stopBtn.disabled = false;
        } else {
            runBtn.disabled = false;
            stopBtn.disabled = true;
        }
    }

    /**
     * Stop the debug session.
     * @returns
     */
    function stopDebugSession() {
        lastSteps = 0;
        if (!debugMode) {
            return;
        }
        debugMode = false;
        updateDebugUI();
        appendConsoleLine(ideString('console_debugstop'));
        appendConsoleLine(ideString('console_stepsreset'));
    }
    /**
     * Enable debug mode.
     * @returns
     */
    function enterDebugMode() {
        if (debugMode) {
            return;
        }
        lastSteps = 0;
        debugMode = true;
        updateDebugUI();
        appendConsoleLine(ideString('console_debugstart'));
    }
    /**
     *
     * @returns {boolean}
     */
    function hasEmptyVarRow() {
        let empty = false;
        el('inputVarsBody')
            .querySelectorAll('tr')
            .forEach((tr) => {
                const nameInput = tr.querySelector('td:first-child input');
                if (nameInput && !nameInput.value.trim()) {
                    nameInput.classList.add('error');
                    empty = true;
                } else if (nameInput) {
                    nameInput.classList.remove('error');
                }
            });
        return empty;
    }

    /**
     * Run the script in the editor.
     * @param {*} useDebugMode
     * @returns
     */
    async function executeScript(useDebugMode = false) {
        if (!setupValidation(monacoEditor)()) {
            appendConsoleLine(ideString('console_validation'));
            return;
        }

        if (hasEmptyVarRow()) {
            appendConsoleLine(ideString('console_varnames'));
            return;
        }

        let preserveConsole = localStorage.getItem('preserveConsole') === '1';
        if (!preserveConsole && !useDebugMode) {
            const c = el('console');
            c.textContent = '';
        }

        if (!useDebugMode) {
            appendConsoleLine(ideString('console_running'));
        } else {
            appendConsoleLine(ideString('console_continuing'));
        }

        if (breakpointsEnabled && breakpoints.size > 0 && useDebugMode) {
            enterDebugMode();
            appendConsoleLine(ideString('console_breakpoints', [...breakpoints].sort((a, b) => a - b).join(', ')));
        } else {
            stopDebugSession();
        }
        updateContext();
        // Use jpscontext.inputvars as runtime context
        const originalCode = activejpscontext.script || '';
        const codeToRun = debugMode ? injectBreakpoints(originalCode) : originalCode;
        try {
            let payload = new jpscontext({
                ctx_id: activejpscontext.ctx_id,
                uuid: activejpscontext.uuid,
                name: activejpscontext.name,
                description: activejpscontext.description,
                context_version: activejpscontext.context_version,
                script: codeToRun,
                input_vars: activejpscontext.input_vars,
                files: activejpscontext.files,
                plots: activejpscontext.plots
            });
            let data = await runnerFunction(payload);
            // Merge input vars back (they may have changed)

            // Copy outputs into jpscontext
            // activejpscontext.output_vars = data.output_vars || {};
            // activejpscontext.output_console = data.output_console || [];
            // activejpscontext.last_run = data.last_run || null;

            data.script = originalCode; // Restore original code to remove bp calls.
            activejpscontext.merge(data);
            activejpscontext.plots = payload.plots;
            activejpscontext.files = payload.files;
            lastSteps = data.runtimeinfo.steps || 0;
            checkDirty();
            // Render and update context outputs (affect dirty flag).
            renderResult(activejpscontext);

            if (
                activejpscontext.runtimeinfo.terminated &&
                activejpscontext.runtimeinfo.reason &&
                activejpscontext.runtimeinfo.reason.includes('BP Reached')
            ) {
                appendConsoleLine(ideString('console_paused'));
            } else {
                if (debugMode) {
                    appendConsoleLine(ideString('console_complete'));
                    stopDebugSession();
                }
            }
        } catch (e) {
            appendConsoleLine(ideString('console_runtimeerror', e.message));
            if (debugMode) {
                stopDebugSession();
            }
        }
    }
    /**
     * Feed the table with input variables from the context.
     * @param {*jpscontext} context
     */
    function renderInputVars(context) {
        if (!context || !context.input_vars) {
            return;
        }
        const inputVars = context.input_vars || {};
        el('inputVarsBody').innerHTML = '';
        const names = Object.keys(inputVars);
        names.forEach((n) => vars.addVarRow(el('inputVarsBody'), n, inputVars[n]));
    }
    /**
     * Setup action buttons and their handlers.
     * @param {Array} functionList Built-in names supplied by the interpreter.
     * @param {Object} functionHelp Built-in signatures and descriptions.
     */
    function setupActions(functionList, functionHelp) {
        // Initialize input vars from jpscontext.inputvars
        renderInputVars(activejpscontext);
        // Context name input: sync with jpscontext and mark dirty on change
        const nameInput = el('jpsContextName');
        if (nameInput !== null) {
            // NameInput.value = activejpscontext.name || '';
            nameInput.addEventListener('input', () => {
                checkDirty();
            });
        }
        const descriptionInput = el('jpsContextDescription');
        if (descriptionInput) {
            descriptionInput.addEventListener('input', checkDirty);
        }
        const exitBtn = el('exitBtn');
        if (exitBtn !== null) {
            exitBtn.onclick = () => {
                window.close();
            };
        }
        const sharedWarningIcon = el('contextSharedWarningIcon');
        if (sharedWarningIcon) {
            sharedWarningIcon.onclick = () => openContextChangeViewer(sharedWarningIcon);
        }
        const dirtyIndicator = el('dirtyIndicator');
        if (dirtyIndicator) {
            dirtyIndicator.onclick = () => openContextChangeViewer(dirtyIndicator);
            dirtyIndicator.title = getString('dirtyindicator');
            dirtyIndicator.setAttribute('aria-label', getString('dirtyindicator'));
        }
        updateExitSaveButtons();

        // Callback to sync jpscontext.inputvars with user edits and mark dirty
        const updateContextInputVars = () => {
            activejpscontext.input_vars = vars.collectVars(el('inputVarsBody'));
            checkDirty();
        };

        el('inputVarsBody').addEventListener('input', updateContextInputVars);
        el('inputVarsBody').addEventListener('change', updateContextInputVars);

        el('addVarBtn').onclick = () => {
            if (hasEmptyVarRow()) {
                appendConsoleLine(ideString('console_addvarerror'));
                return;
            }
            vars.addVarRow(el('inputVarsBody'), '', '');
            updateContextInputVars();
            checkDirty();
        };
        el('clearVarsBtn').onclick = () => {
            el('inputVarsBody').innerHTML = '';
            updateContextInputVars();
            checkDirty();
        };

        el('runBtn').onclick = () => executeScript(false);
        el('continueBtn').onclick = () => executeScript(true);
        el('stopDebugBtn').onclick = () => stopDebugSession();

        const preserveChk = el('preserveConsoleChk');
        if (preserveChk) {
            let preserveConsole = localStorage.getItem('preserveConsole') === '1';
            preserveChk.checked = preserveConsole;
            preserveChk.onchange = () => {
                preserveConsole = preserveChk.checked;
                localStorage.setItem('preserveConsole', preserveConsole ? '1' : '0');
                appendConsoleLine(
                    ideString('console_preserved', ideString(preserveConsole ? 'console_on' : 'console_off'))
                );
            };
        }

        el('plotsTab').onclick = () => selectObjectTab('plots');
        el('attachmentsTab').onclick = () => selectObjectTab('attachments');
        el('showPlotsBtn').onclick = () => {
            if (activeObjectTab === 'plots') {
                renderPlots();
            } else {
                renderAttachments();
            }
        };
        el('addPlotBtn').onclick = () => {
            if (activeObjectTab === 'attachments') {
                dataFileManager.open(activejpscontext.files, attachmentsChanged);
            } else {
                PlotCodeController.insertNewPlot().catch((error) => window.alert(error.message));
            }
        };
        el('pasteObjectBtn').onclick = () => {
            const operation =
                activeObjectTab === 'plots'
                    ? PlotCodeController.pasteNewPlot()
                    : dataFileManager.paste(activejpscontext.files, attachmentsChanged);
            operation.catch((error) => window.alert(error.message));
        };
        el('migratePlotsBtn').onclick = () => {
            try {
                const script = PlotCodeController.migrateLegacy(monacoEditor.getValue());
                if (script !== null) {
                    monacoEditor.setValue(script);
                    checkDirty();
                }
            } catch (error) {
                window.alert(error.message);
            }
        };

        el('consoleClearBtn').onclick = () => {
            el('console').textContent = '';
        };
        /**
         * Execute a command in the console.
         */
        const cmdInput = el('consoleCmd');
        const completion = el('consoleCompletion');
        const suggestions = el('consoleSuggestions');
        const completionHelp = el('consoleCompletionHelp');
        // The console panel clips overflow, so render the list at document level.
        document.body.appendChild(completion);
        let matches = [];
        let selectedSuggestion = 0;
        let completionStart = 0;
        let completionEnd = 0;

        /** Close the console completion list. */
        function hideSuggestions() {
            completion.hidden = true;
            completionHelp.hidden = true;
            cmdInput.setAttribute('aria-expanded', 'false');
            cmdInput.removeAttribute('aria-activedescendant');
            matches = [];
        }

        /** Place the list next to the command input inside the viewport. */
        function positionSuggestions() {
            const rect = cmdInput.getBoundingClientRect();
            const above = rect.top - 8;
            const below = window.innerHeight - rect.bottom - 8;
            completion.style.maxHeight = '';
            const contentHeight = completion.scrollHeight;
            const placeAbove = below < contentHeight && above > below;
            const height = Math.min(contentHeight, Math.max(0, placeAbove ? above : below));
            completion.style.maxHeight = height + 'px';
            completion.style.width = Math.min(rect.width, 520) + 'px';
            completion.style.left = Math.max(8, rect.left) + 'px';
            completion.style.top = (placeAbove ? rect.top - height - 4 : rect.bottom + 4) + 'px';
        }

        /** Show signature, description and example for the active completion. */
        function updateCompletionHelp() {
            const item = matches[selectedSuggestion];
            completionHelp.replaceChildren();
            if (!item || (!item.description && !item.example && !item.output)) {
                completionHelp.hidden = true;
                return;
            }
            const signature = document.createElement('strong');
            signature.textContent = item.detail || item.name;
            completionHelp.appendChild(signature);
            if (item.description) {
                const description = document.createElement('p');
                description.textContent = item.description;
                completionHelp.appendChild(description);
            }
            if (item.example) {
                const example = document.createElement('pre');
                example.textContent = item.example;
                completionHelp.appendChild(example);
            }
            if (item.output) {
                const resultLabel = document.createElement('strong');
                resultLabel.textContent = ideString('console_output');
                completionHelp.appendChild(resultLabel);
                const result = document.createElement('pre');
                result.textContent = item.output;
                completionHelp.appendChild(result);
            }
            completionHelp.hidden = false;
        }

        /**
         * Insert the selected name at the caret.
         * @param {number} index Suggestion index.
         */
        function chooseSuggestion(index) {
            if (!matches[index]) {
                return;
            }
            const name = matches[index].name;
            cmdInput.value = cmdInput.value.slice(0, completionStart) + name + cmdInput.value.slice(completionEnd);
            const caret = completionStart + name.length;
            cmdInput.setSelectionRange(caret, caret);
            hideSuggestions();
            cmdInput.focus();
        }

        /**
         * Highlight a suggestion and keep it visible.
         * @param {number} index Suggestion index.
         */
        function selectSuggestion(index) {
            selectedSuggestion = (index + matches.length) % matches.length;
            Array.from(suggestions.children).forEach((node, i) => {
                node.setAttribute('aria-selected', String(i === selectedSuggestion));
            });
            const node = suggestions.children[selectedSuggestion];
            cmdInput.setAttribute('aria-activedescendant', node.id);
            node.scrollIntoView({block: 'nearest'});
            updateCompletionHelp();
            positionSuggestions();
        }

        /** Suggest built-ins and names from the current context and script. */
        function updateSuggestions() {
            const caret = cmdInput.selectionStart;
            if (caret !== cmdInput.selectionEnd) {
                hideSuggestions();
                return;
            }
            const before = cmdInput.value.slice(0, caret);
            const token = /(?:[A-Za-z_]\w*\.)*[A-Za-z_]\w*$|(?:[A-Za-z_]\w*\.)+$/.exec(before);
            if (!token) {
                hideSuggestions();
                return;
            }
            const prefix = token[0];
            completionStart = caret - prefix.length;
            completionEnd = caret;
            const available = new Map();
            /**
             * Add a matching candidate only once.
             * @param {string} name Candidate name.
             * @param {string} detail Signature or type.
             * @param {string} description Help text.
             * @param {string} example Usage example.
             * @param {string} output Expected output for the example.
             */
            function add(name, detail = '', description = '', example = '', output = '') {
                if (name.startsWith(prefix) && name !== prefix && !available.has(name)) {
                    available.set(name, {name, detail, description, example, output});
                }
            }
            functionList.forEach((name) => {
                const help = functionHelp[name] || {};
                const fallback = ideString('console_function');
                add(name, help.signature || fallback, help.description || '', help.example || '', help.output || '');
            });
            const context = activejpscontext || {};
            [context.input_vars, context.output_vars, vars.collectVars(el('inputVarsBody'))].forEach((values) => {
                Object.keys(values || {}).forEach((name) => {
                    add(name, ideString('variable'));
                    const value = values[name];
                    if (value && typeof value === 'object' && !Array.isArray(value)) {
                        Object.keys(value).forEach((key) => add(name + '.' + key, ideString('property')));
                    }
                });
            });
            const code = monacoEditor ? monacoEditor.getValue() : '';
            for (const match of code.matchAll(/\b(?:func|function)\s+([A-Za-z_]\w*)\s*\(/g)) {
                add(match[1], ideString('console_scriptfunction'));
            }
            matches = Array.from(available.values())
                .sort((a, b) => a.name.localeCompare(b.name))
                .slice(0, 12);
            suggestions.replaceChildren();
            if (!matches.length) {
                hideSuggestions();
                return;
            }
            matches.forEach((item, index) => {
                const option = document.createElement('div');
                option.id = 'consoleSuggestion' + index;
                option.setAttribute('role', 'option');
                option.setAttribute('aria-selected', 'false');
                option.textContent = item.name;
                const detail = document.createElement('span');
                detail.className = 'console-suggestion-detail';
                detail.textContent = item.detail;
                option.appendChild(detail);
                option.addEventListener('mousedown', (e) => e.preventDefault());
                option.addEventListener('mouseenter', () => selectSuggestion(index));
                option.addEventListener('click', () => chooseSuggestion(index));
                suggestions.appendChild(option);
            });
            completion.hidden = false;
            cmdInput.setAttribute('aria-expanded', 'true');
            selectSuggestion(0);
        }

        cmdInput.addEventListener('input', updateSuggestions);
        cmdInput.addEventListener('click', updateSuggestions);
        cmdInput.addEventListener('blur', hideSuggestions);
        window.addEventListener('resize', () => {
            if (!completion.hidden) {
                positionSuggestions();
            }
        });
        el('consoleExecBtn').onclick = async () => {
            hideSuggestions();
            let cmd = cmdInput.value.trim();
            if (!cmd) {
                appendConsoleLine(ideString('console_empty'));
                return;
            }
            appendConsoleLine('> ' + cmd);
            commandHistory.push(cmd);
            historyIndex = commandHistory.length;
            // If commend does not end with ; add it.
            if (!cmd.endsWith(';')) {
                cmd += ';';
            }
            try {
                // Merge output_vars and input_vars
                const mergedInputVars = {...activejpscontext.output_vars, ...activejpscontext.input_vars};
                const payload = new jpscontext({
                    script: cmd,
                    input_vars: mergedInputVars,
                    files: activejpscontext.files
                });
                const data = await runnerFunction(payload);

                // Append outputs and errors to console.
                (data.output_console || []).forEach((l) => appendConsoleLine(l));
                if (data.runtimeinfo && data.runtimeinfo.error) {
                    appendConsoleLine('ERROR: ' + data.runtimeinfo.error);
                }
                if (data.runtimeinfo && data.runtimeinfo.lastValue !== undefined) {
                    appendConsoleLine('=> ' + JSON.stringify(data.runtimeinfo.lastValue));
                }
                renderOutputVars(data);
            } catch (e) {
                appendConsoleLine(ideString('console_error', e.message));
            }
            cmdInput.value = '';
        };

        cmdInput.onkeydown = (e) => {
            if (!completion.hidden && ['ArrowDown', 'ArrowUp', 'Tab', 'Enter', 'Escape'].includes(e.key)) {
                e.preventDefault();
                if (e.key === 'ArrowDown') {
                    selectSuggestion(selectedSuggestion + 1);
                } else if (e.key === 'ArrowUp') {
                    selectSuggestion(selectedSuggestion - 1);
                } else if (e.key === 'Escape') {
                    hideSuggestions();
                } else {
                    chooseSuggestion(selectedSuggestion);
                }
                return;
            }
            if (e.key === 'Enter') {
                e.preventDefault();
                el('consoleExecBtn').click();
                return;
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                if (historyIndex > 0) {
                    historyIndex--;
                    cmdInput.value = commandHistory[historyIndex];
                    hideSuggestions();
                }
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                if (historyIndex < commandHistory.length - 1) {
                    historyIndex++;
                    cmdInput.value = commandHistory[historyIndex];
                    hideSuggestions();
                } else {
                    historyIndex = commandHistory.length;
                    cmdInput.value = '';
                    hideSuggestions();
                }
            }
        };
    }

    /**
     * Setup the theme toggle button.
     */
    function setupThemeToggle() {
        const btn = el('themeToggleBtn');
        btn.onclick = () => {
            const currentTheme = localStorage.getItem('jpsTheme') || 'dark';
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            setTheme(newTheme);
            localStorage.setItem('jpsTheme', newTheme);
        };
    }
    /**
     * Set the editor and UI theme.
     * @param {string} newTheme 'dark' or 'light'
     */
    function setTheme(newTheme) {
        jpscriptEditor.setTheme(newTheme);
        appendConsoleLine(ideString('console_theme', newTheme));
    }
    let prevEditorW = null;
    let prevPlotW = null;
    /**
     * Lock plot panel size if editor pane is at minimum width.
     */
    function lockPlotIfEditorAtMin() {
        const editor = el('editorPane');
        // Const varsG = el('varsGroup');
        const plot = el('plotPanel');
        if (!editor || !plot) {
            return;
        }
        const minEditor = 160;
        const editorW = editor.getBoundingClientRect().width;
        const plotW = plot.getBoundingClientRect().width;

        if (prevEditorW === null) {
            prevEditorW = editorW;
            prevPlotW = plotW;
            return;
        }

        if (editorW <= minEditor + 0.5 && plotW > prevPlotW) {
            plot.style.flexBasis = prevPlotW + 'px';
            plot.style.width = prevPlotW + 'px';
        } else {
            if (Math.abs(editorW - prevEditorW) > 0.5) {
                prevEditorW = editorW;
                prevPlotW = plotW;
            }
        }
    }

    /**
     * Update jpscontext from editor and inputs.
     */
    function updateContext() {
        // Update script from editor
        if (monacoEditor) {
            activejpscontext.script = monacoEditor.getValue();
        }
        // Update input vars from table
        activejpscontext.input_vars = vars.collectVars(el('inputVarsBody'));
        // Update name from input
        const nameInput = el('jpsContextName');
        if (nameInput) {
            activejpscontext.name = nameInput.value;
        }
        const descriptionInput = el('jpsContextDescription');
        if (descriptionInput) {
            activejpscontext.description = descriptionInput.value;
        }
    }
    /**
     * Get a deep copy of the current updated jpscontext .
     * @returns {object} Deep copy of jpscontext.
     */
    function getContext() {
        updateContext();
        return activejpscontext.clone();
    }
    /**
     * Replace current jpscontext object and refresh editor/inputs.
     * @param {jpscontext} ctx
     */
    function setContext(ctx) {
        if (ctx === null || typeof ctx !== 'object') {
            return;
        }
        attachmentViews.forEach((view) => view.close());
        attachmentViews = [];
        activejpscontext = new jpscontext(ctx);
        objectIdentity.reset({plots: activejpscontext.plots, files: activejpscontext.files});
        PlotCodeController.setContext(activejpscontext, () => {
            lastPlotDefs = PlotCodeController.ids().map((id) => PlotCodeController.resolved(id));
            renderPlots();
            checkDirty();
        });
        // Keep a copy of saved context for dirty check.
        clearDirty();
        // Sync editor content if present
        // Sync name field if present
        const nameInput = el('jpsContextName');
        if (nameInput && typeof activejpscontext.name === 'string') {
            nameInput.value = activejpscontext.name;
        }
        const descriptionInput = el('jpsContextDescription');
        if (descriptionInput) {
            descriptionInput.value = activejpscontext.description || '';
        }
        // Render uuid if present.
        const uuidSpan = el('jpscontext_uuid_badge');
        if (uuidSpan && typeof activejpscontext.uuid === 'string') {
            uuidSpan.textContent = 'UUID: ' + activejpscontext.uuid + ' · v' + activejpscontext.context_version;
        } else if (uuidSpan) {
            uuidSpan.textContent = ideString('uuidpending');
        }
        const sharedWarning = el('contextSharedWarningIcon');
        if (sharedWarning) {
            sharedWarning.title = activejpscontext.sharedwarning || '';
            sharedWarning.setAttribute('aria-label', getString('sharedwarningicon'));
            sharedWarning.hidden = !activejpscontext.sharedwarning;
        }
        // Render input vars.
        renderInputVars(activejpscontext);
        // Load code in editor.
        monacoEditor.setValue(activejpscontext.script);
        // Render output vars and plots if provided
        renderResult(activejpscontext);
        renderAttachments();
    }

    /**
     * Set or update the Save&Exit callback at runtime.
     * @param {function|null} cb
     */
    function setIDECallback(cb) {
        if (typeof cb == 'function') {
            onIDECallback = (jpscontext, action) => cb(jpscontext, action);
            hasCallback = true;
        }
        // Set Save as a copy button callbacks and events..
        const saveCopyBtn = el('saveCopyBtn');
        if (saveCopyBtn !== null) {
            saveCopyBtn.onclick = async () => {
                // Update name from input before exit
                const nameInput = el('jpsContextName');
                if (nameInput) {
                    activejpscontext.name = nameInput.value;
                }
                const copy = getContext();
                copy.ctx_id = null;
                copy.uuid = null;
                copy.context_version = 0;
                try {
                    const newctx = await onIDECallback(copy, 'save');
                    if (newctx) {
                        setContext(newctx);
                    }
                } catch (e) {
                    window.console.error('Save as copy error: ' + e.message);
                }
            };
        }
        // Update Exit button callback. Call with null context.
        const exitBtn = el('exitBtn');
        if (exitBtn !== null) {
            exitBtn.onclick = async () => {
                const context = getContext();
                checkDirty();
                if (!isDirtyFlag) {
                    onIDECallback(context, 'exit');
                    return;
                }
                const previous = savedcontext ? savedcontext.clone() : {};
                const action = await ContextDiff.review(
                    contextReviewOptions(
                        context,
                        previous,
                        exitBtn,
                        getString('unsavedtitle'),
                        getString('unsavedmessage'),
                        [
                            {value: 'cancel', label: getString('cancel'), className: 'btn btn-outline-secondary'},
                            {value: 'discard', label: getString('discardexit'), className: 'btn btn-outline-danger'},
                            {value: 'save', label: getString('saveandexit'), className: 'btn btn-primary'}
                        ]
                    )
                );
                if (action === 'cancel' || action === null) {
                    return;
                }
                try {
                    if (action === 'save') {
                        const saved = await onIDECallback(context, 'save');
                        if (!saved) {
                            return;
                        }
                        setContext(saved);
                        clearDirty();
                    }
                    onIDECallback(action === 'save' ? getContext() : context, 'exit');
                } catch (e) {
                    window.console.error('Exit error: ' + e.message);
                }
            };
        }
        // Update Save button callback.
        const saveBtn = el('saveBtn');
        if (saveBtn !== null) {
            saveBtn.onclick = async () => {
                // Update name from input before save
                const nameInput = el('jpsContextName');
                if (nameInput) {
                    activejpscontext.name = nameInput.value;
                }
                try {
                    const saved = await onIDECallback(getContext(), 'save');
                    if (saved) {
                        setContext(saved);
                    }
                } catch (e) {
                    window.console.error('Save error: ' + e.message);
                }
            };
        }
        // Reflect current state
        updateExitSaveButtons();
    }
    /**
     * Wait for the Monaco editor to be ready.
     * @param {function} cb
     * @param {*} timeoutMs
     */
    function waitMonaco(cb, timeoutMs) {
        var t0 = Date.now();
        (function poll() {
            if (window.monaco && window.__monaco_ready__) {
                cb();
                return;
            }
            if (Date.now() - t0 > (timeoutMs || 8000)) {
                cb();
                return;
            }
            setTimeout(poll, 20);
        })();
    }
    /**
     * Call init_IDE when Monaco is ready.
     * @param {object} initialjpscontext Initial context.
     * @param {string} controllerurlParam URL of the controller for load/save contexts and run tasks.
     * @param {function} [callback] Optional callback invoked on Exit save dirty etc.
     */
    function initAfterMonaco(initialjpscontext, controllerurlParam, callback) {
        waitMonaco(() => {
            init_IDE(initialjpscontext, controllerurlParam, callback);
        }, 8000);
    }
    /**
     * Initialize the app.
     * runnerFunction is provided to run the JPScript context.
     *  Input: jpscontext with script and input_vars.
     *  Output:
     *  [
     *          'terminated' => false,
     *           'vars'       => $env->allGlobals(),
     *           'output'     => $output,
     *           'steps'      => $this->interp->getStepCount(),
     *           'lastValue'   => $this->interp->getLastEvalResult(),
     *           'line'       => $this->getCurrentLine(),
     *           'col'        => $this->getCurrentCol(),
     *   ];
     *  On error:
     *  {
     *    'terminated' => true,
     *    'reason' => 'Exception',
     *    'error' => $e->getMessage(),
     *    'type' => get_class($e),
     *  }
     *
     * @param {object} initialjpscontext Initial context.
     * @param {function} runnerFunctionParam to run the JPScript context.
     * @param {function} [callbacks] Optional callback invoked for saving, loading, etc...
     */
    async function init_IDE(initialjpscontext, runnerFunctionParam, callbacks) {
        if (typeof Split !== 'function') {
            window.console.error('Split AMD module failed');
            return;
        }
        showLoading();
        // Store runner function.
        runnerFunction = runnerFunctionParam;
        // Try to load capabilities from controller.
        let functionlist = [];
        let functionHelp = {};
        try {
            let payload = new jpscontext({
                script: "functions = info('functions'); functionHelp = info('functionHelp');",
                input_vars: []
            });

            let data = await runnerFunction(payload);
            window.console.log('Controller capabilities loaded.', data);
            functionlist = data.output_vars.functions || [];
            functionHelp = data.output_vars.functionHelp || {};
        } catch (e) {
            window.console.error('Error connecting to controller: ' + e.message);
            throw new Error(ideString('controllerconnectionerror', e.message));
        }
        // Initialize the editor.
        let code = ''; // Activejpscontext.script || '';
        monacoEditor = jpscriptEditor.createEditor('editor', code, toggleBreakpoint, functionlist, functionHelp);
        PlotCodeController.init(monacoEditor);
        setupValidation(monacoEditor);

        setupSplits();
        // Setup buttons and actions
        setupActions(functionlist, functionHelp);
        setupThemeToggle();
        updateDebugUI();
        lockPlotIfEditorAtMin();
        window.addEventListener('resize', lockPlotIfEditorAtMin);

        const editorPane = el('editorPane');
        const errorList = el('errorList');
        const ro = new ResizeObserver(() => {
            const h = editorPane.clientHeight;
            const target = Math.min(160, Math.max(80, h * 0.25));
            errorList.style.maxHeight = target + 'px';
        });
        ro.observe(editorPane);
        // Set callback if provided.
        setIDECallback(callbacks);
        // Set initial context.
        setContext(initialjpscontext);
        hideLoading();
    }
    /**
     * Setup the Split.js panes.
     */
    function setupSplits() {
        Split(['#topGroup', '#consolePanel'], {
            direction: 'vertical',
            sizes: [70, 30],
            minSize: [150, 100],
            gutterSize: 6
        });

        Split(['#editorPane', '#varsGroup', '#plotPanel'], {
            direction: 'horizontal',
            sizes: [50, 20, 30],
            minSize: [160, 180, 220],
            gutterSize: 6,
            onDrag: lockPlotIfEditorAtMin,
            onDragEnd: lockPlotIfEditorAtMin
        });

        Split(['#inputVarsPanelContainer', '#outputVarsPanelContainer'], {
            direction: 'vertical',
            sizes: [40, 60],
            minSize: [100, 120],
            gutterSize: 6
        });
    }
    /**
     * Show the loading spinner.
     */
    function showLoading() {
        const el = document.getElementById('jpsLoading');
        if (el) {
            el.classList.remove('hide');
        }
    }
    /**
     * Hide the loading spinner.
     */
    function hideLoading() {
        const el = document.getElementById('jpsLoading');
        if (el) {
            el.classList.add('hide');
        }
    }

    /**
     * Compare savedcontext and jpscontext.
     * If different, mark the current context as modified and refresh Save buttons.
     */
    function checkDirty() {
        // Activa el guard de cierre al iniciar.
        updateContext();
        const wasDirty = isDirtyFlag;
        isDirtyFlag = !ContextDiff.areEqual(savedcontext, activejpscontext);
        if (isDirtyFlag && !wasDirty) {
            onIDECallback(activejpscontext, 'dirty');
        }
        updateExitSaveButtons();
        return isDirtyFlag;
    }
    /**
     * Clear the modified flag, take a copy of the context and refresh Save buttons.
     * Call after a successful save.
     */
    function clearDirty() {
        savedcontext = activejpscontext.clone();
        isDirtyFlag = false;
        updateExitSaveButtons();
    }
    /**
     * Enable/disable Save and Save&Exit buttons based on dirty state and callback availability.
     */
    function updateExitSaveButtons() {
        const saveBtn = el('saveBtn');
        const saveCopyBtn = el('saveCopyBtn');
        const dirtyIndicator = el('dirtyIndicator');
        if (dirtyIndicator) {
            dirtyIndicator.hidden = !isDirtyFlag;
        }
        const canSave = isDirtyFlag && hasCallback;
        saveBtn.disabled = !canSave;
        saveCopyBtn.disabled = !canSave;
        if (!hasCallback) {
            saveBtn.title = ideString('savedisconnected');
            saveCopyBtn.title = ideString('savecopydisconnected');
        } else if (isDirtyFlag) {
            saveBtn.title = ideString('savechanges');
            saveCopyBtn.title = ideString('savecopytitle');
        } else {
            saveBtn.title = ideString('nochanges');
            saveCopyBtn.title = ideString('nochanges');
        }
    }
    /**
     * Show a toast message (scoped to the editor body).
     * @param {string} message
     * @param {('info'|'success'|'error')} [type='info']
     * @param {number} [durationMs=2500]
     */
    function showToast(message, type = 'info', durationMs = 2500) {
        const host = document.body; // The standalone editor adds the jps-editor-page body class.
        let container = document.getElementById('jpsToastContainer');
        if (!container) {
            container = document.createElement('div');
            container.id = 'jpsToastContainer';
            container.style.cssText =
                'position:fixed;bottom:12px;left:12px;display:flex;flex-direction:column;gap:8px;z-index:9999;';
            host.appendChild(container);
        }
        const toast = document.createElement('div');
        const bg =
            type === 'success'
                ? 'rgba(45,125,45,0.9)'
                : type === 'error'
                  ? 'rgba(194,34,34,0.9)'
                  : 'rgba(13,125,218,0.9)';
        const border = '1px solid var(--border)';
        toast.className = 'jps-toast';
        toast.style.cssText = `max-width: 480px; color: #fff; background:${bg}; ${border}; '
        + ' padding:8px 12px; border-radius:6px; box-shadow: 0 2px 6px rgba(0,0,0,.35); font-size:12px;`;
        toast.textContent = message;
        container.appendChild(toast);
        setTimeout(() => {
            toast.style.transition = 'opacity .2s ease';
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 200);
        }, durationMs);
    }

    /**
     * Exported function to update Save buttons enabled state.
     */
    return {
        init: initAfterMonaco,
        showLoading: showLoading,
        hideLoading: hideLoading,
        getContext: getContext,
        setContext: setContext,
        setIDECallback: setIDECallback,
        isDirty: function () {
            return !!isDirtyFlag;
        },
        showToast: showToast
    };
});
