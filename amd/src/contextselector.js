define(['jquery', 'core/notification'], function ($, notification) {

    /**
     *
     * @param {*} url
     * @param {*} onResult
     * @returns
     */
    function openEditor(url, onResult) {
        const w = window.open(url, '_blank');
        if (!w) {
            notification.alert('Popup blocked', 'Allow popups to edit JPS context.', '');
            return;
        }
        w.applyContextResult = onResult;
    }


    return {
        init: function (buttonid, selectid, hiddenid) {
            window.$ = $;
            const btn = $('#' + buttonid);
            const selectEl = $('#' + selectid);

            // function applyResult(data) {
            //     // data esperado: {id, name, version, contextjson}
            //     if (!data || typeof data !== 'object' || !data.ctx_id) {
            //         notification.alert('Error', 'Invalid context data returned. <pre>' + JSON.stringify(data) + '</pre>', '');
            //         return;
            //     }
            //     // Añadir/actualizar opción en el select.
            //     let opt = selectEl.find('option[value="' + data.id + '"]');
            //     const label = data.name + ' (v' + data.version + ')';
            //     if (!opt.length) {
            //         selectEl.append($('<option>', { value: data.id, text: label }));
            //     } else {
            //         opt.text(label);
            //     }
            //     selectEl.val(data.id);
            //     hiddenEl.val(JSON.stringify(data)); // Guardar JSON.
            // }
            /**
             *
             * @param {*} ctx
             * @returns
             */
            function applyResult (ctx) {
                if (!ctx || typeof ctx !== 'object' || !ctx.ctx_id) { return; }
                const hiddenEl = $('#' + hiddenid);
                if (!selectEl) { return; }

                const id = String(ctx.ctx_id || '');
                const label = `${ctx.name || 'Context'}${ctx.context_version ? ' (v' + ctx.context_version + ')' : ''}`;

                let $opt = selectEl.find(`option[value="${id}"]`);
                if (!$opt.length) {
                    selectEl.append($('<option>', { value: id, text: label }));
                } else {
                    $opt.text(label);
                }
                selectEl.val(id).trigger('change');
                if (hiddenEl && hiddenEl.length) { hiddenEl.val(JSON.stringify(ctx)); }

                // } else {
                //     let opt = select.querySelector(`option[value="${id}"]`);
                //     if (!opt) {
                //         opt = parentWin.document.createElement('option');
                //         opt.value = id;
                //         opt.textContent = label;
                //         select.appendChild(opt);
                //     } else {
                //         opt.textContent = label;
                //     }
                //     select.value = id;
                //     if (hidden) { hidden.value = JSON.stringify(ctx); }
                // }
            }

            btn.on('click', function (e) {
                e.preventDefault();
                const url = $(this).data('editor-url');
                // Add cjpscontextid to url.
                const contextid = selectEl.val();
                const openEditorUrl = new URL(url, window.location.origin);
                openEditorUrl.searchParams.set('jpscontextid', contextid);

                openEditor(openEditorUrl.toString(), applyResult);
            });

            // Si el usuario elige "New..." en el select, abrir editor.
            selectEl.on('change', function () {
                if ($(this).val() === 'new') {
                    btn.trigger('click');
                }
            });
        }
    };
});