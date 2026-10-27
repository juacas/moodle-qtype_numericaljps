<?php
/** Namespaced wrappers for PHP string functions. */
final class JPScriptStringPackage extends JPScriptAbstractFunctionPackage {
    public function id(): string {
        return 'str';
    }

    public function definitions(): array {
        return [
            'str.len' => ['function' => 'strlen', 'extension' => 'core'],
            'str.strpos' => ['function' => 'strpos', 'extension' => 'standard'],
            'str.stripos' => ['function' => 'stripos', 'extension' => 'standard'],
            'str.strrpos' => ['function' => 'strrpos', 'extension' => 'standard'],
            'str.substr' => ['function' => 'substr', 'extension' => 'standard'],
            'str.lower' => ['function' => 'strtolower', 'extension' => 'standard'],
            'str.upper' => ['function' => 'strtoupper', 'extension' => 'standard'],
            'str.trim' => ['function' => 'trim', 'extension' => 'standard'],
            'str.ltrim' => ['function' => 'ltrim', 'extension' => 'standard'],
            'str.rtrim' => ['function' => 'rtrim', 'extension' => 'standard'],
            'str.explode' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Returns a collection; answer expressions are scalar.', 'function' => 'explode', 'extension' => 'standard'],
            'str.implode' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires a collection; answer expressions are scalar.', 'function' => 'implode', 'extension' => 'standard'],
            'str.join' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires a collection; answer expressions are scalar.', 'function' => 'implode', 'extension' => 'standard'],
            'str.replace' => ['function' => 'str_replace', 'extension' => 'standard'],
            'str.repeat' => ['function' => 'str_repeat', 'extension' => 'standard'],
            'str.split' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Returns a collection; answer expressions are scalar.', 'function' => 'str_split', 'extension' => 'standard'],
            'str.strcmp' => ['function' => 'strcmp', 'extension' => 'core'],
            'str.strncmp' => ['function' => 'strncmp', 'extension' => 'core'],
            'str.strcasecmp' => ['function' => 'strcasecmp', 'extension' => 'core'],
            'str.substr_count' => ['function' => 'substr_count', 'extension' => 'standard'],
            'str.chunk_split' => ['function' => 'chunk_split', 'extension' => 'standard'],
            'str.printf' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Native formatted output cannot be bounded safely before allocation.', 'function' => 'sprintf', 'extension' => 'standard'],
            'str.intval' => ['function' => 'intval', 'extension' => 'standard'],
            'str.floatval' => ['function' => 'floatval', 'extension' => 'standard'],
            'str.val' => ['function' => 'strval', 'extension' => 'standard'],
            'str.is_numeric' => ['function' => 'is_numeric', 'extension' => 'standard'],
            'str.number_format' => ['function' => 'number_format', 'extension' => 'standard'],
        ];
    }
}
