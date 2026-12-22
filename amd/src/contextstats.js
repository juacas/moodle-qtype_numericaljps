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
 * @module     qtype_numericaljps/contextstats
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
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
