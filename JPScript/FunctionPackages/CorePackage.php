<?php
/** Core output, conversion, collection and interpreter control functions. */
final class JPScriptCorePackage extends JPScriptAbstractFunctionPackage {
    public function id(): string {
        return 'core';
    }

    public function definitions(): array {
        return [
            'print' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Produces output as a side effect.', 'special' => true],
            'info' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Exposes interpreter metadata.', 'special' => true],
            'sample' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Dispatches another function dynamically.', 'special' => true],
            'halt' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Changes interpreter control flow.', 'special' => true],
            'bp' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Changes interpreter control flow.', 'special' => true],
            'str' => ['method' => 'BuiltinFunctions::to_string'],
            'toString' => ['method' => 'BuiltinFunctions::to_string'],
            'toNumber' => ['method' => 'BuiltinFunctions::to_number'],
            'array' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Returns a collection; answer expressions are scalar.', 'method' => 'BuiltinFunctions::array'],
            'len' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires a collection; answer expressions are scalar.', 'function' => 'count', 'extension' => 'standard'],
            'range' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Returns a collection; answer expressions are scalar.', 'method' => 'BuiltinFunctions::range'],
            'min' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Accepts collection arguments; answer expressions are scalar.', 'method' => 'BuiltinFunctions::min'],
            'max' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Accepts collection arguments; answer expressions are scalar.', 'method' => 'BuiltinFunctions::max'],
            'round' => ['method' => 'BuiltinFunctions::round'],
            'toPoints' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Returns a collection; answer expressions are scalar.', 'method' => 'BuiltinFunctions::to_points'],
            'fromPoints' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Returns a collection; answer expressions are scalar.', 'method' => 'BuiltinFunctions::from_points'],
        ];
    }

    public function invokeSpecial(string $name, array $args, JPScriptFunctionContext $context) {
        switch ($name) {
            case 'print':
                foreach ($args as $arg) {
                    $context->appendFunctionOutput(JPScripter::toString($arg));
                }
                return null;
            case 'info':
                return $context->getMetadata($args[0] ?? '');
            case 'sample':
                $items = $args[0] ?? [];
                $function = $args[1] ?? null;
                if (!is_array($items)) {
                    throw new RuntimeException('sample() espera un array como primer argumento');
                }
                if (!is_string($function)) {
                    throw new RuntimeException('sample() espera un nombre de función como segundo argumento');
                }
                $result = [];
                foreach ($items as $item) {
                    $result[] = $context->callFunction($function, is_array($item) ? $item : [$item]);
                }
                return $result;
            case 'halt':
                $message = isset($args[0]) ? JPScripter::toString($args[0]) : null;
                throw new HaltExecution($message);
            case 'bp':
                $minimum = isset($args[0]) ? JPScripter::toInteger($args[0], 'bp: paso mínimo') : 0;
                if ($context->getStepCount() > $minimum) {
                    throw new HaltExecution('BP Reached');
                }
                return null;
        }
        return parent::invokeSpecial($name, $args, $context);
    }
}
