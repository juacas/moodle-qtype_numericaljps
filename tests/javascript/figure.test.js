import {normalizeFigure} from '../../charteditor/src/figure';

describe('normalizeFigure', () => {
  test('creates a safe empty figure', () => {
    expect(normalizeFigure(null)).toEqual({
      data: [],
      layout: {},
      frames: [],
      config: {}
    });
  });

  test('preserves Plotly data, layout, frames and config', () => {
    const figure = {
      data: [{type: 'scatter', x: [1, 2], y: [3, 4]}],
      layout: {title: {text: 'Test'}},
      frames: [{name: 'f1', data: []}],
      config: {responsive: true}
    };

    expect(normalizeFigure(figure)).toEqual(figure);
  });

  test('normalizes invalid collection properties', () => {
    expect(normalizeFigure({data: {}, frames: 'invalid'})).toEqual({
      data: [],
      layout: {},
      frames: [],
      config: {}
    });
  });
});
