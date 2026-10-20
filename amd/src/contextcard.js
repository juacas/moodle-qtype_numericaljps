/** Shared JPScript context card for the collection and the question form. */
define([], function() {
    'use strict';

    const t = (key) => M.util.get_string('contextui_' + key, 'qtype_numericaljps');
    const node = (tag, className, value) => {
        const element = document.createElement(tag);
        if (className) { element.className = className; }
        if (value !== undefined) { element.textContent = value; }
        return element;
    };
    const date = value => value ? new Date(value * 1000).toLocaleString() : '—';
    const size = bytes => bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(1) + ' KB';

    function legacyPlotCount(vars) {
        const definitions = vars && vars.plotdefs;
        if (Array.isArray(definitions)) {
            return new Set(definitions.map((definition, index) => definition?.name ?? String(index))).size;
        }
        return definitions && typeof definitions === 'object' ? Object.keys(definitions).length : 0;
    }

    /** Normalize saved IDE data and collection metadata to the same card fields. */
    function mergeMetadata(previous, saved) {
        const metadata = Object.assign({}, previous, saved);
        metadata.id = Number(saved.ctx_id ?? saved.id ?? previous.id);
        metadata.version = Number(saved.context_version ?? saved.version ?? previous.version ?? 1);
        metadata.timecreated = saved.timecreated ?? previous.timecreated ?? Math.floor(Date.now() / 1000);
        metadata.timemodified = saved.timemodified ?? Math.floor(Date.now() / 1000);
        metadata.scriptsize = typeof saved.script === 'string' ? new Blob([saved.script]).size :
            saved.scriptsize ?? previous.scriptsize ?? 0;
        metadata.outputvars = typeof saved.outputvars === 'number' ? saved.outputvars :
            saved.output_vars ? Object.keys(saved.output_vars).length : previous.outputvars ?? 0;
        const persistedPlots = saved.plots && Object.keys(saved.plots).length;
        const hasPlotData = Object.prototype.hasOwnProperty.call(saved, 'plots') ||
            Object.prototype.hasOwnProperty.call(saved, 'output_vars');
        metadata.outputplots = typeof saved.outputplots === 'number' ? saved.outputplots :
            hasPlotData ? (persistedPlots || legacyPlotCount(saved.output_vars)) : previous.outputplots ?? 0;
        metadata.usecount = saved.usecount ?? previous.usecount ?? 0;
        return metadata;
    }

    function identity(ctx, options = {}) {
        const wrapper = node('div');
        const heading = node('div', 'jps-context-identity-heading');
        heading.appendChild(node('strong', '', ctx.name || t('context')));
        if (options.onEditDetails) {
            const edit = node('button', 'btn btn-link btn-sm jps-context-edit-details', '✎');
            edit.type = 'button';
            edit.title = t('editdetails');
            edit.setAttribute('aria-label', t('editdetails'));
            edit.onclick = event => options.onEditDetails(event.currentTarget);
            heading.appendChild(edit);
        }
        wrapper.append(heading, node('small', 'jps-context-uuid',
            (ctx.uuid || '') + ' · v' + (ctx.version || 1)));
        if (options.selected) {
            wrapper.appendChild(node('span', 'badge bg-primary jps-context-selected-badge', t('selected')));
        }
        wrapper.appendChild(node('p', 'jps-context-description', ctx.description || t('nodescription')));
        return wrapper;
    }

    function metric(kind, label, count, onDetail) {
        const button = node('button', 'jps-context-metric', label + ': ' + (count ?? 0));
        button.type = 'button';
        button.dataset.jpsDetail = kind;
        const title = kind === 'variables' ? t('viewvariables') :
            kind === 'usages' ? t('viewusages') : t('viewplots');
        button.title = title;
        button.setAttribute('aria-label', title);
        if (onDetail) { button.onclick = event => onDetail(kind, event.currentTarget); }
        return button;
    }

    function render(card, ctx, options = {}) {
        card.replaceChildren();
        if (!ctx) {
            card.appendChild(node('span', 'jps-selected-context-empty', t('noselected')));
            return;
        }
        card.classList.toggle('jps-context-current', Boolean(options.selected));
        card.classList.toggle('jps-context-recently-edited', Boolean(options.recent));
        if (options.selected) { card.setAttribute('aria-current', 'true'); }
        else { card.removeAttribute('aria-current'); }
        card.appendChild(identity(ctx, options));
        card.appendChild(node('div', '', t('created') + ': ' + date(ctx.timecreated)));
        card.appendChild(node('div', '', t('modified') + ': ' + date(ctx.timemodified)));
        card.appendChild(node('div', 'jps-context-script-size', t('script') + ': ' + size(ctx.scriptsize || 0)));
        const stats = node('div', 'jps-context-stats');
        stats.append(
            metric('variables', t('outputvars'), ctx.outputvars, options.onDetail),
            metric('usages', t('uses'), ctx.usecount, options.onDetail),
            metric('plots', t('plots'), ctx.outputplots, options.onDetail)
        );
        card.appendChild(stats);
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
        if (options.onEdit) { edit.onclick = options.onEdit; }
        actions.appendChild(edit);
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

    return {render, identity, metric, mergeMetadata};
});
