const path = require('path');

module.exports = {
  entry: './src/index.jsx',
  output: {
    path: path.resolve(__dirname, '../javascript'),
    filename: 'plotly-chart-editor.bundle.js'
  },
  // Plotly is already loaded by the Moodle runtime renderer. Do not bundle/minify
  // the ~9 MB Plotly distribution again inside the React chart editor bundle.
  // Webpack will resolve imports of plotly.js/dist/plotly from the global exposed
  // by plotlyRenderer.js after its AMD runtime load completes.
  externals: {
    'plotly.js/dist/plotly': 'JPSPlotlyRuntime'
  },
  module: {
    rules: [
      {
        test: /\.jsx?$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env', '@babel/preset-react']
          }
        }
      },
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader']
      }
    ]
  },
  resolve: {
    extensions: ['.js', '.jsx']
  }
};
