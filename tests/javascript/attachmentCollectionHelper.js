const fs = require('fs');
const path = require('path');
const vm = require('vm');

module.exports = function loadAttachmentCollection() {
  const filename = path.resolve(__dirname, '../../amd/src/jps/attachmentCollection.js');
  let api;
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    define: (deps, factory) => { api = factory(); }, JSON, Object, Array
  }, {filename});
  return api;
};
