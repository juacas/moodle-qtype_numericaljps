<?php
/** Bitwise operations on integers representable without ambiguity by JPScript numbers. */
final class JPScriptBitPackage extends JPScriptAbstractFunctionPackage {
    private const MAX_SAFE_INTEGER = 9007199254740991;

    public function id(): string {
        return 'bit';
    }

    public function definitions(): array {
        return [
            'bit.and' => ['method' => 'JPScriptBitPackage::bitAnd'],
            'bit.or' => ['method' => 'JPScriptBitPackage::bitOr'],
            'bit.xor' => ['method' => 'JPScriptBitPackage::bitXor'],
            'bit.not' => ['method' => 'JPScriptBitPackage::bitNot'],
        ];
    }

    /** Validate both inputs and results before the interpreter converts them to floats. */
    private static function safeInteger(int $value): int {
        if ($value < -self::MAX_SAFE_INTEGER || $value > self::MAX_SAFE_INTEGER) {
            throw new InvalidArgumentException('Bitwise operands and results must be safe integers.');
        }
        return $value;
    }

    public static function bitAnd(int $a, int $b): int {
        return self::safeInteger(self::safeInteger($a) & self::safeInteger($b));
    }

    public static function bitOr(int $a, int $b): int {
        return self::safeInteger(self::safeInteger($a) | self::safeInteger($b));
    }

    public static function bitXor(int $a, int $b): int {
        return self::safeInteger(self::safeInteger($a) ^ self::safeInteger($b));
    }

    public static function bitNot(int $value): int {
        return self::safeInteger(~self::safeInteger($value));
    }
}
