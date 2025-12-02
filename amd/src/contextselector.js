define(['jquery', 'core/notification'], function ($, notification) {

    /**
     *
     * @param {*} url
     * @param {*} onResult
     * @returns
     */
    function openEditor(url, onResult) {
        const w = window.open(url, '_blank', 'noopener,noreferrer,width=1280,height=800');
        if (!w) {
            notification.alert('Popup blocked', 'Allow popups to edit JPS context.', '');
            return;
        }
        // Polling para detectar callback en la ventana hija.
        const interval = setInterval(function () {
            if (w.closed) {
                clearInterval(interval);
                return;
            }
            // Se espera que la app defina window.JPSCRIPT_CONTEXT_RESULT cuando cierra.
            try {
                if (w.JPSCRIPT_CONTEXT_DONE && w.JPSCRIPT_CONTEXT_RESULT) {
                    const data = w.JPSCRIPT_CONTEXT_RESULT;
                    w.close();
                    clearInterval(interval);
                    onResult(data);
                }
            } catch (e) {
                // Ignorar errores cross-origin si aplica.
            }
        }, 1000);
    }
    /**
     *
     * @param {*} data
     * @param {*} selectEl
     * @param {*} hiddenEl
     * @returns
     */
    function applyResult(data, selectEl, hiddenEl) {
        // data esperado: {id, name, version, contextjson}
        if (!data || typeof data !== 'object' || !data.id) {
            notification.alert('Error', 'Invalid context data returned.', '');
            return;
        }
        // Añadir/actualizar opción en el select.
        let opt = selectEl.find('option[value="' + data.id + '"]');
        const label = data.name + ' (v' + data.version + ')';
        if (!opt.length) {
            selectEl.append($('<option>', { value: data.id, text: label }));
        } else {
            opt.text(label);
        }
        selectEl.val(data.id);
        hiddenEl.val(JSON.stringify(data)); // Guardar JSON.
    }

    return {
        init: function (cfg) {
            const btn = $('#' + cfg.buttonid);
            const selectEl = $('#' + cfg.selectid);
            const hiddenEl = $('#' + cfg.hiddenid);

            btn.on('click', function (e) {
                e.preventDefault();
                const url = $(this).data('editor-url');
                openEditor(url, function (res) {
                    applyResult(res, selectEl, hiddenEl);
                });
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