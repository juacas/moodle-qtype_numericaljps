define(['qtype_numericaljps/jps/plotRenderer'], (PlotRenderer) => {
  'use strict';

  const WIDGET_MARK = '__jpsPlotWidget__';

  /**
   * Initialise plot containers. Legacy data-mathplotwidget markup is retained;
   * the plot definition selects the rendering engine (mathplot by default).
   */
  const init = () => {
    const nodes = document.querySelectorAll('[data-mathplotwidget], [data-jpsplot]');
    nodes.forEach((el) => {
      if (el[WIDGET_MARK]) { return; }

      const raw = el.getAttribute('data-jpsplot') || el.getAttribute('data-mathplotwidget');
      if (!raw) { return; }

      let definition;
      try {
        definition = JSON.parse(decodeURIComponent(raw));
      } catch (e) {
        return;
      }

      // Mark before asynchronous rendering to avoid duplicate initialisation.
      el[WIDGET_MARK] = {definition: definition, pending: true};
      PlotRenderer.render(el, definition || {}).then((widget) => {
        el[WIDGET_MARK] = widget || {definition: definition};
      }).catch(() => {
        delete el[WIDGET_MARK];
      });
    });
  };

  return { init };
});
