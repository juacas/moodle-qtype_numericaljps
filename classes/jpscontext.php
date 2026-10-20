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
        $this->version = $data['context_version'] ?? 0;
        $this->lastrun = $data['last_run'] ?? 0;
        $this->script = $data['script'] ?? '';
        $this->inputvars = $data['input_vars'] ?? [];
        $this->files = $data['files'] ?? [];
        $this->plots = $data['plots'] ?? [];
        $this->outputvars = $data['output_vars'] ?? [];
        $this->outputconsole = $data['output_console'] ?? [];
        $this->outputplots = $data['output_plots'] ?? [];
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
        $this->version = $data['context_version'] ?? 0;
        $this->lastrun = $data['last_run'] ?? 0;
        $this->script = $data['script'] ?? '';
        $this->inputvars = $data['input_vars'] ?? [];
        $this->files = $data['files'] ?? [];
        $this->plots = $data['plots'] ?? [];
        $this->outputvars = $data['output_vars'] ?? [];
        $this->outputconsole = $data['output_console'] ?? [];
        $this->outputplots = $data['output_plots'] ?? [];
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
            if (!$value instanceof Complex && (is_array($value) || is_object($value))) {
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
}
