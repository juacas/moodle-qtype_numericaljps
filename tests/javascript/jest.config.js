const path = require('path');
const editorDir = path.resolve(__dirname, '../../charteditor');

module.exports = {
  rootDir: editorDir,
  roots: ['<rootDir>/../tests/javascript'],
  testEnvironment: 'node',
  moduleDirectories: ['<rootDir>/node_modules', 'node_modules'],
  transform: {
    '^.+\\.[jt]sx?$': [
      '<rootDir>/node_modules/babel-jest',
      {configFile: path.join(editorDir, 'babel.config.js')}
    ]
  }
};
