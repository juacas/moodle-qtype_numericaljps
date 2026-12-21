<?php
// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

namespace qtype_numericaljps;

/**
 * Class jpscontext que representa la configuración de una ejecución de JPScript.
 *
 * Propiedades:
 *  id: identificador del contexto
 *   version: entero incremenal
 *   last_run: timestamp (opcional)
 *   script: texto con el programa,
 *   input_vars: array de elementos de tipos nativos y arrays con de anidamiento.
 *   output_vars: igual que input_vars
 *   output: array de strings.
 *
 * @package    qtype_numericaljps
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class jpscontext {
    /** @var string|null id local del contexto, puede ser null */
    public $id;
    /** @var string UUID of the context for all versions. */
    public $uuid;
    /** @var string name of the context */
    public $name;
    /** @var string Optional human-readable description. */
    public $description;
    /** @var int  */
    public $version;
    /** @var int */
    public $lastrun;
    /** @var int */
    public $timecreated = 0;
    /** @var int */
    public $timemodified = 0;
    /** @var string */
    public $script;
    /** @var array */
    public $inputvars;
    /** @var array<string,array{format:string,content:string}> */
    public $files;
    /** @var array<string,array{engine:string,definition:array}> Persistent plot definitions. */
    public $plots;
    /** @var array */
    public $outputvars;
    /** @var array */
    public $outputconsole;
    /** @var array */
    public $outputplots;
    /** @var int optional. Not persisted. Calculated by jpscontextmanager. */
    public $usecount;
    /** @var int optional. Referencing question definitions. */
    public $definitioncount;
    /** @var int optional. Non-preview activity usages of linked questions. */
    public $activitycount;
    /**
     *  'terminated' exited normally or by a breakpoint.
     *  'steps'      number of steps executed.
     *  'lastValue'  value of the last expression executed.
     *  'line'       line number currently executed.
     *  'col'        column number currently executed.
     *
     * On error:
     *  'error'      error message.
     *  'reason'     reason for termination.
     *
     * @var array optional. Runtime information from last execution. */
    public $runtimeinfo = null;
    /**
     * Constructor. Empty context.
     */
    public function __construct() {
        $this->id = null;
        $this->uuid = null;
        $this->name = '';
        $this->description = '';
        $this->version = 0;
        $this->lastrun = 0;
        $this->script = '';
        $this->inputvars = [];
        $this->files = [];
        $this->plots = [];
        $this->outputvars = [];
        $this->outputconsole = [];
        $this->outputplots = [];
        $this->usecount = 0;
        $this->definitioncount = 0;
        $this->activitycount = 0;
    }
    /**
     * Serialize to JSON.
     */
    public function to_json(): string {
        return json_encode([
            'ctx_id' => $this->id,
            'uuid' => $this->uuid,
            'name' => $this->name,
            'description' => $this->description,
            'context_version' => (int) $this->version,
            'last_run' => (int) $this->lastrun,
            'timecreated' => (int)$this->timecreated,
            'timemodified' => (int)$this->timemodified,
            'script' => $this->script,
            'input_vars' => $this->inputvars,
            'files' => (object)$this->files,
            'plots' => (object)$this->plots,
            'output_vars' => $this->outputvars,
            'output_console' => $this->outputconsole ?? [],
            'output_plots' => $this->outputplots ?? [],
            'runtimeinfo' => $this->runtimeinfo ?? null,
        ], JSON_UNESCAPED_UNICODE);
    }
    /**
     * Deserialize from JSON.
     * @param string $json
     * @return jpscontext
     */
    public function load_json(string $json): void {
        $data = json_decode($json, true, 512, JSON_THROW_ON_ERROR);
        $this->id = $data['ctx_id'] ?? null;
        $this->uuid = isset($data['uuid']) ? $data['uuid'] : null;
        $this->name = $data['name'] ?? '';
        $this->description = $data['description'] ?? '';
        $this->version = (int)($data['context_version'] ?? 0);
        $this->lastrun = $data['last_run'] ?? 0;
        $this->timecreated = $data['timecreated'] ?? 0;
        $this->timemodified = $data['timemodified'] ?? 0;
        $this->script = $data['script'] ?? '';
        $this->inputvars = $data['input_vars'] ?? [];
        $this->files = $data['files'] ?? [];
        $this->plots = $data['plots'] ?? [];
        $this->outputvars = $data['output_vars'] ?? [];
        $this->outputconsole = $data['output_console'] ?? [];
        $this->outputplots = $data['output_plots'] ?? [];
        $this->runtimeinfo = $data['runtimeinfo'] ?? null;
    }
    /**
     * Deserialize from array.
     * @param array $data
     */
    public function load_array(array $data) {
        $this->id = $data['ctx_id'] ?? null;
        $this->uuid = isset($data['uuid']) ? $data['uuid'] : self::uuidv4();
        $this->name = $data['name'] ?? '';
        $this->description = $data['description'] ?? '';
        $this->version = (int)($data['context_version'] ?? 0);
        $this->lastrun = $data['last_run'] ?? 0;
        $this->timecreated = $data['timecreated'] ?? 0;
        $this->timemodified = $data['timemodified'] ?? 0;
        $this->script = $data['script'] ?? '';
        $this->inputvars = $data['input_vars'] ?? [];
        $this->files = $data['files'] ?? [];
        $this->plots = $data['plots'] ?? [];
        $this->outputvars = $data['output_vars'] ?? [];
        $this->outputconsole = $data['output_console'] ?? [];
        $this->outputplots = $data['output_plots'] ?? [];
        $this->runtimeinfo = $data['runtimeinfo'] ?? null;
    }
    /**
     * Create jpscontext from array.
     * @param array $data
     * @return jpscontext
     */
    public static function from_array(array $data): jpscontext {
        $ctx = new jpscontext();
        $ctx->load_array($data);
        return $ctx;
    }
    /**
     * Create jpscontext from JSON.
     * @param string $json
     * @return jpscontext
     */
    public static function from_json(string $json): jpscontext {
        $ctx = new jpscontext();
        $ctx->load_json($json);
        return $ctx;
    }

    /**
     * Validate a portable context file and ignore its platform-local database ID.
     * This does not execute the script or materialise plot references.
     * @param string $json Complete exported context.
     * @return jpscontext Validated context, ready for UUID-based storage.
     */
    public static function from_import_json(string $json): jpscontext {
        // Some text editors add a UTF-8 byte order mark to JSON files.
        $json = preg_replace('/^\xEF\xBB\xBF/', '', $json);
        try {
            $data = json_decode($json, false, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException $e) {
            throw new \moodle_exception('contextui_invalidjson', 'qtype_numericaljps');
        }
        $invalid = static function (string $field): void {
            throw new \moodle_exception('contextui_invalidcontextfield', 'qtype_numericaljps', '', $field);
        };
        if (!($data instanceof \stdClass)) {
            $invalid('context');
        }
        foreach (['name', 'script'] as $field) {
            if (!isset($data->$field) || !is_string($data->$field)) {
                $invalid($field);
            }
        }
        if (\core_text::strlen($data->name) > 255) {
            $invalid('name');
        }
        if (isset($data->description) && !is_string($data->description)) {
            $invalid('description');
        }
        if (
            isset($data->uuid) && (!is_string($data->uuid) ||
                !preg_match('/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i', $data->uuid))
        ) {
            $invalid('uuid');
        }
        foreach (['context_version', 'last_run', 'timecreated', 'timemodified'] as $field) {
            if (isset($data->$field) && (!is_int($data->$field) || $data->$field < 0)) {
                $invalid($field);
            }
        }
        foreach (['input_vars', 'output_vars', 'files', 'plots', 'output_console', 'output_plots', 'runtimeinfo'] as $field) {
            if (isset($data->$field) && !is_array($data->$field) && !($data->$field instanceof \stdClass)) {
                $invalid($field);
            }
        }
        foreach (['output_console', 'output_plots'] as $field) {
            if (isset($data->$field) && !is_array($data->$field)) {
                $invalid($field);
            }
        }
        $ctx = self::from_json($json);
        $ctx->id = null;
        if ($ctx->uuid !== null) {
            $ctx->uuid = strtolower($ctx->uuid);
        }
        require_once(__DIR__ . '/../JPScript/DataFiles.php');
        \qtype_numericaljps\jpscript\JPScriptDataFiles::validate($ctx->files);
        foreach ($ctx->plots as $id => $record) {
            // PHP converts numeric object keys to integer array keys when decoding JSON.
            $id = (string)$id;
            if (
                $id === '' || str_contains($id, '[') || str_contains($id, ']') ||
                    preg_match('/[[:cntrl:]]/', $id) ||
                    in_array($id, ['__proto__', 'constructor', 'prototype'], true) ||
                    !is_array($record) || !isset($record['engine'], $record['definition']) ||
                    !in_array($record['engine'], ['mathplot', 'plotly', 'iframe'], true) ||
                    !is_array($record['definition']) ||
                    ($record['definition'] && array_is_list($record['definition']))
            ) {
                $invalid('plots.' . $id);
            }
        }
        return $ctx;
    }
    /**
     * Reasonably unique UUID for deduplication of contexts.
     * @return string
     */
    public static function uuidv4() {
        $data = random_bytes(16);
        $data[6] = chr(ord($data[6]) & 0x0f | 0x40); // Set version to 0100.
        $data[8] = chr(ord($data[8]) & 0x3f | 0x80); // Set bits 6-7 to 10.
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
    }
    /**
     * Flatten variables into plain key-value pairs.
     * Recursively flattens arrays and objects.
     * @param string $basename
     * @param mixed $vars
     */
    public static function plain_vars($basename, $vars): array {
        $plain = [];
        foreach ($vars as $key => $value) {
            if ($key === 'plotdefs') {
                // Skip plot definitions.
                continue;
            }
            // Complex is a global interpreter class. Keep it atomic when this namespaced class flattens output vars.
            // Casting it to an array exposes PHP's private-property keys (containing NUL bytes) as fake variable names.
            if (!$value instanceof \qtype_numericaljps\jpscript\Complex && (is_array($value) || is_object($value))) {
                $plained = self::plain_vars($basename ? $basename . '.' . $key : $key, (array)$value);
                $plain = array_merge($plain, $plained);
            }
            $plain[$basename ? $basename . '.' . $key : $key] = $value;
        }
        return $plain;
    }
    /**
     * Get plot definitions from context.
     * Resolve persistent definitions using the final output variables.
     * @return array
     */
    public function get_plots(): array {
        if (empty($this->plots)) {
            return self::extract_plots($this->outputvars ?? []);
        }
        $plots = [];
        foreach ($this->plots as $id => $record) {
            if (!is_string($id) || $id === '' || !is_array($record)) {
                continue;
            }
            $definition = $record['definition'] ?? [];
            if (!is_array($definition)) {
                continue;
            }
            $definition['name'] = $id;
            $definition['engine'] = $record['engine'] ?? 'mathplot';
            $missing = plotbindings::missingrefs($definition, $this->outputvars ?? []);
            if ($missing) {
                $plots[$id] = ['__error' => 'Variables no disponibles: ' . implode(', ', $missing)];
                continue;
            }
            $plots[$id] = plotbindings::materialize($definition, $this->outputvars ?? []);
        }
        return $plots;
    }
    /**
     * Extract plots from outputvars ensuring neme=>plot structure.
     * @param mixed $vars
     * @return array
     */
    public static function extract_plots($vars): array {
        $plots = [];
        if (isset($vars['plotdefs']) && is_array($vars['plotdefs'])) {
            foreach ($vars['plotdefs'] as $name => $plotdef) {
                $plotdef = plotbindings::materialize($plotdef, $vars);
                if (!isset($name) && !isset($plotdef['name'])) {
                    continue;
                }
                $plotname = !is_numeric($name) ? $name : ($plotdef['name'] ?? $name);
                $plots[$plotname] = $plotdef;
            }
        }
        return $plots;
    }
    /**
     * Get output variables.
     * @return array
     */
    public function get_outputvars(): array {
        return $this->outputvars;
    }

    /**
     * Handles get plot render data.
     *
     * Return all data required by renderers for the current plots.
     */
    public function get_plot_render_data(): array {
        require_once(__DIR__ . '/jpscript_mathjs_compiler.php');
        $compiler = new jpscript_mathjs_compiler($this->script ?? '');
        $plots = $this->get_plots();
        $definitions = [];
        $scopes = [];
        foreach ($plots as $name => $definition) {
            // The IDE/renderers consume function definitions as a list. Preserve the
            // plot-keyed outer map, but avoid serializing each function list as an
            // object keyed by function name.
            $definitions[$name] = array_values($compiler->compile_for_plot($definition));
            $scopes[$name] = self::plot_scope($this->outputvars ?? [], $definition, $this->script ?? '');
        }
        return ['plots' => $plots, 'functiondefinitions' => $definitions, 'functionvars' => $scopes];
    }

    /**
     * Handles get plot scope.
     *
     * Return a plot-keyed map of the real scalar variables used by each definition.
     */
    public function get_plot_scope(): array {
        return $this->get_plot_render_data()['functionvars'];
    }

    /**
     * Handles definitions.
     *
     * Return translated JPScript function definitions required by each Mathplot.
     */
    public function get_plot_function_definitions(): array {
        return $this->get_plot_render_data()['functiondefinitions'];
    }

    /**
     * Filter output variables to top-level finite real scalars referenced by this plot's functions.
     * @param array $vars JPScript output variables.
     * @param array $definition Plot definition.
     * @return array<string, mixed> Minimal nested scope containing referenced real scalars.
     */
    public static function plot_scope(array $vars, array $definition, string $script = ''): array {
        $used = [];
        foreach ($definition['piecewiseFunctions'] ?? [] as $function) {
            if (!is_array($function) || !is_string($function['expr'] ?? null)) {
                continue;
            }
            foreach (self::expression_variables($function['expr']) as $name) {
                $used[$name] = true;
            }
        }
        if ($script !== '') {
            require_once(__DIR__ . '/jpscript_mathjs_compiler.php');
            foreach ((new jpscript_mathjs_compiler($script))->variables_for_plot($definition) as $name) {
                $used[$name] = true;
            }
        }
        self::collect_plot_numeric_expression_variables($definition, '', $used);
        $scope = [];
        foreach (array_keys($used) as $path) {
            $parts = explode('.', (string)$path);
            if (!$parts || count($parts) > 9) {
                continue;
            }
            foreach ($parts as $part) {
                if (
                    !preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/D', $part) ||
                        in_array($part, ['__proto__', 'prototype', 'constructor'], true)
                ) {
                    continue 2;
                }
            }
            $value = $vars;
            foreach ($parts as $part) {
                if (is_array($value) && array_key_exists($part, $value)) {
                    $value = $value[$part];
                } else if (is_object($value) && property_exists($value, $part)) {
                    $value = $value->{$part};
                } else {
                    continue 2;
                }
            }
            if ($value instanceof \qtype_numericaljps\jpscript\Complex) {
                try {
                    $value = \qtype_numericaljps\jpscript\JPScripter::tonumber($value);
                } catch (\Throwable $exception) {
                    continue;
                }
            }
            if ((is_int($value) || is_float($value)) && is_finite((float)$value)) {
                $target =& $scope;
                foreach (array_slice($parts, 0, -1) as $part) {
                    if (!isset($target[$part]) || !is_array($target[$part])) {
                        $target[$part] = [];
                    }
                    $target =& $target[$part];
                }
                $target[$parts[count($parts) - 1]] = $value;
                unset($target);
            }
        }
        return $scope;
    }

    /**
     * Handles collect plot numeric expression variables.
     *
     * Collect top-level scalar names used by Math.js expressions in numeric plot fields.
     */
    private static function collect_plot_numeric_expression_variables($value, string $key, array &$used): void {
        $numerickeys = ['x', 'y', 'x_data', 'y_data', 'width', 'height', 'step', 'samples', 'size',
            'gridTickSize', 'xDomain', 'yDomain', 'domain', 'zoomScaleExtent', 'forceAspectRatio',
            'top', 'right', 'bottom', 'left', 'highlightAxesWidth', 'highlightAxesOpacity', 'opacity'];
        if (is_array($value)) {
            if (array_is_list($value)) {
                foreach ($value as $child) {
                    self::collect_plot_numeric_expression_variables($child, $key, $used);
                }
            } else {
                foreach ($value as $childkey => $child) {
                    self::collect_plot_numeric_expression_variables($child, (string)$childkey, $used);
                }
            }
            return;
        }
        if (
            is_string($value) && $value !== 'auto' &&
                !preg_match('/^\d{4}-\d\d-\d\d(?:T|$)/D', $value) &&
                in_array($key, $numerickeys, true)
        ) {
            foreach (self::expression_variables($value) as $name) {
                $used[$name] = true;
            }
        }
    }

    /**
     * Handles names.
     *
     * Find variable symbols in a Math.js expression without including string literals or function names.
     */
    private static function expression_variables(string $expression): array {
        $reserved = ['x', 'pi', 'e', 'i', 'tau', 'phi', 'sqrt2', 'inf', 'Infinity', 'NaN',
            'true', 'false', 'null'];
        $names = [];
        $quote = '';
        $escaped = false;
        $length = strlen($expression);
        for ($index = 0; $index < $length;) {
            $char = $expression[$index];
            if ($quote !== '') {
                if ($escaped) {
                    $escaped = false;
                } else if ($char === '\\') {
                    $escaped = true;
                } else if ($char === $quote) {
                    $quote = '';
                }
                $index++;
                continue;
            }
            if ($char === '"' || $char === "'") {
                $quote = $char;
                $index++;
                continue;
            }
            if (!preg_match('/[A-Za-z_]/', $char)) {
                $index++;
                continue;
            }
            $start = $index++;
            while ($index < $length && preg_match('/[A-Za-z0-9_]/', $expression[$index])) {
                $index++;
            }
            while (
                $index + 1 < $length && $expression[$index] === '.' &&
                    preg_match('/[A-Za-z_]/', $expression[$index + 1])
            ) {
                $index += 2;
                while ($index < $length && preg_match('/[A-Za-z0-9_]/', $expression[$index])) {
                    $index++;
                }
            }
            $name = substr($expression, $start, $index - $start);
            $next = $index;
            while ($next < $length && ctype_space($expression[$next])) {
                $next++;
            }
            if (($next < $length && $expression[$next] === '(') || in_array($name, $reserved, true)) {
                continue;
            }
            $names[$name] = true;
        }
        return array_keys($names);
    }
}
