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
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

/**
 * Numerical JPScript component implementation.
 *
 * @package    qtype_numericaljps
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

require_once(__DIR__ . '/../JPScript/Parser.php');

/**
 * Describes the jpscript mathjs compiler.
 *
 * Convert the pure, expression-oriented subset of JPScript functions to Math.js definitions.
 */
class jpscript_mathjs_compiler {
    /** @var array<string, array> */
    private array $functions = [];

    /**
     * Handles asts.
     *
     * Parse script and collect the declared function ASTs.
     */
    public function __construct(string $script) {
        try {
            $parser = new \qtype_numericaljps\jpscript\Parser(new \qtype_numericaljps\jpscript\Lexer($script));
            foreach ($parser->parseprogram() as $statement) {
                if (($statement['type'] ?? '') === 'funcDef') {
                    $this->functions[$statement['name']] = $statement;
                }
            }
        } catch (\Throwable $exception) {
            // An invalid script is reported by the JPScript runner. Keep the compiler usable
            // for callers that still need to show a Mathplot panel before the next run.
            $this->functions = [];
        }
    }

    /**
     * Handles calls.
     *
     * Return the definitions reachable from the function calls in a plot expression.
     */
    public function compile_for_plot(array $definition): array {
        $roots = [];
        foreach ($definition['piecewiseFunctions'] ?? [] as $plotfunction) {
            if (is_array($plotfunction) && is_string($plotfunction['expr'] ?? null)) {
                $this->find_calls_in_text($plotfunction['expr'], $roots);
            }
        }
        $result = [];
        $visited = [];
        foreach (array_keys($roots) as $name) {
            $this->compile_reachable($name, $visited, $result);
        }
        return $result;
    }

    /**
     * Handles for.
     *
     * Return every declared function for the IDE's available-function panel.
     */
    public function compile_all(): array {
        $result = [];
        $visited = [];
        foreach (array_keys($this->functions) as $name) {
            $this->compile_reachable($name, $visited, $result);
        }
        // The IDE consumes this as a list of Math.js definitions. Keep the names in
        // each definition instead of serializing this keyed map as a JSON object.
        return array_values($result);
    }

    /**
     * Handles variables for plot.
     *
     * Return free variable names referenced by the functions reachable from this plot.
     */
    public function variables_for_plot(array $definition): array {
        $compiled = $this->compile_for_plot($definition);
        $usedfunctions = array_fill_keys(array_keys($compiled), true);
        $variables = [];
        foreach ($usedfunctions as $name => $unused) {
            if (!isset($this->functions[$name])) {
                continue;
            }
            $params = array_fill_keys($this->functions[$name]['params'], true);
            $this->collect_variables($this->functions[$name]['body'], $params, $variables);
        }
        return array_keys($variables);
    }

    /**
     * Collects variables.
     *
     * @param array<string, bool> $excluded @param array<string, bool> $variables
     */
    private function collect_variables($node, array $excluded, array &$variables): void {
        if (!is_array($node)) {
            return;
        }
        if (
            ($node['type'] ?? '') === 'var' && !isset($excluded[$node['name']]) &&
                !isset($this->functions[$node['name']]) &&
                !in_array($node['name'], ['Pi_', 'E_', 'pi', 'e', 'i', 'tau', 'phi', 'sqrt2'], true)
        ) {
            $variables[$node['name']] = true;
        }
        foreach ($node as $key => $value) {
            if ($key !== 'type' && is_array($value)) {
                $this->collect_variables($value, $excluded, $variables);
            }
        }
    }

    /**
     * Compiles reachable.
     *
     * @param array<string, bool> $visited @param array<string, string> $result
     */
    private function compile_reachable(string $name, array &$visited, array &$result): void {
        if (isset($visited[$name]) || !isset($this->functions[$name])) {
            return;
        }
        $visited[$name] = true;
        $function = $this->functions[$name];
        $dependencies = [];
        $this->find_calls_in_node($function['body'], $dependencies);
        foreach (array_keys($dependencies) as $dependency) {
            $this->compile_reachable($dependency, $visited, $result);
        }
        try {
            $args = implode(', ', $function['params']);
            $expr = $this->compile_body($function['body']);
            $result[$name] = $name . '(' . $args . ') = ' . $expr;
        } catch (\Throwable $exception) {
            $result[$name] = '// Error de compilación en ' . $name . ': ' . $exception->getMessage();
        }
    }

