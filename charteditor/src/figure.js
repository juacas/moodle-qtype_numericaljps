export function normalizeFigure(figure) {
  const source = figure || {};
  return {
    data: Array.isArray(source.data) ? source.data : [],
    layout: source.layout || {},
    frames: Array.isArray(source.frames) ? source.frames : [],
    config: source.config || {}
  };
}
