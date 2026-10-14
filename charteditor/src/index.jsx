import React from 'react';
import ReactDOM from 'react-dom';
import Plotly from 'plotly.js/dist/plotly';
import PlotlyEditor from 'react-chart-editor';
import 'react-chart-editor/lib/react-chart-editor.css';

function EditorHost({figure, onChange}) {
  const initial = figure || {};
  const [state, setState] = React.useState({
    data: Array.isArray(initial.data) ? initial.data : [],
    layout: initial.layout || {},
    frames: Array.isArray(initial.frames) ? initial.frames : [],
    config: initial.config || {}
  });

  const handleUpdate = (data, layout, frames) => {
    const next = {
      data: data || [],
      layout: layout || {},
      frames: frames || [],
      config: state.config || {}
    };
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

  let current = {
    data: Array.isArray(figure && figure.data) ? figure.data : [],
    layout: (figure && figure.layout) || {},
    frames: Array.isArray(figure && figure.frames) ? figure.frames : [],
    config: (figure && figure.config) || {}
  };

  const update = (next) => {
    current = next;
    if (typeof onChange === 'function') {
      onChange(next);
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
