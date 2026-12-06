const path = require('path');
const editorDir = path.resolve(__dirname, '../../charteditor');

module.exports = {
  rootDir: editorDir,
  roots: ['<rootDir>/../tests/javascript'],
  testEnvironment: 'node',
  // Keep the test runtime and environment from the charteditor package together.
  // A fallback to Moodle's root node_modules can load a different Jest major.
  moduleDirectories: ['<rootDir>/node_modules'],
  transform: {
    '^.+\\.[jt]sx?$': [
      '<rootDir>/node_modules/babel-jest',
      {configFile: path.join(editorDir, 'babel.config.js')}
    ]
  }
};
