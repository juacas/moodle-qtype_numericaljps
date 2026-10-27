<?php

require_once __DIR__ . '/JPScripter.php';

/** Evaluates the deliberately small, context-free JPScript answer-expression language. */
final class JPScriptAnswerExpression {
    public const MAX_INPUT_LENGTH = 250;
    public const MAX_STEPS = 100;
    public const MAX_GENERATED_SIZE = 250;

    /** Evaluate text without the leading '=' and return a scalar runtime value. */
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
            $program = $parser->parseProgram();
        } catch (Throwable $error) {
            throw new InvalidArgumentException('Sintaxis de expresión no válida: ' . $error->getMessage(), 0, $error);
        }
        if (count($program) !== 1 || ($program[0]['type'] ?? null) !== 'exprStmt') {
            throw new InvalidArgumentException('La respuesta debe contener una sola expresión.');
        }

        $registry = JPScriptDefaultFunctionPackages::registry();
        $nodes = 0;
        self::validateNode($program[0]['expr'], $registry, $nodes);
        // execStmt consumes one step in addition to the expression nodes.
        if ($nodes + 1 > self::MAX_STEPS) {
            throw new InvalidArgumentException('La expresión supera el límite de 100 pasos.');
        }

        $output = [];
        $environment = new Environment([]);
        $control = JPScriptExecutionControl::fromLimits(
            self::MAX_STEPS,
            null,
            1.0,
            self::MAX_GENERATED_SIZE
        );
        $runtime = new JPScripter($environment, $output, $control, [], $registry);
        $runtime->execProgram($program);
        $result = $runtime->getLastEvalResult();
        if (is_array($result) || is_object($result) && !$result instanceof Complex || $result === null) {
            throw new InvalidArgumentException('La expresión debe producir un valor escalar.');
        }
        $control->assertValueWithinLimits($result);
        return $result;
    }

    /** Evaluate a complete response beginning with '='. */
    public static function evaluateResponse(string $response) {
        if (self::length($response) > self::MAX_INPUT_LENGTH) {
            throw new InvalidArgumentException('La respuesta no puede superar 250 caracteres.');
        }
        if (!str_starts_with(ltrim($response), '=')) {
            throw new InvalidArgumentException('La respuesta no es una expresión.');
        }
        $trimmed = ltrim($response);
        return self::evaluate(substr($trimmed, 1));
    }

    public static function toText($value): string {
        if (is_bool($value)) {
            return $value ? 'true' : 'false';
        }
        return JPScripter::toString($value);
    }

    private static function validateNode(array $node, JPScriptFunctionRegistry $registry, int &$nodes): void {
        $nodes++;
        $type = $node['type'] ?? '';
        switch ($type) {
            case 'literal':
                if (is_array($node['value'] ?? null) ||
                        is_object($node['value'] ?? null) && !$node['value'] instanceof Complex) {
                    throw new InvalidArgumentException('No se permiten arrays ni objetos en respuestas.');
                }
                return;
            case 'unary':
                self::validateNode($node['expr'], $registry, $nodes);
                return;
            case 'binary':
                self::validateNode($node['left'], $registry, $nodes);
                self::validateNode($node['right'], $registry, $nodes);
                return;
            case 'call':
                $name = (string)($node['name'] ?? '');
                if (!$registry->isAllowedInAnswerExpression($name)) {
                    $reason = $registry->answerExpressionReason($name);
                    throw new InvalidArgumentException($reason !== ''
                        ? "La función {$name} no se permite en respuestas: {$reason}"
                        : "La función {$name} no está disponible en respuestas.");
                }
                foreach ($node['args'] as $argument) {
                    self::validateNode($argument, $registry, $nodes);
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

    private static function length(string $value): int {
        return function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
    }
}
