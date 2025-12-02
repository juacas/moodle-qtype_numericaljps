/**
 * appMain.js
 * Main application module for the JPScript web IDE.
 */
/* global monaco */
define('appMain', [
  'qtype_numericaljps/split-amd',
  'qtype_numericaljps/jpscriptEditor',
  'qtype_numericaljps/jpscriptValidation',
  'qtype_numericaljps/varsManager',
  'jquery'
],
    /* eslint-disable no-unused-vars */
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
      context_version: 1,
      last_run: null,
      script: '',
      input_vars: {},
      output_vars: {},
      output_console: [],
      output_plots: []
    };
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
    let onExitCallback = null;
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
      editor.onDidChangeModelContent(run);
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
     * @param {Object} d - The result data object.
     */
    function renderResult(d) {

      const c = el('console');
      c.textContent = '';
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
      renderVars(d.vars || {});
      lastVarsRef = d.vars || {};
      // PlotDefs can be array or object with named plots.
      if (Array.isArray(d.vars.plotdefs)) {
        // Directly use the array keys are 0,1,2,...
        lastPlotDefs = d.vars.plotdefs;
      } else if (typeof d.vars.plotdefs === 'object' && d.vars.plotdefs !== null) {
        // Get properties values as array.
        lastPlotDefs = Object.values(d.vars.plotdefs);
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
      require(['qtype_numericaljps/mathPlotWidget'], function (MathPlotWidget) {
        lastPlotDefs.forEach((def, i) => {
          const box = document.createElement('div');
          box.className = 'plot-widget-box';
          const title = document.createElement('div');
          title.className = 'plot-widget-title';
          title.innerHTML = '<span>'
                          + (def.name ? def.name : 'Plot #' + (i + 1))
                          + (def.title ? ': ' + def.title : '')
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
     * Run the script in the editor.
     * @param {*} useDebugMode
     * @returns
     */
    async function executeScript(useDebugMode = false) {
      if (!setupValidation(monacoEditor)()) {
        appendConsoleLine('Validation errors: fix the script before running.');
        return;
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

      // Use jpscontext.inputvars as runtime context
      const originalCode = monacoEditor.getValue();
      const codeToRun = debugMode ? injectBreakpoints(originalCode) : originalCode;
      const payload = {
        script: codeToRun,
        context: { vars: jpscontext.input_vars }
      };

      try {
        const res = await fetch(
          'run.php',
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
        renderResult(data);

        // Copy outputs into jpscontext
        jpscontext.output_vars = data.vars || {};
        jpscontext.output_console = data.output || [];
        jpscontext.last_run = Date.now();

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

      // Exit button: show only if callback is set
      const exitBtn = el('exitBtn');
      if (exitBtn) {
        if (typeof onExitCallback === 'function') {
          exitBtn.style.display = '';
          exitBtn.onclick = () => {
            try { onExitCallback(getContext()); } catch (e) { appendConsoleLine('Exit error: ' + e.message); }
          };
        } else {
          exitBtn.style.display = 'none';
        }
      }
      /**
       *
       * @returns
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

      // Sync jpscontext.inputvars with user edits
      const updateContextInputVars = () => {
        jpscontext.input_vars = vars.collectVars(el('inputVarsBody'));
      };
      el('inputVarsBody').addEventListener('input', updateContextInputVars);
      el('inputVarsBody').addEventListener('change', updateContextInputVars);

      el('addVarBtn').onclick = () => {
        if (hasEmptyVarRow()) {
          appendConsoleLine('Cannot add variable: fill empty name first.');
          return;
        }
        vars.addVarRow(el('inputVarsBody'), '', '');
        updateContextInputVars();
      };
      el('clearVarsBtn').onclick = () => { el('inputVarsBody').innerHTML = ''; updateContextInputVars(); };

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
        }).catch(err => {
          appendConsoleLine('Error loading sample script: ' + err.message);
        });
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

      const cmdInput = el('consoleCmd');
      el('consoleExecBtn').onclick = async () => {
        const cmd = cmdInput.value.trim();
        if (!cmd) {
          appendConsoleLine('Empty command.');
          return;
        }
        appendConsoleLine('> ' + cmd);
        commandHistory.push(cmd);
        historyIndex = commandHistory.length;
        const payload = { script: cmd, context: { vars: lastVarsRef } };
        try {
          const res = await fetch(
            'run.php',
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
    /**
     * the context is a json object with initial script and vars
     * {
     *  script: "code...",
     *  vars: {...}
     *  }
     * @param {json} initialjpscontext
     * @returns
     */
    function init(initialjpscontext) {
      if (typeof Split !== 'function') {
        //console.error('Split AMD module failed');
        return;
      }

      Split(['#topGroup', '#consolePanel'], {
        direction: 'vertical',
        sizes: [70, 30],
        minSize: [150, 100],
        gutterSize: 6
      });
      jpscontext = initialjpscontext;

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
      let code = jpscontext.script || '';
      monacoEditor = jpscriptEditor.createEditor('editor', code, toggleBreakpoint);

      const runValidation = setupValidation(monacoEditor);
      setupActions(runValidation);
      setupThemeToggle();
      updateDebugUI();

      window.addEventListener('resize', lockPlotIfEditorAtMin);
      lockPlotIfEditorAtMin();

      const editorPane = el('editorPane');
      const errorList = el('errorList');
      const ro = new ResizeObserver(() => {
        const h = editorPane.clientHeight;
        const target = Math.min(160, Math.max(80, h * 0.25));
        errorList.style.maxHeight = target + 'px';
      });
      ro.observe(editorPane);
    }
    /**
     * Get a deep copy of the current jpscontext.
     * @returns {object} Deep copy of jpscontext.
     */
    function getContext() {
      return JSON.parse(JSON.stringify(jpscontext));
    }
    /**
     * Replace current jpscontext object and refresh editor/inputs.
     * @param {object} ctx
     */
    function setContext(ctx) {
      if (!ctx || typeof ctx !== 'object') {return;}
      jpscontext = Object.assign(jpscontext, ctx);
      if (monacoEditor && typeof ctx.script === 'string') {
        monacoEditor.setValue(ctx.script);
      }
      // Rebuild input vars table if provided
      if (ctx.input_vars) {
        const body = el('inputVarsBody');
        body.innerHTML = '';
        Object.keys(ctx.input_vars).forEach(n => vars.addVarRow(body, n, String(ctx.input_vars[n])));
      }
    }
    /**
     * Initialize the app.
     * @param {object} initialjpscontext Initial context.
     * @param {function} [onExit] Optional callback invoked on Exit button.
     */
    function init(initialjpscontext, onExit) {
      if (typeof Split !== 'function') {
        // console.error('Split AMD module failed');
        return;
      }
      onExitCallback = (typeof onExit === 'function') ? onExit : null;

      Split(['#topGroup', '#consolePanel'], {
        direction: 'vertical',
        sizes: [70, 30],
        minSize: [150, 100],
        gutterSize: 6
      });
      jpscontext = initialjpscontext;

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
      let code = jpscontext.script || '';
      monacoEditor = jpscriptEditor.createEditor('editor', code, toggleBreakpoint);

      const runValidation = setupValidation(monacoEditor);
      setupActions(runValidation);
      setupThemeToggle();
      updateDebugUI();

      window.addEventListener('resize', lockPlotIfEditorAtMin);
      lockPlotIfEditorAtMin();

      const editorPane = el('editorPane');
      const errorList = el('errorList');
      const ro = new ResizeObserver(() => {
        const h = editorPane.clientHeight;
        const target = Math.min(160, Math.max(80, h * 0.25));
        errorList.style.maxHeight = target + 'px';
      });
      ro.observe(editorPane);
    }
    /**
     * Set or update the Exit callback at runtime.
     * @param {function|null} cb
     */
    function setExitCallback(cb) {
      onExitCallback = (typeof cb === 'function') ? cb : null;
      // Toggle button visibility immediately if present
      const exitBtn = el('exitBtn');
      if (exitBtn) {
        if (onExitCallback) {
          exitBtn.style.display = '';
          exitBtn.onclick = () => {
            try { onExitCallback(getContext()); } catch (e) { appendConsoleLine('Exit error: ' + e.message); }
          };
        } else {
          exitBtn.style.display = 'none';
          exitBtn.onclick = null;
        }
      }
    }
    /**
     * Wait for the Monaco editor to be ready.
     * @param {function} cb
     * @param {*} timeoutMs
     */
    function waitMonaco(cb, timeoutMs) {
      var t0 = Date.now();
      (function poll() {
        if (window.monaco && window.__monaco_ready__) { cb(); return; }
        if (Date.now() - t0 > (timeoutMs || 8000)) { cb(); return; }
        setTimeout(poll, 50);
      })();
    }

    return {
      init: function(initialjpscontext, onExit) {
        waitMonaco(function() {
          // Safe to use window.monaco here.
          // ... initialize editor ...
          init(initialjpscontext, onExit);
        });
      },
      getContext: getContext,
      setContext: setContext,
      setExitCallback: setExitCallback
    };
  });