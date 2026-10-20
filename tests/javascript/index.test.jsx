/** @jest-environment jsdom */
import PlotlyEditor from 'react-chart-editor';
import {mount} from '../../charteditor/src/index';

jest.mock('plotly.js/dist/plotly', () => ({}));
jest.mock('react-chart-editor', () => jest.fn(() => null));
jest.mock('react-chart-editor/lib/react-chart-editor.min.css', () => ({}));

test('passes output variables and inline data to native Plotly selectors', () => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const editor = mount(container, {
    data: [{type: 'scatter', x: [3, 4, 5], xsrc: 'scatterx', y: [0, 1, 4], ysrc: '__inline_y'}],
    layout: {}, config: {}
  }, jest.fn(), {
    dataSources: {scatterx: [3, 4, 5], __inline_y: [0, 1, 4]},
    dataSourceOptions: [
      {label: 'scatterx', value: 'scatterx'},
      {label: 'Inline: Serie 1.y', value: '__inline_y'}
    ]
  });

  const props = PlotlyEditor.mock.calls[PlotlyEditor.mock.calls.length - 1][0];
  expect(props.data[0].xsrc).toBe('scatterx');
  expect(props.data[0].ysrc).toBe('__inline_y');
  expect(props.dataSources.scatterx).toEqual([3, 4, 5]);
  expect(props.dataSourceOptions).toContainEqual({label: 'Inline: Serie 1.y', value: '__inline_y'});
  expect(container.querySelector('textarea')).toBeNull();
  editor.destroy();
  container.remove();
});
