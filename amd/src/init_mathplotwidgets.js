define(['qtype_numericaljps/jps/mathPlotWidget'], (MathPlotWidget) => {
  'use strict';

  const WIDGET_MARK = '__mathPlotWidget__';

  /**
   * Inicializa todos los contenedores que tengan data-mathplotwidget con JSON de configuración.
   */
  const init = () => {
    const nodes = document.querySelectorAll('[data-mathplotwidget]');
    nodes.forEach((el) => {
      // Avoid installing twice on the same container.
      if (el[WIDGET_MARK]) { return; }

      const raw = el.getAttribute('data-mathplotwidget');
      if (!raw) { return; }

      let opts;
      try { opts = JSON.parse(decodeURIComponent(raw)); } catch (e) { return; }

      try {
        // Instancia el widget en cada contenedor.
        const widget = new MathPlotWidget(el, opts || {});
        // Mark container to prevent re-initialization.
        el[WIDGET_MARK] = widget;
      } catch (e) {
        // Silently skip on errors.
      }
    });
  };

  return { init };
});