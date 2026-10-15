import React from 'react';
import ReactDOM from 'react-dom';
import Plotly from 'plotly.js/dist/plotly';
import PlotlyEditor from 'react-chart-editor';
import 'react-chart-editor/lib/react-chart-editor.css';
import {normalizeFigure} from './figure';

function EditorHost({figure, onChange}) {
  const [state, setState] = React.useState(normalizeFigure(figure));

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
      layout={state.layout}
      frames={state.frames}
      config={state.config}
      dataSources={{}}
      dataSourceOptions={[]}
      plotly={Plotly}
      onUpdate={handleUpdate}
      useResizeHandler
      advancedTraceTypeSelector
    />
  );
}

function mount(container, figure, onChange) {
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

  ReactDOM.render(<EditorHost figure={current} onChange={update} />, container);

  return {
    getFigure: () => current,
    destroy: () => ReactDOM.unmountComponentAtNode(container)
  };
}

window.JPSPlotlyChartEditor = {
  mount,
  Plotly
};
