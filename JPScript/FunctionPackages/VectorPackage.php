<?php
/** Vector and matrix functions. */
final class JPScriptVectorPackage extends JPScriptAbstractFunctionPackage {
    public function id(): string {
        return 'vec';
    }

    public function definitions(): array {
        return [
            'vec.sum' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.', 'method' => 'BuiltinFunctions::vec_sum'],
            'vec.mean' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.', 'method' => 'BuiltinFunctions::vec_mean'],
            'vec.median' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.', 'method' => 'BuiltinFunctions::vec_median'],
            'vec.variance' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.', 'method' => 'BuiltinFunctions::vec_variance'],
            'vec.stddev' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.', 'method' => 'BuiltinFunctions::vec_stddev'],
            'vec.min' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.', 'method' => 'BuiltinFunctions::vec_min'],
            'vec.max' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.', 'method' => 'BuiltinFunctions::vec_max'],
            'vec.size' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.', 'method' => 'BuiltinFunctions::vec_size'],
            'vec.det' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.', 'method' => 'BuiltinFunctions::vec_det'],
            'vec.dot' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.', 'method' => 'BuiltinFunctions::vec_dot'],
            'vec.cross' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.', 'method' => 'BuiltinFunctions::vec_cross'],
            'vec.flip' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.', 'method' => 'BuiltinFunctions::vec_flip'],
            'vec.transpose' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.', 'method' => 'BuiltinFunctions::vec_flip'],
            'vec.select' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Requires or returns collections; answer expressions are scalar.', 'method' => 'BuiltinFunctions::vec_select'],
        ];
    }
}
