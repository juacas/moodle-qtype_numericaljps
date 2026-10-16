import React from 'react';
import ReactDOM from 'react-dom';
import Plotly from 'plotly.js/dist/plotly';
import PlotlyEditor from 'react-chart-editor';
import 'react-chart-editor/lib/react-chart-editor.min.css';
import {normalizeFigure} from './figure';

function EditorHost({figure, dataSources, dataSourceOptions, onChange}) {
  const [state, setState] = React.useState(normalizeFigure(figure));
  const layout = {...state.layout, margin: {
    ...(state.layout.margin || {}), l: 10, r: 10, b: 10, t: 40, autoexpand: false
  }};
  const config = {...state.config, responsive: true, displaylogo: false};

  const handleUpdate = (data, layout, frames) => {
    const next = normalizeFigure({
      data,
      layout,
      frames,
      config: state.config
    });
    setState(next);
    if (typeof onChange === 'function') {
      onChange(next);
    }
  };

  return (
    <PlotlyEditor
      data={state.data}
      layout={layout}
      frames={state.frames}
      config={config}
      dataSources={dataSources}
      dataSourceOptions={dataSourceOptions}
      plotly={Plotly}
      onUpdate={handleUpdate}
      useResizeHandler
      advancedTraceTypeSelector
    />
  );
}

export function mount(container, figure, onChange, options = {}) {
  if (!container) {
    throw new Error('Chart editor container is required.');
  }

  let current = normalizeFigure(figure);

  const update = (next) => {
    current = normalizeFigure(next);
    if (typeof onChange === 'function') {
      onChange(current);
    }
  };

  ReactDOM.render(<EditorHost figure={current} dataSources={options.dataSources || {}}
    dataSourceOptions={options.dataSourceOptions || []} onChange={update} />, container);

  return {
    getFigure: () => current,
    destroy: () => ReactDOM.unmountComponentAtNode(container)
  };
}

window.JPSPlotlyChartEditor = {
  mount,
  Plotly
};
