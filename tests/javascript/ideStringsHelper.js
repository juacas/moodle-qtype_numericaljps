const fs = require('fs');
const path = require('path');
const source = fs.readFileSync(path.resolve(__dirname, '../../lang/es/qtype_numericaljps.php'), 'utf8');
const strings = Object.fromEntries([...source.matchAll(/\$string\['(jpside_[^']+)'\] = '((?:\\'|[^'])*)';/g)]
  .map(match => [match[1], match[2].replace(/\\'/g, "'").replace(/\\\\/g, '\\')]));
module.exports = {util: {get_string: (key, component, value) => {
  const text = strings[key] || key;
  if (value && typeof value === 'object') {
    return text.replace(/\{\$a->(\w+)\}/g, (match, key) => value[key] ?? match);
  }
  return value === undefined ? text : text.replace('{$a}', value);
}}};
