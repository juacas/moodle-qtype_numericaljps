/** Read-only context cards for the JPScript administration statistics page. */
define(['qtype_numericaljps/contextcard'], function (ContextCard) {
    'use strict';

    /**
     * Attach the read-only card dialog to each ranked context.
     */
    function init() {
        const container = document.querySelector('[data-jps-contexts]');
        if (!container) {
            return;
        }
        const contexts = JSON.parse(container.dataset.jpsContexts);
        const byId = new Map(contexts.map((context) => [String(context.id), context]));
        document.addEventListener('click', (event) => {
            const button = event.target.closest('[data-jps-context-id]');
            if (!button) {
                return;
            }
            const context = byId.get(button.dataset.jpsContextId);
            if (!context) {
                return;
            }
            const overlay = document.createElement('div');
            overlay.className = 'jps-context-overlay';
            const dialog = document.createElement('section');
            dialog.className = 'jps-context-dialog';
            dialog.setAttribute('role', 'dialog');
            dialog.setAttribute('aria-modal', 'true');
            dialog.setAttribute('aria-label', context.name);
            const close = document.createElement('button');
            close.type = 'button';
            close.className = 'btn btn-outline-secondary';
            close.textContent = '×';
            close.setAttribute('aria-label', M.util.get_string('contextui_close', 'qtype_numericaljps'));
            const header = document.createElement('header');
            header.className = 'jps-context-header';
            const title = document.createElement('h2');
            title.textContent = context.name;
            header.append(title, close);
            const body = document.createElement('div');
            body.className = 'jps-context-body';
            const card = document.createElement('article');
            card.className = 'jps-context-card';
            ContextCard.render(card, context, {readOnly: true});
            if (context.owner) {
                const owner = document.createElement('div');
                owner.className = 'jps-context-owner';
                owner.textContent =
                    M.util.get_string('executionstats_owner', 'qtype_numericaljps') + ': ' + context.owner;
                card.appendChild(owner);
            }
            body.appendChild(card);
            dialog.append(header, body);
            overlay.appendChild(dialog);
            document.body.appendChild(overlay);
            const dismiss = () => {
                document.removeEventListener('keydown', onKeydown);
                overlay.remove();
                button.focus();
            };
            /**
             * Close the dialog with Escape.
             * @param {KeyboardEvent} keyevent Key press.
             */
            function onKeydown(keyevent) {
                if (keyevent.key === 'Escape') {
                    dismiss();
                }
            }
            close.onclick = dismiss;
            overlay.onclick = (clickevent) => {
                if (clickevent.target === overlay) {
                    dismiss();
                }
            };
            document.addEventListener('keydown', onKeydown);
            close.focus();
        });
    }

    return {init};
});
