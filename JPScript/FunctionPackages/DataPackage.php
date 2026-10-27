<?php
/** Attached CSV/JSON readers and date-series conversion. */
final class JPScriptDataPackage extends JPScriptAbstractFunctionPackage {
    public function id(): string {
        return 'data';
    }

    public function definitions(): array {
        return [
            'data.load' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Accesses attached context data.', 'special' => true],
            'data.column' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Accesses attached context data.', 'special' => true],
            'data.attribute' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Accesses attached context data.', 'special' => true],
            'data.loadNumber' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Accesses attached context data.', 'special' => true],
            'data.loadTimes' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Accesses attached context data.', 'special' => true],
            'data.loadAttribute' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Accesses attached context data.', 'special' => true],
            'data.parseTimes' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Accesses attached context data.', 'special' => true],
        ];
    }

    public function invokeSpecial(string $name, array $args, JPScriptFunctionContext $context) {
        switch ($name) {
            case 'data.load':
                if (!isset($args[0]) || !is_string($args[0])) {
                    throw new InvalidArgumentException('data.load espera el nombre de un adjunto.');
                }
                if (isset($args[1]) && !is_bool($args[1])) {
                    throw new InvalidArgumentException('La opción de cabecera de data.load debe ser booleana.');
                }
                return JPScriptDataFiles::load($context->getFunctionDataFiles(), $args[0], $args[1] ?? false);
            case 'data.column':
                return JPScriptDataFiles::column($args[0] ?? null,
                    self::requireColumnIndex($args[1] ?? null, 'data.column'));
            case 'data.attribute':
                if (!isset($args[1]) || !is_string($args[1])) {
                    throw new InvalidArgumentException('data.attribute espera el nombre del atributo.');
                }
                return JPScriptDataFiles::attribute($args[0] ?? null, $args[1]);
            case 'data.loadNumber':
                if (!isset($args[0]) || !is_string($args[0])) {
                    throw new InvalidArgumentException('data.loadNumber espera el nombre de un adjunto CSV.');
                }
                if (isset($args[2]) && !is_bool($args[2])) {
                    throw new InvalidArgumentException('La opción de cabecera de data.loadNumber debe ser booleana.');
                }
                return JPScriptDataFiles::loadNumber($context->getFunctionDataFiles(), $args[0],
                    self::requireCsvColumnOrdinal($args[1] ?? null, 'data.loadNumber'), $args[2] ?? false);
            case 'data.loadTimes':
                if (!isset($args[0], $args[2]) || !is_string($args[0]) || !is_string($args[2])) {
                    throw new InvalidArgumentException('data.loadTimes espera el nombre de un CSV, un ordinal de columna y un formato de fecha.');
                }
                if (isset($args[3]) && !is_bool($args[3])) {
                    throw new InvalidArgumentException('La opción de cabecera de data.loadTimes debe ser booleana.');
                }
                return JPScriptDataFiles::loadTimes($context->getFunctionDataFiles(), $args[0],
                    self::requireCsvColumnOrdinal($args[1] ?? null, 'data.loadTimes'), $args[2], $args[3] ?? false);
            case 'data.loadAttribute':
                if (!isset($args[0], $args[1]) || !is_string($args[0]) || !is_string($args[1])) {
                    throw new InvalidArgumentException('data.loadAttribute espera un adjunto JSON y un atributo.');
                }
                return JPScriptDataFiles::loadAttribute($context->getFunctionDataFiles(), $args[0], $args[1]);
            case 'data.parseTimes':
                if (!isset($args[0], $args[1]) || !is_array($args[0]) || !is_string($args[1])) {
                    throw new InvalidArgumentException('data.parseTimes espera un array de textos y un formato PHP.');
                }
                if (isset($args[2]) && !is_string($args[2])) {
                    throw new InvalidArgumentException('La zona horaria de data.parseTimes debe ser texto.');
                }
                return JPScriptDataFiles::parseTimes($args[0], $args[1], $args[2] ?? null);
        }
        return parent::invokeSpecial($name, $args, $context);
    }

    /** Validate a zero-based index for the legacy data.column function. */
    private static function requireColumnIndex($value, string $function): int {
        if (!($value instanceof Complex) && !is_int($value) && !is_float($value)) {
            throw new InvalidArgumentException("$function espera un índice de columna.");
        }
        $number = JPScripter::toNumber($value);
        if (!is_numeric($number) || !is_finite((float)$number) || $number < 0 ||
                $number > PHP_INT_MAX || (float)$number !== (float)(int)$number) {
            throw new InvalidArgumentException("$function espera un índice de columna no negativo.");
        }
        return (int)$number;
    }

    /** Validate a one-based CSV column ordinal. */
    private static function requireCsvColumnOrdinal($value, string $function): int {
        if (!($value instanceof Complex) && !is_int($value) && !is_float($value)) {
            throw new InvalidArgumentException("$function espera un ordinal de columna CSV.");
        }
        $number = JPScripter::toNumber($value);
        if (!is_numeric($number) || !is_finite((float)$number) || $number < 1 ||
                $number > PHP_INT_MAX || (float)$number !== (float)(int)$number) {
            throw new InvalidArgumentException("$function espera un ordinal de columna CSV entero desde 1.");
        }
        return (int)$number;
    }
}
