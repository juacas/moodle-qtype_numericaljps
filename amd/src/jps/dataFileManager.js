// This file is part of Moodle - https://moodle.org/.
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

/**
 * JPScript editor and plot support.
 *
 * @module     qtype_numericaljps/jps/dataFileManager
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/** CSV and JSON attachments in the JPScript IDE. */
define([], () => {
    'use strict';
    const ideString = (key, value) => M.util.get_string('jpside_' + key, 'qtype_numericaljps', value);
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
        if (/[\\/]/.test(name)) {
            return true;
        }
        return Array.from(name).some((character) => {
            const code = character.charCodeAt(0);
            return code <= 0x1f || code === 0x7f;
        });
    }

    /**
     * @param {string} text CSV content.
     */
    function csvDelimiter(text) {
        let quoted = false,
            commas = 0,
            semicolons = 0;
        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            if (char === '"') {
                if (quoted && text[i + 1] === '"') {
                    i++;
                } else {
                    quoted = !quoted;
                }
            } else if (!quoted) {
                if (char === '\r' || char === '\n') {
                    break;
                }
                if (char === ',') {
                    commas++;
                }
                if (char === ';') {
                    semicolons++;
                }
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
        let row = [],
            cell = '',
            quoted = false,
            closed = false;
        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            if (quoted) {
                if (char === '"' && text[i + 1] === '"') {
                    cell += '"';
                    i++;
                } else if (char === '"') {
                    quoted = false;
                    closed = true;
                } else {
                    cell += char;
                }
            } else if (char === '"' && cell === '' && !closed) {
                quoted = true;
            } else if (char === delimiter) {
                row.push(cell);
                cell = '';
                closed = false;
            } else if (char === '\r' || char === '\n') {
                if (char === '\r' && text[i + 1] === '\n') {
                    i++;
                }
                row.push(cell);
                cell = '';
                closed = false;
                if (!(row.length === 1 && row[0] === '')) {
                    rows.push(row);
                }
                row = [];
            } else {
                if (closed) {
                    throw new Error(ideString('csverrorafterquote'));
                }
                cell += char;
            }
        }
        if (quoted) {
            throw new Error(ideString('csverrorunclosed'));
        }
        if (cell !== '' || row.length) {
            row.push(cell);
            rows.push(row);
        }
        if (!rows.length || rows.some((item) => item.length !== rows[0].length)) {
            throw new Error(ideString('csverrorwidth'));
        }
        return rows;
    }

    /**
     * @param {string} content Attachment content.
     * @param {string|null} hint Preferred format hint.
     */
    function detect(content, hint = null) {
        const text = content.replace(/^\uFEFF/, '').trim();
        if (!text) {
            return null;
        }
        if (text[0] === '{' || text[0] === '[') {
            JSON.parse(text);
            return 'json';
        }
        const rows = parseCsv(text);
        if (rows[0].length < 2 && hint !== 'csv') {
            throw new Error(ideString('csverrorseparator'));
        }
        return 'csv';
    }

    /**
     * Validate and save one attachment using the same rules in every entry point.
     * @param {Object} files Attachment map.
     * @param {string} name Requested name.
     * @param {string} content File contents.
     * @param {string|null} hint Format hint.
     * @param {string|null} oldKey Existing name, if editing.
     * @returns {Object} Saved name and format.
     */
    function store(files, name, content, hint, oldKey = null) {
        const format = detect(content, hint);
        if (!format) {
            throw new Error(ideString('fileempty'));
        }
        name = name.trim();
        if (!name) {
            throw new Error(ideString('filenamerequired'));
        }
        if (!/\.(csv|json)$/i.test(name)) {
            name += '.' + format;
        }
        if (bytes(name) > 120 || hasForbiddenNameCharacter(name) || !name.toLowerCase().endsWith('.' + format)) {
            throw new Error(ideString('fileextension', format));
        }
        if (name !== oldKey && Object.prototype.hasOwnProperty.call(files, name)) {
            throw new Error(ideString('fileduplicate'));
        }
        const oldsize = oldKey !== null && files[oldKey] ? bytes(files[oldKey].content) : 0;
        const total = Object.values(files).reduce((sum, item) => sum + bytes(item.content), 0);
        if (
            (oldKey === null && Object.keys(files).length >= MAX_FILES) ||
            bytes(content) > MAX_FILE_BYTES ||
            total - oldsize + bytes(content) > MAX_TOTAL_BYTES
        ) {
            throw new Error(ideString('filelimits'));
        }
        const record = oldKey !== null ? files[oldKey] : null;
        if (oldKey !== null && oldKey !== name) {
            delete files[oldKey];
        }
        files[name] = record ? Object.assign(record, {format, content}) : {format, content};
        return {name, format};
    }

    /**
     * @param {Object} files Attachment map.
     * @param {Function} onChange Callback called after changes.
     * @param {Object} options Optional selected file or embedded editor container.
     * @returns {Object} Handle to dispose the editor.
     */
    function open(files, onChange, options = {}) {
        const entries = Object.entries(files).map(([name, file]) => ({
            key: name,
            name,
            content: file.content,
            format: file.format,
            dirty: false
        }));
        let selected = entries.find((entry) => entry.key === options.selectedName) || entries[0] || null;
        if (selected && options.draft && options.draft.key === selected.key && options.draft.dirty) {
            Object.assign(selected, options.draft);
        }
        const element = (tag, classname, label) => {
            const el = document.createElement(tag);
            if (classname) {
                el.className = classname;
            }
            if (label) {
                el.textContent = label;
            }
            return el;
        };
        const button = (label) => {
            const el = element('button', '', label);
            el.type = 'button';
            return el;
        };
        const overlay = element('div', 'jps-files-overlay');
        const dialog = element('div', 'jps-files-dialog');
        const prefix = options.idPrefix || 'jps-files-dialog';
        dialog.id = prefix;
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-label', ideString('attachments'));
        const header = element('header');
        const closeButton = button(ideString('close'));
        closeButton.id = prefix + '-close';
        header.append(element('h2', '', ideString('attachments')), closeButton);
        const main = element('div', 'jps-files-main');
        main.id = prefix + '-main';
        const sidebar = element('div', 'jps-files-sidebar');
        sidebar.id = prefix + '-sidebar';
        const list = element('div', 'jps-files-list');
        list.id = prefix + '-list';
        const load = button(ideString('load'));
        const create = button(ideString('create'));
        const pasteButton = button(ideString('paste'));
        const save = button(ideString('save'));
        load.id = prefix + '-load';
        create.id = prefix + '-create';
        pasteButton.id = prefix + '-paste';
        save.id = prefix + '-save';
        const picker = element('input');
        picker.type = 'file';
        picker.accept = '.csv,.json,text/csv,application/json';
        picker.hidden = true;
        sidebar.append(list, load, create, pasteButton, save, picker);
        const right = element('div', 'jps-files-right');
        right.id = prefix + '-viewer';
        const tabs = element('div', 'jps-files-tabs');
        tabs.id = prefix + '-tabs';
        tabs.setAttribute('role', 'tablist');
        const formattedTab = button(ideString('formatted'));
        const sourceTab = button('</>');
        sourceTab.title = ideString('source');
        sourceTab.setAttribute('aria-label', ideString('source'));
        formattedTab.id = prefix + '-formatted-tab';
        sourceTab.id = prefix + '-source-tab';
        formattedTab.setAttribute('role', 'tab');
        sourceTab.setAttribute('role', 'tab');
        tabs.append(formattedTab, sourceTab);
        const formatted = element('div', 'jps-files-formatted');
        formatted.id = prefix + '-formatted';
        formatted.setAttribute('role', 'tabpanel');
        const editor = element('textarea', 'jps-files-editor');
        editor.id = prefix + '-source';
        editor.setAttribute('role', 'tabpanel');
        editor.setAttribute('aria-label', ideString('attachmentsource'));
        editor.placeholder = ideString('attachmentplaceholder');
        const status = element('p', 'jps-files-status');
        status.id = prefix + '-status';
        status.setAttribute('role', 'status');
        if (options.container) {
            const tabBar = element('div', 'jps-files-tabbar');
            tabBar.id = prefix + '-tabbar';
            tabBar.append(tabs, status);
            right.append(tabBar, formatted, editor);
            options.container.appendChild(right);
        } else {
            right.append(tabs, formatted, editor);
            main.append(sidebar, right);
            dialog.append(header, main, status);
            overlay.appendChild(dialog);
            document.body.appendChild(overlay);
        }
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
            status.title = value;
            status.classList.toggle('error', error);
        }

        /**
         * @param {Object|null} entry Attachment entry.
         */
        function formatOf(entry) {
            if (!entry || !entry.content.trim()) {
                return null;
            }
            try {
                return detect(entry.content, entry.format);
            } catch (error) {
                const firstCharacter = entry.content.replace(/^\uFEFF/, '').trim()[0];
                if (firstCharacter === '[' || firstCharacter === '{') {
                    return 'json';
                }
                return entry.format === 'csv' ? 'csv' : null;
            }
        }

        /** @returns {void} No parameters. */
        function disposeJsonEditor() {
            if (jsonEditor) {
                jsonEditor.dispose();
                jsonEditor = null;
            }
        }

        /**
         * @param {string|null} knownFormat Known format of the edited entry.
         */
        function changed(knownFormat = null) {
            selected.dirty = true;
            if (options.onFormatChange) {
                options.onFormatChange(knownFormat || formatOf(selected));
            }
            if (options.container && selected.key !== null) {
                // Keep even temporarily invalid text in the context; the user can fix it
                // without losing work, and server validation still protects persistence.
                try {
                    const result = store(files, selected.name, selected.content, selected.format, selected.key);
                    selected.format = result.format;
                    message('');
                } catch (error) {
                    Object.assign(files[selected.key], {format: selected.format, content: selected.content});
                    message(error.message, true);
                }
                selected.dirty = false;
                if (options.onContentChange) {
                    options.onContentChange();
                }
            } else {
                renderList();
                message(ideString('filecontentschanged'));
            }
        }

        /**
         * @param {Array} rows CSV rows.
         * @param {string} separator Column separator.
         */
        function serializeCsv(rows, separator) {
            return (
                rows
                    .map((row) =>
                        row
                            .map((value) => {
                                const text = String(value);
                                return /["\r\n]/.test(text) || text.includes(separator)
                                    ? '"' + text.replace(/"/g, '""') + '"'
                                    : text;
                            })
                            .join(separator)
                    )
                    .join('\n') + '\n'
            );
        }

        /** @returns {void} No parameters. */
        function renderCsvTable() {
            formatted.replaceChildren();
            if (!csvRows || !csvRows.length) {
                return;
            }
            const tools = element('div', 'jps-files-csv-tools');
            const addRow = button();
            addRow.id = prefix + '-add-row';
            addRow.title = ideString('addrow');
            addRow.setAttribute('aria-label', addRow.title);
            addRow.className = 'jps-files-csv-icon';
            addRow.innerHTML =
                '<i class="fa fa-plus" aria-hidden="true"></i><i class="fa fa-bars" aria-hidden="true"></i>';
            const addColumn = button();
            addColumn.id = prefix + '-add-column';
            addColumn.title = ideString('addcolumn');
            addColumn.setAttribute('aria-label', addColumn.title);
            addColumn.className = 'jps-files-csv-icon';
            addColumn.innerHTML =
                '<i class="fa fa-plus" aria-hidden="true"></i><i class="fa fa-columns" aria-hidden="true"></i>';
            addRow.onclick = () => {
                if (csvRows.length >= 10000) {
                    message(ideString('csvmaxrows'), true);
                    return;
                }
                csvRows.push(Array(csvRows[0].length).fill(''));
                csvPage = Math.floor((csvRows.length - 1) / 100);
                commitCsv();
                renderCsvTable();
            };
            addColumn.onclick = () => {
                if (csvRows[0].length >= 256) {
                    message(ideString('csvmaxcols'), true);
                    return;
                }
                csvRows.forEach((row) => row.push(''));
                commitCsv();
                renderCsvTable();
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
                    if (csvRows[0].length === 1) {
                        message(ideString('csvmincol'), true);
                        return;
                    }
                    csvRows.forEach((row) => row.splice(column, 1));
                    commitCsv();
                    renderCsvTable();
                };
            }
            for (let col = 0; col < csvRows[0].length; col++) {
                const th = element('th');
                th.appendChild(element('span', '', String(col + 1)));
                const remove = button('×');
                remove.title = ideString('delcolumn', col + 1);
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
                    if (csvRows.length === 1) {
                        message(ideString('csvminrow'), true);
                        return;
                    }
                    csvRows.splice(rowIndex, 1);
                    csvPage = Math.min(csvPage, Math.floor((csvRows.length - 1) / 100));
                    commitCsv();
                    renderCsvTable();
                };
            }
            const start = csvPage * 100;
            csvRows.slice(start, start + 100).forEach((row, offset) => {
                const rowIndex = start + offset;
                const tr = element('tr');
                const rowHeader = element('th');
                rowHeader.appendChild(element('span', '', String(rowIndex + 1)));
                const remove = button('×');
                remove.title = ideString('delrow', rowIndex + 1);
                remove.setAttribute('aria-label', remove.title);
                remove.onclick = removeRowHandler(rowIndex);
                rowHeader.appendChild(remove);
                tr.appendChild(rowHeader);
                row.forEach((value, col) => {
                    const td = element('td');
                    const input = element('input');
                    input.type = 'text';
                    input.value = value;
                    input.setAttribute('aria-label', ideString('cell', {row: rowIndex + 1, column: col + 1}));
                    input.oninput = () => {
                        csvRows[rowIndex][col] = input.value;
                        commitCsv();
                    };
                    td.appendChild(input);
                    tr.appendChild(td);
                });
                table.appendChild(tr);
            });
            scroller.appendChild(table);
            formatted.appendChild(scroller);
            if (csvRows.length > 100) {
                const paging = element('div', 'jps-files-csv-paging');
                const previous = button(ideString('previous'));
                const next = button(ideString('next'));
                previous.disabled = csvPage === 0;
                next.disabled = start + 100 >= csvRows.length;
                previous.onclick = () => {
                    csvPage--;
                    renderCsvTable();
                };
                next.onclick = () => {
                    csvPage++;
                    renderCsvTable();
                };
                paging.append(
                    previous,
                    element(
                        'span',
                        '',
                        ideString('pagerows', {
                            start: start + 1,
                            end: Math.min(start + 100, csvRows.length),
                            total: csvRows.length
                        })
                    ),
                    next
                );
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
                formatted.textContent = ideString('fileinitial');
                return;
            }
            const format = formatOf(selected);
            if (format === 'json') {
                if (!window.monaco || !window.monaco.editor) {
                    formatted.textContent = ideString('jsonunavailable');
                    return;
                }
                const host = element('div', 'jps-files-monaco');
                formatted.appendChild(host);
                const jsonDefaults =
                    (window.monaco.json && window.monaco.json.jsonDefaults) ||
                    (window.monaco.languages.json && window.monaco.languages.json.jsonDefaults);
                if (jsonDefaults) {
                    jsonDefaults.setDiagnosticsOptions({
                        validate: true,
                        allowComments: false,
                        trailingCommas: 'error'
                    });
                }
                const entry = selected;
                jsonEditor = window.monaco.editor.create(host, {
                    value: entry.content,
                    language: 'json',
                    lineNumbers: 'on',
                    folding: true,
                    minimap: {enabled: false},
                    automaticLayout: true,
                    scrollBeyondLastLine: false
                });
                jsonEditor.onDidChangeModelContent(() => {
                    if (selected !== entry) {
                        return;
                    }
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
                } catch (error) {
                    formatted.textContent = error.message;
                }
            } else {
                formatted.textContent = ideString('fileinvalid');
            }
        }

        /** @returns {void} No parameters. */
        function showTab() {
            const isFormatted = activeTab === 'formatted';
            formatted.hidden = !isFormatted;
            editor.hidden = isFormatted;
            formattedTab.setAttribute('aria-selected', String(isFormatted));
            sourceTab.setAttribute('aria-selected', String(!isFormatted));
            if (isFormatted) {
                renderFormatted();
            } else {
                disposeJsonEditor();
            }
        }

        /**
         * @param {Object} entry Attachment entry.
         * @param {HTMLElement} row Attachment row element.
         */
        function editName(entry, row) {
            const input = element('input');
            input.type = 'text';
            input.value = entry.name;
            input.setAttribute('aria-label', ideString('filenamearia'));
            row.replaceChild(input, row.firstChild);
            let done = false;
            const finish = (commit) => {
                if (done) {
                    return;
                }
                done = true;
                if (commit && entry.name !== input.value.trim()) {
                    entry.name = input.value.trim();
                    entry.dirty = true;
                    message(ideString('filenamemodified'));
                }
                renderList();
            };
            input.onkeydown = (event) => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    finish(true);
                }
                if (event.key === 'Escape') {
                    event.stopPropagation();
                    finish(false);
                }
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
                    for (const item of list.children) {
                        item.firstChild.classList.remove('selected');
                    }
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
                    if (entry.key !== null) {
                        delete files[entry.key];
                        onChange();
                    }
                    entries.splice(entries.indexOf(entry), 1);
                    if (selected === entry) {
                        selected = entries[0] || null;
                    }
                    renderSelection();
                    message(ideString('filedeleted'));
                };
            }
            for (const entry of entries) {
                const row = element('div', 'jps-files-row');
                const select = button();
                const format = formatOf(entry);
                if (format) {
                    select.appendChild(element('span', 'jps-file-format', format.toUpperCase()));
                }
                select.appendChild(
                    element(
                        'span',
                        'jps-files-entry-name',
                        (entry.name || ideString('filecreatedlabel')) + (entry.dirty ? ' *' : '')
                    )
                );
                select.title = ideString('filechoose');
                select.className = entry === selected ? 'selected' : '';
                select.onclick = selectEntryHandler(entry, select);
                select.ondblclick = () => {
                    select.onclick();
                    editName(entry, row);
                };
                const remove = button('×');
                remove.title = ideString('deleteitem', entry.name || ideString('filenewlabel'));
                remove.setAttribute('aria-label', remove.title);
                remove.onclick = removeEntryHandler(entry);
                row.append(select, remove);
                list.appendChild(row);
            }
        }

        /** @returns {void} No parameters. */
        function renderSelection() {
            editor.disabled = !selected;
            save.disabled = !selected;
            editor.value = selected ? selected.content : '';
            renderList();
            showTab();
        }

        /** @returns {void} No parameters. */
        function saveSelected() {
            if (!selected) {
                return;
            }
            try {
                const content = selected.content;
                const intendedName = selected.name.trim();
                if (entries.some((entry) => entry !== selected && entry.name && entry.name === intendedName)) {
                    throw new Error(ideString('fileduplicate'));
                }
                const result = store(files, selected.name, content, selected.format, selected.key);
                const {name, format} = result;
                selected.key = name;
                selected.name = name;
                selected.format = format;
                selected.content = content;
                selected.dirty = false;
                renderSelection();
                message(ideString('filesaved', name));
                onChange();
            } catch (error) {
                message(error.message, true);
            }
        }

        /** @returns {void} No parameters. */
        function close() {
            disposeJsonEditor();
            document.removeEventListener('keydown', onKeyDown);
            if (options.container) {
                right.remove();
            } else {
                overlay.remove();
            }
        }
        /**
         * @param {KeyboardEvent} event Keyboard event.
         */
        function onKeyDown(event) {
            if (event.key === 'Escape') {
                close();
            }
        }
        closeButton.onclick = close;
        if (!options.container) {
            document.addEventListener('keydown', onKeyDown);
        }
        formattedTab.onclick = () => {
            activeTab = 'formatted';
            showTab();
        };
        sourceTab.onclick = () => {
            activeTab = 'source';
            showTab();
            editor.focus();
        };
        editor.oninput = () => {
            if (!selected) {
                return;
            }
            selected.content = editor.value;
            changed();
        };
        save.onclick = saveSelected;
        pasteButton.onclick = async () => {
            try {
                if (entries.length >= MAX_FILES) {
                    throw new Error(ideString('filemax'));
                }
                const name = await paste(files, () => {});
                if (name === null) {
                    return;
                }
                if (entries.some((entry) => entry.key === name || entry.name === name)) {
                    delete files[name];
                    throw new Error(ideString('fileduplicate'));
                }
                const file = files[name];
                selected = {key: name, name, content: file.content, format: file.format, dirty: false};
                entries.push(selected);
                activeTab = 'formatted';
                renderSelection();
                message(ideString('fileadded', name));
                onChange();
            } catch (error) {
                message(error.message, true);
            }
        };
        create.onclick = () => {
            if (entries.length >= MAX_FILES) {
                message(ideString('filemax'), true);
                return;
            }
            selected = {key: null, name: '', content: '', format: null, dirty: true};
            entries.push(selected);
            activeTab = 'source';
            renderSelection();
            editName(selected, list.lastChild);
            message(ideString('filecreated'));
        };
        load.onclick = () => picker.click();
        picker.onchange = async () => {
            const file = picker.files && picker.files[0];
            picker.value = '';
            if (!file) {
                return;
            }
            try {
                if (entries.length >= MAX_FILES) {
                    throw new Error(ideString('filemax'));
                }
                if (file.size > MAX_FILE_BYTES) {
                    throw new Error(ideString('filetoolarge'));
                }
                const content = new TextDecoder('utf-8', {fatal: true}).decode(await file.arrayBuffer());
                if (entries.some((entry) => entry.name === file.name || entry.key === file.name)) {
                    throw new Error(ideString('fileduplicate'));
                }
                const hint = /\.csv$/i.test(file.name) ? 'csv' : null;
                selected = {key: null, name: file.name, content, format: hint, dirty: true};
                entries.push(selected);
                activeTab = 'formatted';
                renderSelection();
                message(ideString('fileloaded'));
            } catch (error) {
                message(error.message, true);
            }
        };
        renderSelection();
        if (!options.container) {
            closeButton.focus();
        }
        return {close, getDraft: () => (selected && selected.dirty ? Object.assign({}, selected) : null)};
    }

    /**
     * Paste and validate a new attachment.
     * @param {Object} files Attachment map.
     * @param {Function} onChange Change callback.
     * @returns {Promise<string|null>} Name of the added attachment, or null when cancelled.
     */
    async function paste(files, onChange) {
        if (!navigator.clipboard || !navigator.clipboard.readText) {
            throw new Error(ideString('clipboarddenied'));
        }
        const content = await navigator.clipboard.readText();
        const format = detect(content);
        if (!format) {
            throw new Error(ideString('clipboardempty'));
        }
        const name = window.prompt(ideString('filename'), 'datos.' + format);
        if (name === null) {
            return null;
        }
        const result = store(files, name, content, format);
        onChange();
        return result.name;
    }

    /**
     * Rename an attachment while preserving its content and format.
     * @param {Object} files Attachment map.
     * @param {string} oldName Existing name.
     * @param {Function} onChange Change callback.
     * @returns {void}
     */
    function rename(files, oldName, onChange) {
        const name = window.prompt(ideString('filerenameprompt'), oldName);
        if (name === null || name.trim() === oldName) {
            return;
        }
        const file = files[oldName];
        store(files, name, file.content, file.format, oldName);
        onChange();
    }

    return {open, paste, rename};
});
