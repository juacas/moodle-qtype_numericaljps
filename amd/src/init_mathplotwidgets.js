define(['qtype_numericaljps/jps/mathPlotWidget'], (MathPlotWidget) => {
  'use strict';

  /**
   * Inicializa todos los contenedores que tengan data-mathplotwidget con JSON de configuración.
   */
  const init = () => {
    const nodes = document.querySelectorAll('[data-mathplotwidget]');
    nodes.forEach((el) => {
      const raw = el.getAttribute('data-mathplotwidget');
      if (!raw) {
        return;
      }
      let opts;
      try {
        opts = JSON.parse(decodeURIComponent(raw));
      } catch (e) {
        // Invalid JSON, skip this element.
        return;
      }
      try {
        // Instancia el widget en cada contenedor.
        const widget = new MathPlotWidget(el, opts || {});
        // Guarda referencia por si se necesita actualizar desde fuera.
        el.__mathPlotWidget__ = widget;
      } catch (e) {
        // Silencioso para no romper la página.
      }
    });
  };

  return { init };
});