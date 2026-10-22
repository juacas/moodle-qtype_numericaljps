<?php
/** Vector and matrix functions. */
final class JPScriptVectorPackage extends JPScriptAbstractFunctionPackage {
    public function id(): string {
        return 'vec';
    }

    public function definitions(): array {
        return [
            'vec.sum' => ['method' => 'BuiltinFunctions::vec_sum'],
            'vec.mean' => ['method' => 'BuiltinFunctions::vec_mean'],
            'vec.median' => ['method' => 'BuiltinFunctions::vec_median'],
            'vec.variance' => ['method' => 'BuiltinFunctions::vec_variance'],
            'vec.stddev' => ['method' => 'BuiltinFunctions::vec_stddev'],
            'vec.min' => ['method' => 'BuiltinFunctions::vec_min'],
            'vec.max' => ['method' => 'BuiltinFunctions::vec_max'],
            'vec.size' => ['method' => 'BuiltinFunctions::vec_size'],
            'vec.dot' => ['method' => 'BuiltinFunctions::vec_dot'],
            'vec.flip' => ['method' => 'BuiltinFunctions::vec_flip'],
            'vec.transpose' => ['method' => 'BuiltinFunctions::vec_flip'],
            'vec.select' => ['method' => 'BuiltinFunctions::vec_select'],
        ];
    }
}
