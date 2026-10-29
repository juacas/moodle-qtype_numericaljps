<?php
/** Namespaced wrappers for PHP real-number mathematics. */
final class JPScriptPhpMathPackage extends JPScriptAbstractFunctionPackage {
    public function id(): string {
        return 'math';
    }

    public function definitions(): array {
        return [
            'math.intdiv' => ['function' => 'intdiv', 'extension' => 'standard'],
            'math.sin' => ['function' => 'sin', 'extension' => 'standard'],
            'math.cos' => ['function' => 'cos', 'extension' => 'standard'],
            'math.tan' => ['function' => 'tan', 'extension' => 'standard'],
            'math.asin' => ['function' => 'asin', 'extension' => 'standard'],
            'math.acos' => ['function' => 'acos', 'extension' => 'standard'],
            'math.atan' => ['function' => 'atan', 'extension' => 'standard'],
            'math.sqrt' => ['function' => 'sqrt', 'extension' => 'standard'],
            'math.pow' => ['method' => 'JPScriptPhpMathPackage::realPow'],
            'math.log' => ['function' => 'log', 'extension' => 'standard'],
            'math.exp' => ['function' => 'exp', 'extension' => 'standard'],
            'math.abs' => ['function' => 'abs', 'extension' => 'standard'],
            'math.toBaseString' => ['method' => 'JPScriptPhpMathPackage::toBaseString'],
            'math.parseBaseInt' => ['method' => 'JPScriptPhpMathPackage::parseBaseInt'],
            'math.random' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Produces nondeterministic answers.', 'function' => 'rand', 'extension' => 'random'],
            'math.seedRandom' => ['allowedinanswerexpression' => false, 'answerexpressionreason' => 'Produces nondeterministic answers.', 'function' => 'srand', 'extension' => 'random'],
        ];
    }

    /** Compute a real power with the same zero and integer-power rules as JPScript. */
    public static function realPow(float $base, float $exponent): float {
        return Complex::pow(Complex::create($base, 0), Complex::create($exponent, 0))->toNumber();
    }

    /**
     * Format an integer in a base between 2 and 36, optionally padding its digits with zeroes.
     *
     * @throws InvalidArgumentException When the base or requested width is invalid.
     */
    public static function toBaseString(int $value, int $base, int $width = 0): string {
        self::validateBase($base);
        if ($width < 0) {
            throw new InvalidArgumentException('El ancho de relleno debe ser un entero no negativo.');
        }

        $alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
        $negative = $value < 0;
        // Keep the working number negative so PHP_INT_MIN can be converted without abs() overflow.
        $number = $value > 0 ? -$value : $value;
        $digits = '';
        do {
            $remainder = -($number % $base);
            $digits = $alphabet[$remainder] . $digits;
            $number = intdiv($number, $base);
        } while ($number !== 0);

        $digits = str_pad($digits, $width, '0', STR_PAD_LEFT);
        return ($negative ? '-' : '') . $digits;
    }

    /**
     * Parse a signed base-2..36 integer string, rejecting invalid digits and overflow.
     *
     * @throws InvalidArgumentException When the input is malformed, out of range, or overflows PHP int.
     */
    public static function parseBaseInt(string $value, int $base): int {
        self::validateBase($base);
        $value = trim($value);
        if (!preg_match('/^([+-]?)([0-9a-z]+)$/iD', $value, $matches)) {
            throw new InvalidArgumentException('La representación debe contener un entero válido en la base indicada.');
        }

        $negative = $matches[1] === '-';
        $digits = strtolower($matches[2]);
        $alphabet = '0123456789abcdefghijklmnopqrstuvwxyz';
        $limit = $negative ? PHP_INT_MIN : -PHP_INT_MAX;
        $multmin = intdiv($limit, $base);
        $result = 0;

        for ($index = 0, $length = strlen($digits); $index < $length; $index++) {
            $digit = strpos($alphabet, $digits[$index]);
            if ($digit === false || $digit >= $base) {
                throw new InvalidArgumentException('La representación contiene un dígito no válido para la base indicada.');
            }
            if ($result < $multmin) {
                throw new InvalidArgumentException('El entero está fuera del rango admitido.');
            }
            $result *= $base;
            if ($result < $limit + $digit) {
                throw new InvalidArgumentException('El entero está fuera del rango admitido.');
            }
            $result -= $digit;
        }

        return $negative ? $result : -$result;
    }

    /** Validate the base supported by these conversion functions. */
    private static function validateBase(int $base): void {
        if ($base < 2 || $base > 36) {
            throw new InvalidArgumentException('La base debe estar entre 2 y 36.');
        }
    }
}
