const fs = require('fs');
const path = require('path');

const source = require.resolve('plotly.js/dist/plotly.min.js');
const target = path.resolve(__dirname, '../../javascript/plotly-2.27.0.min.js');

fs.mkdirSync(path.dirname(target), {recursive: true});
fs.copyFileSync(source, target);

const size = fs.statSync(target).size;
console.log(`Copied Plotly runtime to ${target} (${(size / 1024 / 1024).toFixed(2)} MiB)`);
