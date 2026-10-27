<?php
/** Namespaced wrappers for PHP date functions. */
final class JPScriptDatePackage extends JPScriptAbstractFunctionPackage {
    public function id(): string {
        return 'date';
    }

    public function definitions(): array {
        return [
            'date.date' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Depends on server date or time.', 'function' => 'date', 'extension' => 'date'],
            'date.time' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Depends on server date or time.', 'function' => 'time', 'extension' => 'date'],
            'date.getdate' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Depends on server date or time.', 'function' => 'getdate', 'extension' => 'date'],
            'date.strtotime' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Depends on server date or time.', 'function' => 'strtotime', 'extension' => 'date'],
            'date.timestamp' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Depends on server date or time.', 'function' => 'time', 'extension' => 'date'],
        ];
    }
}
