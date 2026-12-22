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
 * @module     qtype_numericaljps/contextcard
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/** Shared JPScript context card for the collection and the question form. */
define([], function () {
    'use strict';

    const t = (key, value) => M.util.get_string('contextui_' + key, 'qtype_numericaljps', value);
    const node = (tag, className, value) => {
        const element = document.createElement(tag);
        if (className) {
            element.className = className;
        }
        if (value !== undefined) {
            element.textContent = value;
        }
        return element;
    };
    const date = (value) => (value ? new Date(value * 1000).toLocaleString() : '—');
    const size = (bytes) => (bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(1) + ' KB');

    /**
     * Count plots stored in legacy output variables.
     * @param {object} vars Output variables.
     * @returns {number} Number of plots.
     */
    function legacyPlotCount(vars) {
        const definitions = vars && vars.plotdefs;
        if (Array.isArray(definitions)) {
            return new Set(definitions.map((definition, index) => definition?.name ?? String(index))).size;
        }
        return definitions && typeof definitions === 'object' ? Object.keys(definitions).length : 0;
    }

    /**
     * Normalize saved IDE data and collection metadata to the same card fields.
     * @param {object} previous Previous metadata.
     * @param {object} saved Saved context.
     * @returns {object} Card metadata.
     */
    // Legacy and current context payloads have several independently optional metadata fields.
    // eslint-disable-next-line complexity
    function mergeMetadata(previous, saved) {
        const metadata = Object.assign({}, previous, saved);
        metadata.id = Number(saved.ctx_id ?? saved.id ?? previous.id);
        metadata.version = Number(saved.context_version ?? saved.version ?? previous.version ?? 1);
        metadata.timecreated = saved.timecreated ?? previous.timecreated ?? Math.floor(Date.now() / 1000);
        metadata.timemodified = saved.timemodified ?? Math.floor(Date.now() / 1000);
        metadata.scriptsize = previous.scriptsize ?? 0;
        if (typeof saved.script === 'string') {
            metadata.scriptsize = new TextEncoder().encode(saved.script).length;
        }
        if (typeof saved.scriptsize === 'number') {
            metadata.scriptsize = saved.scriptsize;
        }
        metadata.outputvars = previous.outputvars ?? 0;
        if (saved.output_vars) {
            metadata.outputvars = Object.keys(saved.output_vars).length;
        }
        if (typeof saved.outputvars === 'number') {
            metadata.outputvars = saved.outputvars;
        }
        const persistedPlots = saved.plots && Object.keys(saved.plots).length;
        const hasPlotData =
            Object.prototype.hasOwnProperty.call(saved, 'plots') ||
            Object.prototype.hasOwnProperty.call(saved, 'output_vars');
        metadata.outputplots = previous.outputplots ?? 0;
        if (hasPlotData) {
            metadata.outputplots = persistedPlots || legacyPlotCount(saved.output_vars);
        }
        if (typeof saved.outputplots === 'number') {
            metadata.outputplots = saved.outputplots;
        }
        metadata.usecount = saved.usecount ?? previous.usecount ?? 0;
        metadata.definitioncount = saved.definitioncount ?? previous.definitioncount ?? metadata.usecount;
        metadata.activitycount = saved.activitycount ?? previous.activitycount ?? 0;
        return metadata;
    }

    /**
     * Build the context name, description and UUID.
     * @param {object} ctx Context metadata.
     * @param {object} options Actions and selection state.
     * @returns {HTMLElement} Identity element.
     */
    function identity(ctx, options = {}) {
        const wrapper = node('div');
        const heading = node('div', 'jps-context-identity-heading');
        heading.appendChild(node('strong', '', ctx.name || t('context')));
        if (options.onEditDetails) {
            const edit = node('button', 'btn btn-link btn-sm jps-context-edit-details', '✎');
            edit.type = 'button';
            edit.title = t('editdetails');
            edit.setAttribute('aria-label', t('editdetails'));
            edit.onclick = (event) => options.onEditDetails(event.currentTarget);
            heading.appendChild(edit);
        }
        wrapper.append(heading, node('small', 'jps-context-uuid', (ctx.uuid || '') + ' · v' + (ctx.version || 1)));
        if (options.selected) {
            wrapper.appendChild(node('span', 'badge bg-primary jps-context-selected-badge', t('selected')));
        }
        wrapper.appendChild(node('p', 'jps-context-description', ctx.description || t('nodescription')));
        return wrapper;
    }

    /**
     * Build a button opening a context detail view.
     * @param {string} kind Detail view.
     * @param {string} label Translated label.
     * @param {number} count Value to display.
     * @param {function} onDetail Detail handler.
     * @returns {HTMLElement} Detail button.
     */
    function metric(kind, label, count, onDetail) {
        if (!onDetail) {
            return node('span', 'jps-context-metric', label + ': ' + (count ?? 0));
        }
        const button = node('button', 'jps-context-metric', label + ': ' + (count ?? 0));
        button.type = 'button';
        button.dataset.jpsDetail = kind;
        const titles = {
            variables: 'viewvariables',
            definitions: 'viewdefinitions',
            activityuses: 'viewactivityuses',
            plots: 'viewplots'
        };
        const title = t(titles[kind] || 'viewplots');
        button.title = title;
        button.setAttribute('aria-label', title);
        if (onDetail) {
            button.onclick = (event) => onDetail(kind, event.currentTarget);
        }
        return button;
    }

    /**
     * Render the shared context card.
     * @param {HTMLElement} card Card container.
     * @param {object} ctx Context metadata.
     * @param {object} options Actions and selection state.
     */
    function render(card, ctx, options = {}) {
        card.replaceChildren();
        if (!ctx) {
            card.appendChild(node('span', 'jps-selected-context-empty', t('noselected')));
            return;
        }
        card.classList.toggle('jps-context-current', Boolean(options.selected));
        card.classList.toggle('jps-context-recently-edited', Boolean(options.recent));
        if (options.selected) {
            card.setAttribute('aria-current', 'true');
        } else {
            card.removeAttribute('aria-current');
        }
        card.appendChild(identity(ctx, options));
        card.appendChild(node('div', '', t('created') + ': ' + date(ctx.timecreated)));
        card.appendChild(node('div', '', t('modified') + ': ' + date(ctx.timemodified)));
        card.appendChild(node('div', 'jps-context-script-size', t('script') + ': ' + size(ctx.scriptsize || 0)));
        const stats = node('div', 'jps-context-stats');
        stats.append(
            metric('variables', t('outputvars'), ctx.outputvars, options.onDetail),
            metric('definitions', t('definitions'), ctx.definitioncount ?? ctx.usecount, options.onDetail),
            metric('activityuses', t('activityuses'), ctx.activitycount, options.onDetail),
            metric('plots', t('plots'), ctx.outputplots, options.onDetail)
        );
        card.appendChild(stats);
        if (options.readOnly) {
            return;
        }
        const actions = node('div', 'jps-context-actions');
        if (options.onSelect) {
            const select = node('button', 'btn btn-primary btn-sm', t('select'));
            select.type = 'button';
            select.onclick = options.onSelect;
            actions.appendChild(select);
        }
        const edit = node('button', 'btn btn-outline-secondary btn-sm', t('edit'));
        edit.type = 'button';
        edit.dataset.jpsAction = 'edit';
        edit.title = usageWarning(ctx) || t('edit');
        if (options.onEdit) {
            edit.onclick = options.onEdit;
        }
        actions.appendChild(edit);
        actions.appendChild(downloadButton(options.onExport));
        actions.appendChild(uploadButton(options.onImport));
        if (options.onDelete) {
            const remove = node('button', 'btn btn-outline-danger btn-sm', '🗑');
            remove.type = 'button';
            remove.title = t('delete');
            remove.setAttribute('aria-label', t('delete'));
            remove.onclick = options.onDelete;
            actions.appendChild(remove);
        }
        card.appendChild(actions);
    }

    /**
     * Explain the effect of saving a UUID shared by questions or activity usages.
     * @param {object} ctx Context metadata.
     * @returns {string} Advisory, or an empty string for an unshared context.
     */
    function usageWarning(ctx) {
        const counts = {
            definitions: Number(ctx.definitioncount ?? ctx.usecount ?? 0),
            activities: Number(ctx.activitycount || 0)
        };
        return counts.definitions > 1 || counts.activities > 1 ? t('sharedwarning', counts) : '';
    }

    /**
     * Create the download action shared by cards and table rows.
     * @param {function} onExport Optional export handler receiving the button.
     * @returns {HTMLElement} Download button.
     */
    function downloadButton(onExport) {
        const button = node('button', 'btn btn-outline-secondary btn-sm jps-context-export');
        button.type = 'button';
        button.dataset.jpsAction = 'export';
        button.title = t('export');
        button.setAttribute('aria-label', t('export'));
        const icon = node('i', 'fa fa-download');
        icon.setAttribute('aria-hidden', 'true');
        button.appendChild(icon);
        if (onExport) {
            button.onclick = (event) => onExport(event.currentTarget);
        }
        return button;
    }

    /**
     * Create the upload action to replace a context without changing its UUID.
     * @param {function} onImport Optional import handler receiving the button.
     * @returns {HTMLElement} Upload button.
     */
    function uploadButton(onImport) {
        const button = node('button', 'btn btn-outline-secondary btn-sm jps-context-replace');
        button.type = 'button';
        button.dataset.jpsAction = 'import';
        button.title = t('replace');
        button.setAttribute('aria-label', t('replace'));
        const icon = node('i', 'fa fa-upload');
        icon.setAttribute('aria-hidden', 'true');
        button.appendChild(icon);
        if (onImport) {
            button.onclick = (event) => onImport(event.currentTarget);
        }
        return button;
    }

    return {render, identity, metric, mergeMetadata, usageWarning, downloadButton, uploadButton};
});
