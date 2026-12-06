/**
 * Manages the variables and the variables' panel for the JPS context.
 *
 * @copyright  2023-2024 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
define('varsManager', [], function () {
    /**
     * Guess the type of a variable from its string representation.
     * @param {*} val
     * @returns
     */
    function inferType(val) {
        if (val === '') {
            return '';
        }
        if (val === 'true' || val === 'false') {
            return 'bool';
        }
        if (val === 'null') {
            return 'null';
        }
        if (/^-?\d+(\.\d+)?$/.test(val)) {
            return 'number';
        }
        if (val.startsWith('[') && val.endsWith(']')) {
            return 'array';
        }
        if (val.startsWith('{') && val.endsWith('}')) {
            return 'object';
        }
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            return 'string';
        }
        return 'string';
    }
    /**
     * Parse a string representation of a value into its actual type.
     * @param {string} s
     * @returns {*}
     */
    function parseValue(s) {
        if (s === 'true') {
            return true;
        }
        if (s === 'false') {
            return false;
        }
        if (s === 'null') {
            return null;
        }
        if (/^-?\d+(\.\d+)?$/.test(s)) {
            return Number(s);
        }
        if ((s.startsWith('[') && s.endsWith(']')) || (s.startsWith('{') && s.endsWith('}'))) {
            try {
                return JSON.parse(s);
            } catch (e) {
                return s;
            }
        }
        if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
            return s.slice(1, -1);
        }
        return s;
    }
    /**
     * Add a new variable row to the table.
     * @param {HTMLElement} tbody
     * @param {string} name
     * @param {string} value
     */
    function addVarRow(tbody, name = '', value = '') {
        const strvalue = JSON.stringify(value, null, 2);
        const tr = document.createElement('tr');
        const tdName = document.createElement('td');
        const tdType = document.createElement('td');
        const tdValue = document.createElement('td');
        const tdDel = document.createElement('td');
        const inName = document.createElement('input');
        inName.value = name;
        const inType = document.createElement('input');
        inType.value = inferType(strvalue);
        const inVal = document.createElement('input');
        inVal.value = strvalue;

        const del = document.createElement('button');
        del.textContent = 'x';
        del.className = 'deleteBtn';
        del.title = M.util.get_string('jpside_deletevariable', 'qtype_numericaljps', name);
        del.setAttribute('aria-label', del.title);
        del.onclick = () => tr.remove();
        tdName.appendChild(inName);
        tdType.appendChild(inType);
        tdValue.appendChild(inVal);
        tdDel.appendChild(del);
        tr.append(tdName, tdType, tdValue, tdDel);
        tbody.appendChild(tr);
    }
    /**
     * Collect variables from the table body.
     * @param {HTMLElement} tbody
     * @returns {Object}
     */
    function collectVars(tbody) {
        const vars = {};
        tbody.querySelectorAll('tr').forEach((tr) => {
            const ins = tr.querySelectorAll('input');
            const name = ins[0].value.trim();
            const val = ins[2].value.trim();
            if (!name) {
                return;
            }
            vars[name] = parseValue(val);
        });
        return vars;
    }
    return {addVarRow, collectVars};
});
