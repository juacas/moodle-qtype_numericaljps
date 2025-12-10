/**
 * jpscriptIDE.js
 * Main application module for the JPScript web IDE.
 * Accept a callback on exit to save the context.
 */

/* global monaco */
define('jpscriptIDE', [
  'qtype_numericaljps/jps/split-amd',
  'qtype_numericaljps/jps/jpscriptEditor',
  'qtype_numericaljps/jps/jpscriptValidation',
  'qtype_numericaljps/jps/varsManager',
  'jquery'
],
(Split, jpscriptEditor, validation, vars) => {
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
    let jpscontext = {
      ctx_id: null,
      name: '',
      context_version: 1,
      last_run: null,
      script: '',
      input_vars: {},
      output_vars: {},
      output_console: [],
      output_plots: []
    };
    /**
     * Last saved context for dirty check.
     */
    let savedcontext = null;
    /**
     * Shortcut to get element by id.
     * @param {*} id
     * @returns
     */
    function el(id) { return document.getElementById(id); }

    let lastVarsRef = {};
    let lastPlotDefs = {};
    let commandHistory = [];
    let historyIndex = -1;
    let breakpoints = new Set();
    let breakpointsEnabled = true;
    let lastSteps = 0;
    let breakpointDecorations = [];
    let debugMode = false;
    let monacoEditor = null;
    // Track modifications to context/script.
    let isDirtyFlag = false;
    // Callback invoked on exit/save. Signature: function(context, exit)
    let onIDECallback = () => {};
    let hasCallback = false;
    /** Url of the endpoint for load/save contexts and run tasks */
    let controllerurl = null;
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
      appendConsoleLine(`Breakpoint line ${lineNumber}: ${breakpoints.has(lineNumber) ? 'ON' : 'OFF'}`);
    }
    /**
     * Update the visual decorations for breakpoints in the editor.
     */
    function updateBreakpointDecorations() {
      if (!monacoEditor) {return;}
      const decorations = [];
      for (const line of breakpoints) {
        decorations.push({
          range: new monaco.Range(line, 1, line, 1),
          options: {
            isWholeLine: true,
            className: breakpointsEnabled ? 'breakpoint-line' : 'breakpoint-line-disabled',
            linesDecorationsClassName: breakpointsEnabled ? 'breakpoint-decoration' : 'breakpoint-decoration-disabled',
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
      if (!breakpointsEnabled || breakpoints.size === 0) {return code;}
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
        const { markers, errors } = validation.validate(editor.getValue());
        monaco.editor.setModelMarkers(editor.getModel(), 'jpscriptValidation', markers);
        const ul = el('errorList'); ul.innerHTML = '';
        errors.forEach(err => { const li = document.createElement('li'); li.textContent = err; ul.appendChild(li); });
        return errors.length === 0;
      }
      // Mark dirty on content change.
      editor.onDidChangeModelContent(() => { run(); markDirty(); });
      run();
      return run;
    }

    /**
     * Append a line to the console output.
     * @param {string} line - The line to append.
     */
    function appendConsoleLine(line) {
      const c = el('console');
      c.textContent = c.textContent ? c.textContent + '\n' + line : line;
    }

    /**
     * Render the variables in the output panel.
     * @param {Object} varsObj - The variables object to render.
     */
    function renderVars(varsObj) {
      const container = el('outputVarsPanel');
      container.innerHTML = '';
      const table = document.createElement('table');
      table.id = 'outputVarsTable';
      table.innerHTML = '<thead><tr><th style="width:30%">Name</th><th style="width:15%">Type</th><th>Value</th></tr></thead>';
      const tbody = document.createElement('tbody');

      /**
       * Detect the type of a variable array, object or primitive.
       * @param {*} v - The variable to detect the type of.
       * @returns {string} - The type of the variable.
       */
      function detectType(v) {
        if (Array.isArray(v)) {return 'array';}
        if (v === null) {return 'null';}
        return typeof v === 'object' ? 'object' : typeof v;
      }
      Object.keys(varsObj).forEach(name => {
        const v = varsObj[name];
        const type = detectType(v);
        const tr = document.createElement('tr');
        const tdName = document.createElement('td');
        const tdType = document.createElement('td');
        const tdVal = document.createElement('td');
        tdName.textContent = name;
        tdType.textContent = type;
        if (type === 'array' || type === 'object') {
          const details = document.createElement('details');
          details.className = 'output-array';
          const summary = document.createElement('summary');
          summary.textContent = type === 'array' ? `Array(${v.length})` : 'Object';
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

    /**
     * Render the result output, errors, and variables.
     * @param {Object|null} d - The result data object.
     * @param {Object} ctx - The context object.
     */
    function renderResult(d, ctx) {

      const c = el('console');
      c.textContent = '';
      if (d !== null) {
        (d.output || []).forEach(l => appendConsoleLine(l));
        if (d.error) { appendConsoleLine('ERROR: ' + d.error);}
        appendConsoleLine('--- Run Summary ---');
        if (d.terminated) {
          appendConsoleLine('Stopped. Reason: ' + (d.reason ?? '') + " ");
        }
        appendConsoleLine(" Line: " + (d.line ?? '-') + ' Col:' + (d.col ?? '-')
              + ' Steps: ' + (d.steps ?? '-')
              + " Server time: " + (d.executionTimeMs ?? '-') + ' ms');
        if (d.lastValue !== undefined) {
          appendConsoleLine('Last value: ' + JSON.stringify(d.lastValue));
        }
      }

      renderVars(ctx.output_vars || {});
      lastVarsRef = ctx.output_vars || {};

      // PlotDefs can be array or object with named plots.
      if (Array.isArray(ctx.output_vars.plotdefs)) {
        // Directly use the array keys are 0,1,2,...
        lastPlotDefs = ctx.output_vars.plotdefs;
      } else if (typeof ctx.output_vars.plotdefs === 'object' && ctx.output_vars.plotdefs !== null) {
        // Get properties values as array.
        lastPlotDefs = Object.values(ctx.output_vars.plotdefs);
      } else {
        lastPlotDefs = [];
      }
      if (lastPlotDefs.length) {
        appendConsoleLine('Plots available: ' + lastPlotDefs.length);
        renderPlots();
      }
      c.scrollTop = c.scrollHeight;
    }

    /**
     * Clear all plots from the plots container.
     * @returns
     */
    function clearPlots() {
      el('plotsContainer').innerHTML = '';
    }
    /**
     * Render the plots based on the last plot definitions.
     * @returns
     */
    function renderPlots() {
      const panel = el('plotPanel');
      if (!lastPlotDefs.length) {
        appendConsoleLine('No plots in result.');
        panel.style.display = 'none';
        return;
      }
      panel.style.display = 'flex';
      clearPlots();
      require(['qtype_numericaljps/jps/mathPlotWidget'], function (MathPlotWidget) {
        lastPlotDefs.forEach((def, i) => {
          const box = document.createElement('div');
          box.className = 'plot-widget-box';
          const title = document.createElement('div');
          title.className = 'plot-widget-title';
          title.innerHTML = '<span>'
                          + (def.name ? def.name : 'Plot #' + (i + 1))
                          + (def.title ? ' - ' + def.title : '')
                          + '</span><button class="icon-btn" title="Remove this plot">✖</button>';
          const canvas = document.createElement('div');
          canvas.className = 'plot-widget-canvas';
          box.appendChild(title);
          box.appendChild(canvas);
          el('plotsContainer').appendChild(box);
          const opts = Object.assign({
            width: 'auto',
            height: 'auto',
            autoScale: true,
            showGrid: true,
            margin: { top: 15, right: 20, bottom: 40, left: 40 },
            highlightAxes: true,
            highlightAxesColor: '#333',
            highlightAxesWidth: 2,
            highlightAxesOpacity: 0.8,
            enableZoomPan: true,
            zoomScaleExtent: [1, 10],
            axes: { xLabel: 'x', yLabel: 'f(x)' },
            showCursorReadout: true
          }, def);
          new MathPlotWidget(canvas, opts);
          title.querySelector('button').onclick = () => { box.remove(); };
        });
      });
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
      if (!debugMode) { return; }
      debugMode = false;
      updateDebugUI();
      appendConsoleLine('--- Debug session stopped ---');
      appendConsoleLine('Steps reset to 0');
    }
    /**
     * Enable debug mode.
     * @returns
     */
    function enterDebugMode() {
      if (debugMode) { return; }
      lastSteps = 0;
      debugMode = true;
      updateDebugUI();
      appendConsoleLine('--- Debug mode activated ---');
    }
     /**
       *
       * @returns {boolean}
       */
    function hasEmptyVarRow() {
      let empty = false;
      el('inputVarsBody').querySelectorAll('tr').forEach(tr => {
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
        appendConsoleLine('Validation errors: fix the script before running.');
        return;
      }

      if (hasEmptyVarRow()) {
        appendConsoleLine('Fill all variable names before running.');
        return;
      }

      let preserveConsole = localStorage.getItem('preserveConsole') === '1';
      if (!preserveConsole && !useDebugMode) {
        const c = el('console');
        c.textContent = '';
      }

      if (!useDebugMode) {
        appendConsoleLine('--- Running script ---');
      } else {
        appendConsoleLine('--- Continuing to next breakpoint ---');
      }

      if (breakpointsEnabled && breakpoints.size > 0 && useDebugMode) {
        enterDebugMode();
        appendConsoleLine(`Breakpoints active at lines: ${[...breakpoints].sort((a, b) => a - b).join(', ')}`);
      } else {
        stopDebugSession();
      }
      updateContext();
      // Use jpscontext.inputvars as runtime context
      const originalCode = jpscontext.script || '';
      const codeToRun = debugMode ? injectBreakpoints(originalCode) : originalCode;
      const payload = {
        script: codeToRun,
        context: { vars: jpscontext.input_vars }
      };

      try {
        const res = await fetch(
          controllerurl,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
          }
        );
        const data = await res.json();
        lastSteps = data.steps || 0;
        markDirty();

        // Copy outputs into jpscontext
        jpscontext.output_vars = data.vars || {};
        jpscontext.output_console = data.output || [];
        jpscontext.last_run = Date.now();
        // Render and update context outputs (affect dirty flag).
        renderResult(data, jpscontext);

        if (data.terminated && data.reason && data.reason.includes('BP Reached')) {
          appendConsoleLine('⏸ Paused at breakpoint. Click ⏭ to continue or ⏹ to stop.');
        } else {
          if (debugMode) {
            appendConsoleLine('✓ Script completed');
            stopDebugSession();
          }
        }
      } catch (e) {
        appendConsoleLine('Runtime error: ' + e.message);
        if (debugMode) {
          stopDebugSession();
        }
      }
    }
    /**
     * Setup action buttons and their handlers.
     * @param {*} runValidation
     */
    function setupActions(runValidation) {
      // Initialize input vars from jpscontext.inputvars
      el('inputVarsBody').innerHTML = '';
      const initialVars = jpscontext.input_vars || {};
      const names = Object.keys(initialVars);
      names.forEach(n => vars.addVarRow(el('inputVarsBody'), n, String(initialVars[n])));

      // Context name input: sync with jpscontext and mark dirty on change
      const nameInput = el('jpsContextName');
      if (nameInput !== null) {
        nameInput.value = jpscontext.name || '';
        nameInput.addEventListener('input', () => { jpscontext.name = nameInput.value; markDirty(); });
      }
      const exitBtn = el('exitBtn');
      if (exitBtn !== null) {
        exitBtn.onclick = () => { window.close(); };
      }

      updateExitSaveButtons();

      // Sync jpscontext.inputvars with user edits and mark dirty
      const updateContextInputVars = () => {
        jpscontext.input_vars = vars.collectVars(el('inputVarsBody')); markDirty();
      };

      el('inputVarsBody').addEventListener('input', updateContextInputVars);
      el('inputVarsBody').addEventListener('change', updateContextInputVars);

      el('addVarBtn').onclick = () => {
        if (hasEmptyVarRow()) { appendConsoleLine('Cannot add variable: fill empty name first.'); return; }
        vars.addVarRow(el('inputVarsBody'), '', ''); updateContextInputVars(); markDirty();
      };
      el('clearVarsBtn').onclick = () => { el('inputVarsBody').innerHTML = ''; updateContextInputVars(); markDirty(); };

      el('sampleBtn').onclick = () => {
        // Load sample script from URL.
        fetch('sample.jps')
          .then(response => response.text())
          .then(text => {
            monacoEditor.setValue(text);
            el('inputVarsBody').innerHTML = '';
            vars.addVarRow(el('inputVarsBody'), 'counter', '0');
            jpscontext.input_vars = vars.collectVars(el('inputVarsBody'));
            lastVarsRef = {};
            lastPlotDefs = [];
            clearPlots();
            el('plotPanel').style.display = 'none';
            breakpoints.clear();
            updateBreakpointDecorations();
            stopDebugSession();
            runValidation();
            el('console').textContent = '';
            markDirty();
        }).catch(err => { appendConsoleLine('Error loading sample script: ' + err.message); });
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
          appendConsoleLine('Preserve Console: ' + (preserveConsole ? 'ON' : 'OFF'));
        };
      }

      el('showPlotsBtn').onclick = () => { renderPlots(); };
      el('clearPlotsBtn').onclick = () => {
        clearPlots();
        el('plotPanel').style.display = 'none';
        appendConsoleLine('Plots cleared.');
      };

      el('consoleClearBtn').onclick = () => { el('console').textContent = ''; };
      /**
       * Execute a command in the console.
       */
      const cmdInput = el('consoleCmd');
      el('consoleExecBtn').onclick = async () => {
        let cmd = cmdInput.value.trim();
        if (!cmd) {
          appendConsoleLine('Empty command.');
          return;
        }
        appendConsoleLine('> ' + cmd);
        commandHistory.push(cmd);
        historyIndex = commandHistory.length;
        // If commend does not end with ; add it.
        if (!cmd.endsWith(';')) {
          cmd += ';';
        }
        const payload = { script: cmd, context: { vars: lastVarsRef } };
        try {
          const res = await fetch(
            controllerurl,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(payload)
            }
          );
          const data = await res.json();
          (data.output || []).forEach(l => appendConsoleLine(l));
          if (data.error) {appendConsoleLine('ERROR: ' + data.error);
            appendConsoleLine('ERROR: ' + data.error);
          }
          if (data.lastValue !== undefined) {
            appendConsoleLine('=> ' + JSON.stringify(data.lastValue));
          }
          lastVarsRef = data.vars || lastVarsRef;
          renderVars(lastVarsRef);
        } catch (e) {
          appendConsoleLine('Console error: ' + e.message);
        }
        cmdInput.value = '';
      };

      cmdInput.onkeydown = (e) => {
        if (e.key === 'Enter') { el('consoleExecBtn').click(); return; }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          if (historyIndex > 0) {
            historyIndex--;
            cmdInput.value = commandHistory[historyIndex];
          }
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          if (historyIndex < commandHistory.length - 1) {
            historyIndex++;
            cmdInput.value = commandHistory[historyIndex];
          } else {
            historyIndex = commandHistory.length;
            cmdInput.value = '';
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
        appendConsoleLine('Theme: ' + newTheme);
    }
      let prevEditorW = null;
      let prevPlotW = null;
      /**
       * Lock plot panel size if editor pane is at minimum width.
       */
      function lockPlotIfEditorAtMin() {
        const editor = el('editorPane');
        // const varsG = el('varsGroup');
        const plot = el('plotPanel');
        if (!editor || !plot) {return;}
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
        jpscontext.script = monacoEditor.getValue();
      }
      // Update input vars from table
      jpscontext.input_vars = vars.collectVars(el('inputVarsBody'));
      // Update name from input
      const nameInput = el('jpsContextName');
      if (nameInput) {
        jpscontext.name = nameInput.value;
      }
      jpscontext.output_vars = lastVarsRef;
    }
    /**
     * Get a deep copy of the current jpscontext.
     * @returns {object} Deep copy of jpscontext.
     */
    function getContext() {
      updateContext();
      return JSON.parse(JSON.stringify(jpscontext));
    }
    /**
     * Replace current jpscontext object and refresh editor/inputs.
     * @param {object} ctx
     */
    function setContext(ctx) {
      if (ctx === null || typeof ctx !== 'object') {return;}
      // Mutate jpscontext copying only known properties.
      Object.assign(jpscontext, {
        ctx_id: ctx.ctx_id ?? null,
        name: ctx.name ?? '',
        context_version: ctx.context_version ?? 1,
        script: ctx.script ?? '',
        input_vars: ctx.input_vars ?? {},
        output_vars: ctx.output_vars ?? {},
        output_console: ctx.output_console ?? [],
        output_plots: ctx.output_plots ?? []
      });
      // Keep a copy of saved context for dirty check.
      clearDirty();
      // Sync editor content if present
      monacoEditor.setValue(ctx.script);
      // Sync name field if present
      const nameInput = el('jpsContextName');
      if (nameInput && typeof ctx.name === 'string') {
        nameInput.value = ctx.name;
      }
      // Rebuild input vars table if provided
      if (ctx.input_vars) {
        const body = el('inputVarsBody');
        body.innerHTML = '';
        Object.keys(ctx.input_vars).forEach(n => vars.addVarRow(body, n, String(ctx.input_vars[n])));
      }
      // Render output vars if provided
      renderResult(null, ctx);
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
      // Set Save&Exit button callbacks and events..
      const saveexitBtn = el('saveexitBtn');
      if (saveexitBtn !== null) {
        saveexitBtn.onclick = () => {
          // Update name from input before exit
          const nameInput = el('jpsContextName');
          if (nameInput) { jpscontext.name = nameInput.value; }
          try {
            onIDECallback(getContext(), 'save');
            onIDECallback(getContext(), 'exit');
            clearDirty();
          } catch (e) {
            window.console.error('Exit error: ' + e.message);
          }
        };
      }
      // Update Exit button callback. Call with null context.
      const exitBtn = el('exitBtn');
      if (exitBtn !== null) {
        exitBtn.onclick = () => {
          try {
            onIDECallback(getContext(), 'exit');
            } catch (e) {
              window.console.error('Exit error: ' + e.message);
            }
        };
      }
      // Update Save button callback.
      const saveBtn = el('saveBtn');
      if (saveBtn !== null) {
        saveBtn.onclick = () => {
          // Update name from input before save
          const nameInput = el('jpsContextName');
          if (nameInput) { jpscontext.name = nameInput.value; }
          try {
            onIDECallback(getContext(), 'save');
            clearDirty();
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
     * @param {object} initialjpscontext Initial context.
     * @param {string} controllerurlParam URL of the controller for load/save contexts and run tasks.
     * @param {function} [callbacks] Optional callback invoked on Exit button.
     */
    async function init_IDE(initialjpscontext, controllerurlParam, callbacks) {
      if (typeof Split !== 'function') {
        window.console.error('Split AMD module failed');
        return;
      }

      controllerurl = controllerurlParam;
      // Parse json if it is a string.
      if (typeof initialjpscontext === 'string') {
        try {
          initialjpscontext = JSON.parse(initialjpscontext);
        } catch (e) {
          appendConsoleLine('Error parsing initial jpscontext: ' + e.message);
          initialjpscontext = {};
        }
      }
      // Try to load capabilities from controller.
      let functionlist = [];
      const payload = { script: "functions = info('functions');", context: { vars: [] } };
      try {
        const res = await fetch(
          controllerurl,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          }
        );
      const data = await res.json();
      functionlist = data.vars.functions || [];
      } catch (e) {
        window.console.error('Error connecting to controller: ' + e.message);
      }
      // Initialize the editor.
      let code = jpscontext.script || '';
      monacoEditor = jpscriptEditor.createEditor('editor', code, toggleBreakpoint, functionlist);
      const runValidation = setupValidation(monacoEditor);

      setupSplits();
      // Setup buttons and actions
      setupActions(runValidation);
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
      // Set initial context.
      setContext(initialjpscontext);
      // Set callback if provided.
      setIDECallback(callbacks);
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

      Split(['#inputVarsPanel', '#outputVarsPanel'], {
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
      if (el) { el.classList.remove('hide'); }
    }
    /**
     * Hide the loading spinner.
     */
    function hideLoading() {
      const el = document.getElementById('jpsLoading');
      if (el) { el.classList.add('hide'); }
    }

    /**
     * Compare savedcontext and jpscontext.
     * If different, mark the current context as modified and refresh Save buttons.
     */
    function markDirty() {
      if (isDirtyFlag == false) {
        // Activa el guard de cierre al iniciar.
        updateContext();
        if (!compareContexts(savedcontext, jpscontext)) {
          isDirtyFlag = true;
          onIDECallback(jpscontext, 'dirty');
          updateExitSaveButtons();
        }
      }
    }
    /**
     * Compare contexts field by field.
     * @param {object} ctx1
     * @param {object} ctx2
     * @returns {boolean} true if equal, false if different.
     */
    function compareContexts(ctx1, ctx2) {
      if (!ctx1 || !ctx2) {return false;}
      // Compare only relevant fields.
      const keys = ['ctx_id', 'context_version', 'script', 'input_vars', 'output_vars', 'output_console', 'output_plots'];
      for (const key of keys) {
        const val1 = ctx1[key];
        const val2 = ctx2[key];
        const valStr1 = (typeof val1 === 'string') ? val1 : JSON.stringify(val1);
        const valStr2 = (typeof val2 === 'string') ? val2 : JSON.stringify(val2);
        if (valStr1 !== valStr2) {
          return false;
        }
      }
      return true;
    }
    /**
     * Clear the modified flag, take a copy of the context and refresh Save buttons.
     * Call after a successful save.
     */
    function clearDirty() {
      if (isDirtyFlag == true) {
        savedcontext = JSON.parse(JSON.stringify(jpscontext));
        isDirtyFlag = false;
        showToast('JPScript está guardado.', 'success', 1000);
        updateExitSaveButtons();
      }
    }
  /**
     * Enable/disable Save and Save&Exit buttons based on dirty state and callback availability.
     */
    function updateExitSaveButtons() {
      const saveBtn = el('saveBtn');
      const saveexitBtn = el('saveexitBtn');
      const canSave = isDirtyFlag && hasCallback;
      saveBtn.disabled = !canSave;
      saveexitBtn.disabled = !canSave;
      if (!hasCallback) {
        saveBtn.title = 'Save not available. IDE disconnected from parent page.';
        saveexitBtn.title = 'Save&Exit not available. IDE disconnected from parent page.';
      } else if (isDirtyFlag) {
        saveBtn.title = 'Save changes';
        saveexitBtn.title = 'Save changes and exit';
      } else {
        saveBtn.title = 'No changes to save';
        saveexitBtn.title = 'No changes to save';
      }
    }
    /**
     * Show a toast message (scoped to the editor body).
     * @param {string} message
     * @param {('info'|'success'|'error')} [type='info']
     * @param {number} [durationMs=2500]
     */
    function showToast(message, type = 'info', durationMs = 2500) {
      const host = document.body; // expects id="jpsEditorBody"
      let container = document.getElementById('jpsToastContainer');
      if (!container) {
        container = document.createElement('div');
        container.id = 'jpsToastContainer';
        container.style.cssText = 'position:fixed;bottom:12px;left:12px;display:flex;flex-direction:column;gap:8px;z-index:9999;';
        host.appendChild(container);
      }
      const toast = document.createElement('div');
      const bg = type === 'success' ? 'rgba(45,125,45,0.9)'
               : type === 'error'   ? 'rgba(194,34,34,0.9)'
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
      isDirty: function() { return !!isDirtyFlag; },
      showToast: showToast
    };
});
