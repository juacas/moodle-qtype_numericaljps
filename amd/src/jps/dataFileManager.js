/** CSV and JSON attachments in the JPScript IDE. */
define([], () => {
  'use strict';
  const MAX_FILES = 20;
  const MAX_FILE_BYTES = 262144;
  const MAX_TOTAL_BYTES = 1048576;
  const bytes = (text) => new TextEncoder().encode(text).length;

  /**
   * Check for path separators and ASCII control characters in an attachment name.
   * @param {string} name Attachment name.
   * @returns {boolean} Whether the name contains a forbidden character.
   */
  function hasForbiddenNameCharacter(name) {
    if (/[\\/]/.test(name)) { return true; }
    return Array.from(name).some((character) => {
      const code = character.charCodeAt(0);
      return code <= 0x1f || code === 0x7f;
    });
  }

  /**
   * @param {string} text CSV content.
   */
  function csvDelimiter(text) {
    let quoted = false, commas = 0, semicolons = 0;
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char === '"') {
        if (quoted && text[i + 1] === '"') { i++; }
        else { quoted = !quoted; }
      } else if (!quoted) {
        if (char === '\r' || char === '\n') { break; }
        if (char === ',') { commas++; }
        if (char === ';') { semicolons++; }
      }
    }
    return semicolons > commas ? ';' : ',';
  }

  /**
   * @param {string} text CSV content.
   */
  function parseCsv(text) {
    const delimiter = csvDelimiter(text);
    const rows = [];
    let row = [], cell = '', quoted = false, closed = false;
    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (quoted) {
        if (char === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (char === '"') { quoted = false; closed = true; }
        else { cell += char; }
      } else if (char === '"' && cell === '' && !closed) {
        quoted = true;
      } else if (char === delimiter) {
        row.push(cell); cell = ''; closed = false;
      } else if (char === '\r' || char === '\n') {
        if (char === '\r' && text[i + 1] === '\n') { i++; }
        row.push(cell); cell = ''; closed = false;
        if (!(row.length === 1 && row[0] === '')) { rows.push(row); }
        row = [];
      } else {
        if (closed) { throw new Error('CSV: texto después de una comilla de cierre.'); }
        cell += char;
      }
    }
    if (quoted) { throw new Error('CSV: falta una comilla de cierre.'); }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    if (!rows.length || rows.some((item) => item.length !== rows[0].length)) {
      throw new Error('CSV: las filas deben tener columnas separadas por comas o punto y coma.');
    }
    return rows;
  }

  /**
   * @param {string} content Attachment content.
   * @param {string|null} hint Preferred format hint.
   */
  function detect(content, hint = null) {
    const text = content.replace(/^\uFEFF/, '').trim();
    if (!text) { return null; }
    if (text[0] === '{' || text[0] === '[') { JSON.parse(text); return 'json'; }
    const rows = parseCsv(text);
    if (rows[0].length < 2 && hint !== 'csv') {
      throw new Error('CSV: no se detectan columnas separadas por comas o punto y coma.');
    }
    return 'csv';
  }

  /**
   * @param {Object} files Attachment map.
   * @param {Function} onChange Callback called after changes.
   */
  function open(files, onChange) {
    const entries = Object.entries(files).map(([name, file]) => ({
      key: name, name, content: file.content, format: file.format, dirty: false
    }));
    let selected = entries[0] || null;
    const element = (tag, classname, label) => {
      const el = document.createElement(tag);
      if (classname) { el.className = classname; }
      if (label) { el.textContent = label; }
      return el;
    };
    const button = (label) => { const el = element('button', '', label); el.type = 'button'; return el; };
    const overlay = element('div', 'jps-files-overlay');
    const dialog = element('div', 'jps-files-dialog');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', 'Adjuntos de datos');
    const header = element('header');
    const closeButton = button('Cerrar');
    header.append(element('h2', '', 'Adjuntos de datos'), closeButton);
    const main = element('div', 'jps-files-main');
    const sidebar = element('div', 'jps-files-sidebar');
    const list = element('div', 'jps-files-list');
    const load = button('Cargar');
    const create = button('Crear nuevo');
    const picker = element('input');
    picker.type = 'file';
    picker.accept = '.csv,.json,text/csv,application/json';
    picker.hidden = true;
    sidebar.append(list, load, create, picker);
    const right = element('div', 'jps-files-right');
    const actions = element('div', 'jps-files-actions');
    const type = element('span', 'jps-files-type');
    const clear = button('Vaciar');
    const save = button('Guardar');
    actions.append(type, clear, save);
    const tabs = element('div', 'jps-files-tabs');
    tabs.setAttribute('role', 'tablist');
    const formattedTab = button('Vista formateada');
    const sourceTab = button('Código fuente');
    formattedTab.setAttribute('role', 'tab');
    sourceTab.setAttribute('role', 'tab');
    tabs.append(formattedTab, sourceTab);
    const formatted = element('div', 'jps-files-formatted');
    formatted.setAttribute('role', 'tabpanel');
    const editor = element('textarea', 'jps-files-editor');
    editor.setAttribute('role', 'tabpanel');
    editor.setAttribute('aria-label', 'Código fuente del adjunto seleccionado');
    editor.placeholder = 'Pega o escribe CSV o JSON. El formato se detecta automáticamente.';
    right.append(actions, tabs, formatted, editor);
    main.append(sidebar, right);
    const status = element('p', 'jps-files-status');
    status.setAttribute('role', 'status');
    dialog.append(header, main, status);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
    let activeTab = 'formatted';
    let jsonEditor = null;
    let csvRows = null;
    let csvSeparator = ',';
    let csvPage = 0;

    /**
     * @param {string} value Status message.
     * @param {boolean} error Whether to show the message as an error.
     */
    function message(value, error = false) {
      status.textContent = value;
      status.classList.toggle('error', error);
    }

    /**
     * @param {Object|null} entry Attachment entry.
     */
    function formatOf(entry) {
      if (!entry || !entry.content.trim()) { return null; }
      try { return detect(entry.content, entry.format); } catch (error) {
        if (/^[\[{]/.test(entry.content.replace(/^\uFEFF/, '').trim())) { return 'json'; }
        return entry.format === 'csv' ? 'csv' : null;
      }
    }

    /** @returns {void} No parameters. */
    function disposeJsonEditor() {
      if (jsonEditor) { jsonEditor.dispose(); jsonEditor = null; }
    }

    /**
     * @param {string|null} knownFormat Known format of the edited entry.
     */
    function changed(knownFormat = null) {
      selected.dirty = true;
      type.textContent = (knownFormat || formatOf(selected) || 'Sin tipo').toUpperCase();
      renderList();
      message('Contenido modificado. Pulsa Guardar para aplicarlo.');
    }

    /**
     * @param {Array} rows CSV rows.
     * @param {string} separator Column separator.
     */
    function serializeCsv(rows, separator) {
      return rows.map((row) => row.map((value) => {
        const text = String(value);
        return /["\r\n]/.test(text) || text.includes(separator) ? '"' + text.replace(/"/g, '""') + '"' : text;
      }).join(separator)).join('\n') + '\n';
    }

    /** @returns {void} No parameters. */
    function renderCsvTable() {
      formatted.replaceChildren();
      if (!csvRows || !csvRows.length) { return; }
      const tools = element('div', 'jps-files-csv-tools');
      const addRow = button('Añadir fila');
      const addColumn = button('Añadir columna');
      addRow.onclick = () => {
        if (csvRows.length >= 10000) { message('El CSV admite hasta 10000 filas.', true); return; }
        csvRows.push(Array(csvRows[0].length).fill(''));
        csvPage = Math.floor((csvRows.length - 1) / 100);
        commitCsv(); renderCsvTable();
      };
      addColumn.onclick = () => {
        if (csvRows[0].length >= 256) { message('El CSV admite hasta 256 columnas.', true); return; }
        csvRows.forEach((row) => row.push(''));
        commitCsv(); renderCsvTable();
      };
      tools.append(addRow, addColumn);
      formatted.appendChild(tools);
      const scroller = element('div', 'jps-files-table-scroll');
      const table = element('table', 'jps-files-csv-table');
      const headerRow = element('tr');
      headerRow.appendChild(element('th', '', '#'));
      /**
       * Create a handler that removes one CSV column.
       * @param {number} column Column index.
       * @returns {Function} Click handler.
       */
      function removeColumnHandler(column) {
        return () => {
          if (csvRows[0].length === 1) { message('Debe quedar al menos una columna.', true); return; }
          csvRows.forEach((row) => row.splice(column, 1));
          commitCsv(); renderCsvTable();
        };
      }
      for (let col = 0; col < csvRows[0].length; col++) {
        const th = element('th');
        th.appendChild(element('span', '', String(col + 1)));
        const remove = button('×');
        remove.title = 'Borrar columna ' + (col + 1);
        remove.setAttribute('aria-label', remove.title);
        remove.onclick = removeColumnHandler(col);
        th.appendChild(remove);
        headerRow.appendChild(th);
      }
      table.appendChild(headerRow);
      /**
       * Create a handler that removes one CSV row.
       * @param {number} rowIndex Row index.
       * @returns {Function} Click handler.
       */
      function removeRowHandler(rowIndex) {
        return () => {
          if (csvRows.length === 1) { message('Debe quedar al menos una fila.', true); return; }
          csvRows.splice(rowIndex, 1);
          csvPage = Math.min(csvPage, Math.floor((csvRows.length - 1) / 100));
          commitCsv(); renderCsvTable();
        };
      }
      const start = csvPage * 100;
      csvRows.slice(start, start + 100).forEach((row, offset) => {
        const rowIndex = start + offset;
        const tr = element('tr');
        const rowHeader = element('th');
        rowHeader.appendChild(element('span', '', String(rowIndex + 1)));
        const remove = button('×');
        remove.title = 'Borrar fila ' + (rowIndex + 1);
        remove.setAttribute('aria-label', remove.title);
        remove.onclick = removeRowHandler(rowIndex);
        rowHeader.appendChild(remove);
        tr.appendChild(rowHeader);
        row.forEach((value, col) => {
          const td = element('td');
          const input = element('input');
          input.type = 'text';
          input.value = value;
          input.setAttribute('aria-label', 'Fila ' + (rowIndex + 1) + ', columna ' + (col + 1));
          input.oninput = () => { csvRows[rowIndex][col] = input.value; commitCsv(); };
          td.appendChild(input);
          tr.appendChild(td);
        });
        table.appendChild(tr);
      });
      scroller.appendChild(table);
      formatted.appendChild(scroller);
      if (csvRows.length > 100) {
        const paging = element('div', 'jps-files-csv-paging');
        const previous = button('Anterior');
        const next = button('Siguiente');
        previous.disabled = csvPage === 0;
        next.disabled = start + 100 >= csvRows.length;
        previous.onclick = () => { csvPage--; renderCsvTable(); };
        next.onclick = () => { csvPage++; renderCsvTable(); };
        paging.append(previous, element('span', '', 'Filas ' + (start + 1) + '–' + Math.min(start + 100, csvRows.length)
          + ' de ' + csvRows.length), next);
        formatted.appendChild(paging);
      }
    }

    /** @returns {void} No parameters. */
    function commitCsv() {
      selected.content = serializeCsv(csvRows, csvSeparator);
      editor.value = selected.content;
      changed('csv');
    }

    /** @returns {void} No parameters. */
    function renderFormatted() {
      disposeJsonEditor();
      formatted.replaceChildren();
      if (!selected || !selected.content.trim()) {
        formatted.textContent = 'Pega CSV o JSON en Código fuente para comenzar.';
        return;
      }
      const format = formatOf(selected);
      if (format === 'json') {
        if (!window.monaco || !window.monaco.editor) {
          formatted.textContent = 'El editor JSON no está disponible.';
          return;
        }
        const host = element('div', 'jps-files-monaco');
        formatted.appendChild(host);
        if (window.monaco.languages.json && window.monaco.languages.json.jsonDefaults) {
          window.monaco.languages.json.jsonDefaults.setDiagnosticsOptions({
            validate: true, allowComments: false, trailingCommas: 'error'
          });
        }
        const entry = selected;
        jsonEditor = window.monaco.editor.create(host, {
          value: entry.content, language: 'json', lineNumbers: 'on', folding: true,
          minimap: {enabled: false}, automaticLayout: true, scrollBeyondLastLine: false
        });
        jsonEditor.onDidChangeModelContent(() => {
          if (selected !== entry) { return; }
          entry.content = jsonEditor.getValue();
          editor.value = entry.content;
          changed('json');
        });
        jsonEditor.layout();
      } else if (format === 'csv') {
        try {
          csvSeparator = csvDelimiter(selected.content);
          csvRows = parseCsv(selected.content.replace(/^\uFEFF/, ''));
          csvPage = 0;
          renderCsvTable();
        } catch (error) { formatted.textContent = error.message; }
      } else {
        formatted.textContent = 'Corrige el contenido en Código fuente para reconocer CSV o JSON.';
      }
    }

    /** @returns {void} No parameters. */
    function showTab() {
      const isFormatted = activeTab === 'formatted';
      formatted.hidden = !isFormatted;
      editor.hidden = isFormatted;
      formattedTab.setAttribute('aria-selected', String(isFormatted));
      sourceTab.setAttribute('aria-selected', String(!isFormatted));
      if (isFormatted) { renderFormatted(); } else { disposeJsonEditor(); }
      type.textContent = (formatOf(selected) || 'Sin tipo').toUpperCase();
    }

    /**
     * @param {Object} entry Attachment entry.
     * @param {HTMLElement} row Attachment row element.
     */
    function editName(entry, row) {
      const input = element('input');
      input.type = 'text';
      input.value = entry.name;
      input.setAttribute('aria-label', 'Nombre del adjunto');
      row.replaceChild(input, row.firstChild);
      let done = false;
      const finish = (commit) => {
        if (done) { return; }
        done = true;
        if (commit && entry.name !== input.value.trim()) {
          entry.name = input.value.trim();
          entry.dirty = true;
          message('Nombre modificado. Pulsa Guardar para aplicarlo.');
        }
        renderList();
      };
      input.onkeydown = (event) => {
        if (event.key === 'Enter') { event.preventDefault(); finish(true); }
        if (event.key === 'Escape') { event.stopPropagation(); finish(false); }
      };
      input.onblur = () => finish(true);
      input.focus();
      input.select();
    }

    /** @returns {void} No parameters. */
    function renderList() {
      list.replaceChildren();
      /**
       * Create a handler that selects an attachment.
       * @param {Object} entry Attachment entry.
       * @param {HTMLElement} select Selection button.
       * @returns {Function} Click handler.
       */
      function selectEntryHandler(entry, select) {
        return () => {
          selected = entry;
          editor.value = entry.content;
          showTab();
          for (const item of list.children) { item.firstChild.classList.remove('selected'); }
          select.classList.add('selected');
        };
      }
      /**
       * Create a handler that removes an attachment.
       * @param {Object} entry Attachment entry.
       * @returns {Function} Click handler.
       */
      function removeEntryHandler(entry) {
        return () => {
          if (entry.key !== null) { delete files[entry.key]; onChange(); }
          entries.splice(entries.indexOf(entry), 1);
          if (selected === entry) { selected = entries[0] || null; }
          renderSelection();
          message('Adjunto borrado. Guarda el contexto para conservar el cambio.');
        };
      }
      for (const entry of entries) {
        const row = element('div', 'jps-files-row');
        const select = button((entry.name || 'Nuevo adjunto') + (entry.dirty ? ' *' : ''));
        select.title = 'Seleccionar; doble clic para cambiar el nombre';
        select.className = entry === selected ? 'selected' : '';
        select.onclick = selectEntryHandler(entry, select);
        select.ondblclick = () => { select.onclick(); editName(entry, row); };
        const remove = button('×');
        remove.title = 'Borrar ' + (entry.name || 'nuevo adjunto');
        remove.setAttribute('aria-label', remove.title);
        remove.onclick = removeEntryHandler(entry);
        row.append(select, remove);
        list.appendChild(row);
      }
    }

    /** @returns {void} No parameters. */
    function renderSelection() {
      editor.disabled = !selected;
      clear.disabled = !selected;
      save.disabled = !selected;
      editor.value = selected ? selected.content : '';
      renderList();
      showTab();
    }

    /** @returns {void} No parameters. */
    function saveSelected() {
      if (!selected) { return; }
      try {
        const content = selected.content;
        const format = detect(content, selected.format);
        if (!format) { throw new Error('Escribe o pega contenido CSV o JSON antes de guardar.'); }
        let name = selected.name.trim();
        if (!name) { throw new Error('Asigna un nombre con doble clic en la lista.'); }
        if (!/\.(csv|json)$/i.test(name)) { name += '.' + format; }
        if (bytes(name) > 120 || hasForbiddenNameCharacter(name) ||
            !name.toLowerCase().endsWith('.' + format)) {
          throw new Error('El nombre debe terminar en .' + format + ' y no contener rutas.');
        }
        if (entries.some((entry) => entry !== selected && (entry.name === name || entry.key === name))) {
          throw new Error('Ya existe un adjunto con ese nombre.');
        }
        const oldsize = selected.key === null ? 0 : bytes(files[selected.key].content);
        const total = Object.values(files).reduce((sum, item) => sum + bytes(item.content), 0);
        if ((selected.key === null && Object.keys(files).length >= MAX_FILES) ||
            bytes(content) > MAX_FILE_BYTES || total - oldsize + bytes(content) > MAX_TOTAL_BYTES) {
          throw new Error('Se supera el límite de 20 ficheros, 256 KiB por fichero o 1 MiB en total.');
        }
        if (selected.key !== null && selected.key !== name) { delete files[selected.key]; }
        files[name] = {format, content};
        selected.key = name;
        selected.name = name;
        selected.format = format;
        selected.content = content;
        selected.dirty = false;
        onChange();
        renderSelection();
        message(name + ' guardado. Guarda el contexto para conservar el cambio.');
      } catch (error) { message(error.message, true); }
    }

    /** @returns {void} No parameters. */
    function close() {
      disposeJsonEditor();
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
    }
    /**
     * @param {KeyboardEvent} event Keyboard event.
     */
    function onKeyDown(event) { if (event.key === 'Escape') { close(); } }
    closeButton.onclick = close;
    document.addEventListener('keydown', onKeyDown);
    formattedTab.onclick = () => { activeTab = 'formatted'; showTab(); };
    sourceTab.onclick = () => { activeTab = 'source'; showTab(); editor.focus(); };
    editor.oninput = () => {
      if (!selected) { return; }
      selected.content = editor.value;
      changed();
    };
    clear.onclick = () => {
      selected.content = '';
      editor.value = '';
      changed();
      activeTab = 'source';
      showTab();
      editor.focus();
    };
    save.onclick = saveSelected;
    create.onclick = () => {
      if (entries.length >= MAX_FILES) { message('Se admiten como máximo 20 adjuntos.', true); return; }
      selected = {key: null, name: '', content: '', format: null, dirty: true};
      entries.push(selected);
      activeTab = 'source';
      renderSelection();
      editName(selected, list.lastChild);
      message('Asigna un nombre y pega o escribe el contenido.');
    };
    load.onclick = () => picker.click();
    picker.onchange = async () => {
      const file = picker.files && picker.files[0];
      picker.value = '';
      if (!file) { return; }
      try {
        if (entries.length >= MAX_FILES) { throw new Error('Se admiten como máximo 20 adjuntos.'); }
        if (file.size > MAX_FILE_BYTES) { throw new Error('El fichero supera 256 KiB.'); }
        const content = new TextDecoder('utf-8', {fatal: true}).decode(await file.arrayBuffer());
        if (entries.some((entry) => entry.name === file.name || entry.key === file.name)) {
          throw new Error('Ya existe un adjunto con ese nombre.');
        }
        const hint = /\.csv$/i.test(file.name) ? 'csv' : null;
        selected = {key: null, name: file.name, content, format: hint, dirty: true};
        entries.push(selected);
        activeTab = 'formatted';
        renderSelection();
        message('Fichero cargado. Revisa el contenido y pulsa Guardar.');
      } catch (error) { message(error.message, true); }
    };
    renderSelection();
    closeButton.focus();
    return {close};
  }

  return {open};
});
