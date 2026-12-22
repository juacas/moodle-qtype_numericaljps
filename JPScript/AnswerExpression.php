<?php
// This file is part of Moodle - https://moodle.org/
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

namespace qtype_numericaljps\jpscript;

use InvalidArgumentException;
use Throwable;

// Standalone JPScript entry point; it is also loaded by CLI tools before Moodle bootstrap.
// phpcs:disable moodle.Files.MoodleInternal

require_once(__DIR__ . '/JPScripter.php');

/**
 * Describes the jpscript answer expression.
 *
 * Evaluates the deliberately small, context-free JPScript answer-expression language.
 */
final class JPScriptAnswerExpression {
    /**
     * Defines the max_input_length value.
     */
    public const MAX_INPUT_LENGTH = 250;
    /**
     * Defines the max_steps value.
     */
    public const MAX_STEPS = 100;
    /**
     * Defines the max_generated_size value.
     */
    public const MAX_GENERATED_SIZE = 250;

    /**
     * Handles evaluate.
     *
     * Evaluate text without the leading '=' and return a scalar runtime value.
     */
    public static function evaluate(string $expression) {
        if (self::length($expression) > self::MAX_INPUT_LENGTH - 1) {
            throw new InvalidArgumentException('La expresión no puede superar 250 caracteres.');
        }
        $expression = trim($expression);
        if ($expression === '') {
            throw new InvalidArgumentException('Falta la expresión después de =.');
        }
        if (!str_ends_with($expression, ';')) {
            $expression .= ';';
        }

        try {
            $parser = new Parser(new Lexer($expression));
            $program = $parser->parseprogram();
        } catch (Throwable $error) {
            throw new InvalidArgumentException('Sintaxis de expresión no válida: ' . $error->getMessage(), 0, $error);
        }
        if (count($program) !== 1 || ($program[0]['type'] ?? null) !== 'exprStmt') {
            throw new InvalidArgumentException('La respuesta debe contener una sola expresión.');
        }

        $registry = JPScriptDefaultFunctionPackages::registry();
        $nodes = 0;
        self::validatenode($program[0]['expr'], $registry, $nodes);
        // ExecStmt consumes one step in addition to the expression nodes.
        if ($nodes + 1 > self::MAX_STEPS) {
            throw new InvalidArgumentException('La expresión supera el límite de 100 pasos.');
        }

        $output = [];
        $environment = new Environment([]);
        $control = JPScriptExecutionControl::fromlimits(
            self::MAX_STEPS,
            null,
            1.0,
            self::MAX_GENERATED_SIZE
        );
        $runtime = new JPScripter($environment, $output, $control, [], $registry);
        $runtime->execprogram($program);
        $result = $runtime->getlastevalresult();
        if (is_array($result) || is_object($result) && !$result instanceof Complex || $result === null) {
            throw new InvalidArgumentException('La expresión debe producir un valor escalar.');
        }
        $control->assertvaluewithinlimits($result);
        return $result;
    }

    /**
     * Handles evaluate response.
     *
     * Evaluate a complete response beginning with '='.
     */
    public static function evaluateresponse(string $response) {
        if (self::length($response) > self::MAX_INPUT_LENGTH) {
            throw new InvalidArgumentException('La respuesta no puede superar 250 caracteres.');
        }
        if (!str_starts_with(ltrim($response), '=')) {
            throw new InvalidArgumentException('La respuesta no es una expresión.');
        }
        $trimmed = ltrim($response);
        return self::evaluate(substr($trimmed, 1));
    }

    /**
     * Handles to text.
     */
    public static function totext($value): string {
        if (is_bool($value)) {
            return $value ? 'true' : 'false';
        }
        return JPScripter::tostring($value);
    }

    /**
     * Validates node.
     */
    private static function validatenode(array $node, JPScriptFunctionRegistry $registry, int &$nodes): void {
        $nodes++;
        $type = $node['type'] ?? '';
        switch ($type) {
            case 'literal':
                if (
                    is_array($node['value'] ?? null) ||
                        is_object($node['value'] ?? null) && !$node['value'] instanceof Complex
                ) {
                    throw new InvalidArgumentException('No se permiten arrays ni objetos en respuestas.');
                }
                return;
            case 'unary':
                self::validatenode($node['expr'], $registry, $nodes);
                return;
            case 'binary':
                self::validatenode($node['left'], $registry, $nodes);
                self::validatenode($node['right'], $registry, $nodes);
                return;
            case 'call':
                $name = (string)($node['name'] ?? '');
                if (!$registry->isallowedinanswerexpression($name)) {
                    $reason = $registry->answerexpressionreason($name);
                    throw new InvalidArgumentException($reason !== ''
                        ? "La función {$name} no se permite en respuestas: {$reason}"
                        : "La función {$name} no está disponible en respuestas.");
                }
                foreach ($node['args'] as $argument) {
                    self::validatenode($argument, $registry, $nodes);
                }
                return;
            case 'arrayLiteral':
            case 'objectLiteral':
                throw new InvalidArgumentException('No se permiten arrays ni objetos en respuestas.');
            case 'var':
            case 'prop':
            case 'index':
                throw new InvalidArgumentException('No se permite acceder a variables en respuestas.');
            default:
                throw new InvalidArgumentException("La construcción {$type} no se permite en respuestas.");
        }
    }

    /**
     * Handles length.
     */
    private static function length(string $value): int {
        return function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
    }
}