    /**
     * Compiles body.
     */
    private function compile_body(array $body): string {
        if (($body['type'] ?? '') !== 'block') {
            throw new \RuntimeException('el cuerpo no es un bloque');
        }
        $statements = $body['body'] ?? [];
        if (count($statements) !== 1) {
            // JPScript's common if/else-return form is represented as one if statement.
            if (
                count($statements) === 2 && ($statements[0]['type'] ?? '') === 'if' &&
                    ($statements[1]['type'] ?? '') === 'return'
            ) {
                return $this->compile_if($statements[0], $this->compile_expr($statements[1]['expr']));
            }
            throw new \RuntimeException('solo se admiten ramas que retornan una expresión');
        }
        $statement = $statements[0];
        if (($statement['type'] ?? '') === 'return') {
            return $this->compile_expr($statement['expr']);
        }
        if (($statement['type'] ?? '') === 'if') {
            return $this->compile_if($statement, '0');
        }
        throw new \RuntimeException('solo se admiten return e if/else con return');
    }

    /**
     * Compiles if.
     */
    private function compile_if(array $statement, string $fallback): string {
        $then = $this->compile_return_branch($statement['then'] ?? null);
        $elsenode = $statement['else'] ?? null;
        $else = $elsenode === null ? $fallback :
            (($elsenode['type'] ?? '') === 'if' ? $this->compile_if($elsenode, $fallback) :
                $this->compile_return_branch($elsenode));
        return '(' . $this->compile_expr($statement['cond']) . ' ? ' . $then . ' : ' . $else . ')';
    }

    /**
     * Compiles return branch.
     */
    private function compile_return_branch($branch): string {
        if (!is_array($branch)) {
            throw new \RuntimeException('rama condicional sin return');
        }
        if (($branch['type'] ?? '') === 'return') {
            return $this->compile_expr($branch['expr']);
        }
        if (($branch['type'] ?? '') === 'block') {
            $statements = $branch['body'] ?? [];
            if (count($statements) === 1 && ($statements[0]['type'] ?? '') === 'return') {
                return $this->compile_expr($statements[0]['expr']);
            }
            if (count($statements) === 1 && ($statements[0]['type'] ?? '') === 'if') {
                return $this->compile_if($statements[0], '0');
            }
        }
        throw new \RuntimeException('las ramas deben terminar en return');
    }

    /**
     * Compiles expr.
     */
    private function compile_expr(array $node): string {
        switch ($node['type'] ?? '') {
            case 'literal':
                if (is_bool($node['value'])) {
                    return $node['value'] ? 'true' : 'false';
                }
                if ($node['value'] instanceof \qtype_numericaljps\jpscript\Complex && abs($node['value']->getim()) < 1.0e-12) {
                    return (string)$node['value']->getreal();
                }
                if (is_numeric($node['value'])) {
                    return (string)$node['value'];
                }
                throw new \RuntimeException('literal no numérico');
            case 'var':
                return ['Pi_' => 'pi', 'E_' => 'e'][$node['name']] ?? $node['name'];
            case 'binary':
                $operator = $node['op'];
                if (!in_array($operator, ['+', '-', '*', '/', '^', '<', '<=', '>', '>=', '==', '!=', '&&', '||'], true)) {
                    throw new \RuntimeException('operador no soportado: ' . $operator);
                }
                return '(' . $this->compile_expr($node['left']) . ' ' . $operator . ' ' .
                    $this->compile_expr($node['right']) . ')';
            case 'unary':
                if (!in_array($node['op'], ['-', '!'], true)) {
                    throw new \RuntimeException('operador unario no soportado');
                }
                return '(' . $node['op'] . $this->compile_expr($node['expr']) . ')';
            case 'call':
                $name = ['absolute' => 'abs', 'ln' => 'log'][$node['name']] ?? $node['name'];
                return $name . '(' . implode(', ', array_map(fn($arg) => $this->compile_expr($arg), $node['args'])) . ')';
            default:
                throw new \RuntimeException('expresión no soportada: ' . ($node['type'] ?? 'desconocida'));
        }
    }

    /**
     * Handles find calls in text.
     */
    private function find_calls_in_text(string $text, array &$calls): void {
        if (preg_match_all('/\b([A-Za-z_][A-Za-z0-9_]*)\s*\(/', $text, $matches)) {
            foreach ($matches[1] as $name) {
                if (isset($this->functions[$name])) {
                    $calls[$name] = true;
                }
            }
        }
    }

    /**
     * Handles find calls in node.
     */
    private function find_calls_in_node($node, array &$calls): void {
        if (!is_array($node)) {
            return;
        }
        if (($node['type'] ?? '') === 'call' && isset($this->functions[$node['name']])) {
            $calls[$node['name']] = true;
        }
        foreach ($node as $key => $value) {
            if ($key !== 'type' && is_array($value)) {
                $this->find_calls_in_node($value, $calls);
            }
        }
    }
}
