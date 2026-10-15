/** CSV and JSON attachments in the JPScript IDE. */
define([], () => {
  'use strict';
  const MAX_FILES = 20;
  const MAX_FILE_BYTES = 262144;
  const MAX_TOTAL_BYTES = 1048576;
  const bytes = (text) => new TextEncoder().encode(text).length;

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
    const editor = element('textarea', 'jps-files-editor');
    editor.setAttribute('aria-label', 'Contenido del adjunto seleccionado');
    editor.placeholder = 'Pega o escribe CSV o JSON. El formato se detecta automáticamente.';
    const preview = element('div', 'jps-files-preview');
    preview.setAttribute('aria-label', 'Vista previa del adjunto');
    right.append(actions, editor, preview);
    main.append(sidebar, right);
    const status = element('p', 'jps-files-status');
    status.setAttribute('role', 'status');
    dialog.append(header, main, status);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    function message(value, error = false) {
      status.textContent = value;
      status.classList.toggle('error', error);
    }

    function showPreview() {
      preview.replaceChildren();
      if (!selected || !selected.content.trim()) {
        type.textContent = 'Sin tipo';
        preview.textContent = 'Sin contenido';
        return;
      }
      try {
        selected.format = detect(selected.content, selected.format);
        type.textContent = selected.format.toUpperCase();
        if (selected.format === 'json') {
          preview.appendChild(element('pre', '',
            JSON.stringify(JSON.parse(selected.content.replace(/^\uFEFF/, '')), null, 2)));
        } else {
          const table = element('table');
          const rows = parseCsv(selected.content.replace(/^\uFEFF/, ''));
          for (const row of rows.slice(0, 100)) {
            const tr = element('tr');
            for (const value of row.slice(0, 30)) { tr.appendChild(element('td', '', value)); }
            table.appendChild(tr);
          }
          preview.appendChild(table);
          if (rows.length > 100 || rows[0].length > 30) {
            preview.appendChild(element('p', '', 'Vista previa limitada a 100 filas y 30 columnas.'));
          }
        }
      } catch (error) {
        selected.format = null;
        type.textContent = 'Formato pendiente';
        preview.textContent = error.message;
      }
    }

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

    function renderList() {
      list.replaceChildren();
      for (const entry of entries) {
        const row = element('div', 'jps-files-row');
        const select = button((entry.name || 'Nuevo adjunto') + (entry.dirty ? ' *' : ''));
        select.title = 'Seleccionar; doble clic para cambiar el nombre';
        select.className = entry === selected ? 'selected' : '';
        select.onclick = () => {
          selected = entry;
          editor.value = entry.content;
          showPreview();
          for (const item of list.children) { item.firstChild.classList.remove('selected'); }
          select.classList.add('selected');
        };
        select.ondblclick = () => { select.onclick(); editName(entry, row); };
        const remove = button('×');
        remove.title = 'Borrar ' + (entry.name || 'nuevo adjunto');
        remove.setAttribute('aria-label', remove.title);
        remove.onclick = () => {
          if (entry.key !== null) { delete files[entry.key]; onChange(); }
          entries.splice(entries.indexOf(entry), 1);
          if (selected === entry) { selected = entries[0] || null; }
          renderSelection();
          message('Adjunto borrado. Guarda el contexto para conservar el cambio.');
        };
        row.append(select, remove);
        list.appendChild(row);
      }
    }

    function renderSelection() {
      editor.disabled = !selected;
      clear.disabled = !selected;
      save.disabled = !selected;
      editor.value = selected ? selected.content : '';
      renderList();
      showPreview();
    }

    function saveSelected() {
      if (!selected) { return; }
      try {
        const content = editor.value;
        const format = detect(content, selected.format);
        if (!format) { throw new Error('Escribe o pega contenido CSV o JSON antes de guardar.'); }
        let name = selected.name.trim();
        if (!name) { throw new Error('Asigna un nombre con doble clic en la lista.'); }
        if (!/\.(csv|json)$/i.test(name)) { name += '.' + format; }
        if (bytes(name) > 120 || /[\\/\x00-\x1f\x7f]/.test(name) ||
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

    function close() {
      document.removeEventListener('keydown', onKeyDown);
      overlay.remove();
    }
    function onKeyDown(event) { if (event.key === 'Escape') { close(); } }
    closeButton.onclick = close;
    document.addEventListener('keydown', onKeyDown);
    editor.oninput = () => {
      if (!selected) { return; }
      selected.content = editor.value;
      selected.dirty = true;
      showPreview();
      renderList();
      message('Contenido modificado. Pulsa Guardar para aplicarlo.');
    };
    clear.onclick = () => { editor.value = ''; editor.oninput(); editor.focus(); };
    save.onclick = saveSelected;
    create.onclick = () => {
      if (entries.length >= MAX_FILES) { message('Se admiten como máximo 20 adjuntos.', true); return; }
      selected = {key: null, name: '', content: '', format: null, dirty: true};
      entries.push(selected);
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
