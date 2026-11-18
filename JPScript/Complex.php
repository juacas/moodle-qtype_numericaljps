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

// Standalone JPScript entry point; it is also loaded by CLI tools before Moodle bootstrap.
// phpcs:disable moodle.Files.MoodleInternal

require_once(__DIR__ . '/Complex_Exception.php');

/**
 * Complex numbers for JPScripter project.
 *
 * This class represents complex numbers and provides arithmetic, trigonometric,
 * hyperbolic, exponential and logarithmic operations. It is used by JPScripter
 * to evaluate NUMBER literals and math operations with Complex values.
 */

/**
 * Complex: class to represent and manipulate complex numbers (z = a + b*i).
 *
 * Instances are immutable by convention and expose basic arithmetic and analysis
 * utilities. Methods return Complex objects or native floats where appropriate.
 */
class Complex implements JsonSerializable {

    /**
     * The real part of the complex number.
     *
     * Stored as a float. Use getReal() to read and constructors to set.
     *
     * @var float
     */
    private float $real;

    /**
     * The imaginary part of the complex number.
     *
     * Stored as a float. Use getIm() to read and constructors to set.
     *
     * @var float
     */
    private float $imaginary;

    /**
     * Construct a Complex value.
     *
     * Accepts real and imaginary components and coerces them to float.
     * Use create(), createFromPolar() or createFromArray() for clarity.
     */
    public function __construct($real, $im) {
        $this->real = floatval($real);
        $this->imaginary = floatval($im);
    }

    /**
     * Convert to real number if imaginary part is zero.
     *
     * Returns the real component as float when imag is exactly 0.0.
     * Throws if the imaginary part is non-zero to prevent silent loss.
     */
    public function tonumber() {
        if ($this->imaginary == 0.0) {
            return $this->real;
        } else {
            throw new Complex_Exception('Cannot convert complex number with non-zero imaginary part to real number');
        }
    }

    /**
     * JSON serialization for Complex numbers.
     * If it is real, serializes as the float value.
     * If it is Complex serializes as the string representation returned by __toString().
     * Useful for logging or output channels in JPScripter.
     */
    public function jsonSerialize(): mixed {
        if ($this->imaginary == 0.0) {
            return $this->real;
        } else {
            return (string)$this;
        }
    }

    /**
     * String representation "a+bi".
     *
     * Builds a canonical form with sign and optional imaginary part.
     * Used by JPScripter output and JSON serialization.
     */
    public function __toString(): string {
        $r = $this->getreal();
        $i = $this->getim();
        $str = $r;
        if ($i == 0) {
            return $str;
        }
        $str .= ($i < 0) ? '-' : '+';
        $str .= abs($i) . 'i';
        return $str;
    }

    /**
     * Return squared magnitude.
     *
     * Computes r^2 + i^2 to avoid a sqrt when only magnitude squared is needed.
     * Faster than abs() for comparisons.
     */
    public function abs2() {
        return ($this->real * $this->real + $this->imaginary * $this->imaginary);
    }

    /**
     * Return magnitude (norm).
     *
     * Computes sqrt(r^2 + i^2) for the Euclidean magnitude of the complex value.
     * Alias is norm().
     */
    public function abs() {
        return sqrt($this->abs2());
    }

    /**
     * Return norm (alias of abs).
     *
     * Delegates to abs() to compute the magnitude of the complex number.
     * Provided for API symmetry.
     */
    public function norm() {
        return $this->abs();
    }

    /**
     * Return argument (phase) in radians.
     *
     * Uses atan2(im, real) constrained to [-π, π]. Throws if out of range.
     * Useful for polar conversions and exponential forms.
     */
    public function arg() {
        $arg = atan2($this->imaginary, $this->real);
        if (M_PI < $arg || $arg < -1 * M_PI) {
            throw new Complex_Exception('Argument has an impossible value');
        } else {
            return $arg;
        }
    }

    /**
     * Return angle (alias of arg).
     *
     * Calls arg() and returns the phase in radians.
     * Provided for naming convenience.
     */
    public function angle() {
        return $this->arg();
    }

    /**
     * Get real part.
     *
     * Returns the real component of the complex number as float.
     * Does not modify internal state.
     */
    public function getreal() {
        return $this->real;
    }

    /**
     * Get imaginary part.
     *
     * Returns the imaginary component of the complex number as float.
     * Does not modify internal state.
     */
    public function getim() {
        return $this->imaginary;
    }

    /**
     * Check if an object is Complex.
     *
     * Returns true if the argument is a Complex instance or subclass.
     * Used by static operations for validation.
     */
    public static function iscomplex(Complex $c1) {
        if (function_exists('is_a')) {
            return is_a($c1, 'Complex');
        } else {
            return (strtolower(get_class($c1)) == 'Complex'
                || is_subclass_of($c1, 'Complex'));
        }
    }

    /**
     * Create from polar coordinates.
     *
     * Converts r·exp(i·θ) to rectangular a+bi using cos and sin.
     * Inputs are coerced to float.
     */
    public static function createfrompolar($r, $theta): Complex {
        $r = floatval($r);
        $theta = floatval($theta);
        $a = $r * cos($theta);
        $b = $r * sin($theta);
        return new Complex($a, $b);
    }

    /**
     * Create from rectangular coordinates.
     *
     * Builds a Complex from real a and imaginary b components.
     * Inputs are coerced to float.
     */
    public static function create($a, $b): Complex {
        return new Complex(floatval($a), floatval($b));
    }

    /**
     * Create from array [real, imag].
     *
     * Accepts a two-element array with [a, b] components.
     * Inputs are coerced to float.
     */
    public static function createfromarray(array $arr): Complex {
        return new Complex(floatval($arr[0]), floatval($arr[1]));
    }

    /**
     * Parse basic complex string.
     *
     * Accepts "a+bi", "a-bi", "bi", "-bi" or "a" and returns a Complex.
     * Ignores whitespace. Returns false if launchexception is false.
     * @param string $str string to parse.
     * @param boolean $launchexception whether to throw on invalid formats.
     * @throws Complex_Exception on invalid formats if $launchexception is true.
     */
    public static function parse($str, $launchexception = true): Complex|false {
        $str = trim($str);
        $number = '(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?';

        // Parse real values separately so scientific notation is not mistaken
        // for the imaginary component of a complex number.
        if (preg_match('/^[+-]?' . $number . '$/', $str)) {
            return new Complex((float)$str, 0.0);
        }

        // Parse a+bi, a-bi, bi, +i and -i. The optional real part is kept
        // separate from the signed imaginary part to preserve the sign.
        $pattern = '/^\s*([+-]?' . $number . ')?\s*([+-]?(?:' . $number . ')?)i\s*$/i';
        if (preg_match($pattern, $str, $matches)) {
            $real = ($matches[1] ?? '') === '' ? 0.0 : (float)$matches[1];
            $imagstr = $matches[2] ?? '';
            if ($imagstr === '' || $imagstr === '+') {
                $imag = 1.0;
            } else if ($imagstr === '-') {
                $imag = -1.0;
            } else {
                $imag = (float)$imagstr;
            }
            return new Complex($real, $imag);
        }

        if ($launchexception) {
            throw new Complex_Exception('Invalid complex number format: ' . $str);
        }
        return false;
    }
    /**
     * Round to given precision.
     */
    public static function round(Complex $c1, int $precision): Complex {
        $r = round($c1->getreal(), $precision);
        $i = round($c1->getim(), $precision);
        return new Complex($r, $i);
    }
    /**
     * Magnitude helper for ops.
     *
     * Returns abs() of the provided Complex. Kept for naming consistency.
     * Used by JPScripter math ops.
     */
    public static function absop(Complex $c1) {
        return $c1->abs();
    }

    /**
     * Squared magnitude helper for ops.
     *
     * Returns abs2() of the provided Complex. Kept for naming consistency.
     * Useful in comparisons without sqrt.
     */
    public static function abs2op(Complex $c1) {
        return $c1->abs2();
    }

    /**
     * Argument helper for ops.
     *
     * Returns arg() of the provided Complex. Kept for naming consistency.
     * Useful in polar conversions.
     */
    public static function argop(Complex $c1) {
        return $c1->arg();
    }

    /**
     * Real part helper for ops.
     *
     * Returns getReal() of the provided Complex. Kept for naming consistency.
     * Useful in projections.
     */
    public static function realop(Complex $c1) {
        return $c1->getreal();
    }

    /**
     * Imaginary part helper for ops.
     *
     * Returns getIm() of the provided Complex. Kept for naming consistency.
     * Useful in projections.
     */
    public static function imagop(Complex $c1) {
        return $c1->getim();
    }

    /**
     * Complex square root.
     *
     * Computes principal square root using stable branch selection.
     * Returns a Complex value.
     */
    public static function sqrt(Complex $c1): Complex {
        $x = abs($c1->getreal());
        $y = abs($c1->getim());
        if ($x == 0.0  && $y == 0) {
            $r = $i = 0.0;
        } else {
            if ($x >= $y) {
                $t = $y / $x;
                $w = sqrt($x) * sqrt(0.5 * (1.0 + sqrt(1.0 + $t * $t)));
            } else {
                $t = $x / $y;
                $w = sqrt($y) * sqrt(0.5 * ($t + sqrt(1.0 + $t * $t)));
            }

            if ($c1->getreal() >= 0.0) {
                $r = $w;
                $i = $c1->getim() / (2.0 * $w);
            } else {
                $i = ($c1->getim() >= 0) ? $w : -1 * $w;
                $r = $c1->getim() / (2.0 * $i);
            }
        }
        return new Complex($r, $i);
    }

    /**
     * Square root of a real number as Complex.
     *
     * Returns sqrt(real) for non-negative reals as (sqrt, 0).
     * Returns i·sqrt(-real) for negative reals as (0, sqrt).
     */
    public static function sqrtreal($realnum): Complex {
        if ($realnum >= 0) {
            $r = sqrt($realnum);
            $i = 0.0;
        } else {
            $r = 0.0;
            $i = sqrt(-1 * $realnum);
        }
        return new Complex($r, $i);
    }

    /**
     * Complex exponential.
     *
     * Computes exp(a+bi) = exp(a)·(cos(b)+i·sin(b)).
     * Returns a Complex value.
     */
    public static function exp(Complex $c1): Complex {
        $rho = exp($c1->getreal());
        $theta = $c1->getim();

        $r = $rho * cos($theta);
        $i = $rho * sin($theta);
        return new Complex($r, $i);
    }

    /**
     * Natural logarithm.
     *
     * Computes ln(z) = ln(|z|) + i·arg(z).
     * Returns a Complex value.
     */
    public static function log(Complex $c1): Complex {
        $r = log($c1->abs());
        $i = $c1->arg();
        return new Complex($r, $i);
    }

    /**
     * Base-10 logarithm.
     *
     * Computes log10(z) via change of base from natural log.
     * Returns a Complex value.
     */
    public static function log10(Complex $c1): Complex {
        $log = self::log($c1);
        return self::multreal($log, 1 / log(10));
    }

    /**
     * Conjugate of a complex number.
     *
     * Returns a - bi for input a + bi.
     * Validates input is Complex.
     */
    public static function conjugate(Complex $c1): Complex {
        if (!self::iscomplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        return new Complex($c1->getreal(), -1 * $c1->getim());
    }

    /**
     * Negation of a complex number.
     *
     * Returns -(a + bi) = -a - bi.
     * Validates input is Complex.
     */
    public static function negative(Complex $c1): Complex {
        if (!self::iscomplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        } else {
            return new Complex(-1 * $c1->getreal(), -1 * $c1->getim());
        }
    }

    /**
     * Multiplicative inverse.
     *
     * Returns 1/z with zero-norm protection.
     * Throws on division by zero.
     */
    public static function inverse(Complex $c1): Complex {
        if (!self::iscomplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        $abs = $c1->abs();
        if ($abs == 0.0) {
            throw new Complex_Exception('Complex object\'s norm is zero');
        }
        $temp = 1.0 / $c1->abs();
        $r = $c1->getreal() * $temp * $temp;
        $i = -1 * $c1->getim() * $temp * $temp;
        return new Complex($r, $i);
    }

    /**
     * Complex sine.
     *
     * Computes sin(a+bi) = sin(a)cosh(b) + i·cos(a)sinh(b).
     * Returns a Complex value.
     */
    public static function sin(Complex $c1): Complex {
        $a = $c1->getreal();
        $b = $c1->getim();
        $r = sin($a) * cosh($b);
        $i = cos($a) * sinh($b);
        return new Complex($r, $i);
    }

    /**
     * Complex cosine.
     *
     * Computes cos(a+bi) = cos(a)cosh(b) - i·sin(a)sinh(b).
     * Returns a Complex value.
     */
    public static function cos(Complex $c1): Complex {
        $a = $c1->getreal();
        $b = $c1->getim();
        $r = cos($a) * cosh($b);
        $i = sin($a) * sinh($b);
        return new Complex($r, $i);
    }

    /**
     * Complex tangent.
     *
     * Computes tan(z) = sin(z)/cos(z).
     * Returns a Complex value.
     */
    public static function tan(Complex $c1): Complex {
        return self::div(self::sin($c1), self::cos($c1));
    }

    /**
     * Complex secant.
     *
     * Computes sec(z) = 1/cos(z).
     * Returns a Complex value.
     */
    public static function sec(Complex $c1): Complex {
        $z = self::cos($c1);
        return self::inverse($z);
    }

    /**
     * Complex cosecant.
     *
     * Computes csc(z) = 1/sin(z).
     * Returns a Complex value.
     */
    public static function csc(Complex $c1): Complex {
        $z = self::sin($c1);
        return self::inverse($z);
    }

    /**
     * Complex cotangent.
     *
     * Computes cot(z) = 1/tan(z).
     * Returns a Complex value.
     */
    public static function cot(Complex $c1): Complex {
        $z = self::tan($c1);
        return self::inverse($z);
    }

    /**
     * Complex arcsine.
     *
     * Computes principal asin(z) via logarithmic identity.
     * Returns a Complex value.
     */
    public static function asin(Complex $c1): Complex {
        $t = self::mult($c1, $c1);
        $v = self::sub(new Complex(1, 0), $t);
        $t = self::sqrt($v);
        $v = new Complex(
            $t->getreal() - $c1->getim(),
            $t->getim() + $c1->getreal()
        );
        $z = self::log($v);
        return new Complex($z->getim(), -1 * $z->getreal());
    }

    /**
     * Alternative arcsine.
     *
     * Uses a numerically stable algorithm for wide ranges.
     * Returns a Complex value.
     */
    public static function asinalt(Complex $c1): Complex {
        if (!self::iscomplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        $r = $c1->getreal();
        $i = $c1->getim();
        if ($i == 0) {
            return self::asinreal($r);
        } else {
            $x = abs($r);
            $y = abs($i);
            $r = hypot($x + 1, $y);
            $s = hypot($x - 1, $y);
            $a = ($r + $s) / 2;
            $b = $x / $a;
            $y2 = $y * $y;
            $ac = 1.5;
            $bc = 0.6417;

            if ($b <= $bc) {
                $real = asin($b);
            } else {
                if ($x <= 1) {
                    $d = 0.5 * ($a + $x) * ($y2 / ($r + $x + 1) + ($s + (1 - $x)));
                    $real = atan2($x, sqrt($d));
                } else {
                    $ax = $a + $x;
                    $d = 0.5 * ($ax / ($r + $x + 1) + $ax / ($s + ($x - 1)));
                    $real = atan2($x, $y * sqrt($d));
                }
            }

            if ($a <= $ac) {
                if ($x < 1) {
                    $m = 0.5 * ($y2 / ($r + ($x + 1)) + $y2 / ($s + (1 - $x)));
                } else {
                    $m = 0.5 * ($y2 / ($r + ($x + 1)) + ($s + ($x - 1)));
                }
                $im = log1p($m + sqrt($m * ($a + 1)));
            } else {
                $im = log($a + sqrt($a * $a - 1));
            }
            $real = ($r >= 0) ? $real : -1 * $real;
            $im = ($i >= 0) ? $im : -1 * $im;
            return new Complex($real, $im);
        }
    }

    /**
     * Real arcsine as Complex.
     *
     * Returns asin(r) for |r|<=1. For |r|>1 returns complex continuation.
     * Returns a Complex value.
     */
    public static function asinreal($r): Complex {
        $r = floatval($r);
        if (abs($r) <= 1.0) {
            return new Complex(asin($r), 0.0);
        } else {
            if ($r < 0.0) {
                return new Complex(-1 * M_PI_2, acosh($r));
            } else {
                return new Complex(M_PI_2, -1 * acosh($r));
            }
        }
    }

    /**
     * Complex arccosine.
     *
     * Computes principal acos(z) via logarithmic identity.
     * Returns a Complex value.
     */
    public static function acos(Complex $c1): Complex {
        $t = self::mult($c1, $c1);
        $v = self::sub(new Complex(1, 0), $t);
        $t = self::sqrt($v);
        $v = new Complex(
            $c1->getreal() - $t->getim(),
            $c1->getim() + $t->getreal()
        );
        $z = self::log($v);
        return new Complex($z->getim(), -1 * $z->getreal());
    }

    /**
     * Complex arctangent.
     *
     * Computes principal atan(z) through log identity.
     * Returns a Complex value.
     */
    public static function atan(Complex $c1): Complex {
        $u = new Complex(-1 * $c1->getim(), $c1->getreal());
        $t = new Complex(1, 0);
        $d1 = self::sub($t, $u);
        $d2 = self::add($t, $u);
        $u = self::div($d1, $d2);

        return self::multim(self::log($u), 0.5);
    }

    /**
     * Inverse secant.
     *
     * Computes asec(z) = acos(1/z).
     * Returns a Complex value.
     */
    public static function asec(Complex $c1): Complex {
        $z = self::inverse($c1);
        return self::acos($z);
    }

    /**
     * Inverse cosecant.
     *
     * Computes acsc(z) = asin(1/z).
     * Returns a Complex value.
     */
    public static function acsc(Complex $c1): Complex {
        $z = self::inverse($c1);
        return self::asin($z);
    }

    /**
     * Inverse cotangent.
     *
     * Computes acot(z) = atan(1/z).
     * Returns a Complex value.
     */
    public static function acot(Complex $c1): Complex {
        $z = self::inverse($c1);
        return self::atan($z);
    }

    /**
     * Complex hyperbolic sine.
     *
     * Computes sinh(a+bi) in rectangular form.
     * Returns a Complex value.
     */
    public static function sinh(Complex $c1): Complex {
        $r = $c1->getreal();
        $i = $c1->getim();
        return new Complex(sinh($r) * cos($i), cosh($r) * sin($i));
    }

    /**
     * Complex hyperbolic cosine.
     *
     * Computes cosh(a+bi) in rectangular form.
     * Returns a Complex value.
     */
    public static function cosh(Complex $c1): Complex {
        $r = $c1->getreal();
        $i = $c1->getim();
        return new Complex(cosh($r) * cos($i), sinh($r) * sin($i));
    }

    /**
     * Complex hyperbolic tangent.
     *
     * Computes tanh(a+bi) = sinh/ cosh in rectangular form.
     * Returns a Complex value.
     */
    public static function tanh(Complex $c1): Complex {
        $r = $c1->getreal();
        $i = $c1->getim();
        $d = cos($i) * cos($i) + sinh($r) * sinh($r);
        return new Complex(sinh($r) * cosh($r) / $d, 0.5 * sin(2 * $i) / $d);
    }

    /**
     * Complex hyperbolic secant.
     *
     * Computes sech(z) = 1/cosh(z).
     * Returns a Complex value.
     */
    public static function sech(Complex $c1): Complex {
        $c2 = self::cosh($c1);
        return self::inverse($c2);
    }

    /**
     * Complex hyperbolic cosecant.
     *
     * Computes csch(z) = 1/sinh(z).
     * Returns a Complex value.
     */
    public static function csch(Complex $c1): Complex {
        $c2 = self::sinh($c1);
        return self::inverse($c2);
    }

    /**
     * Complex hyperbolic cotangent.
     *
     * Computes coth(z) = 1/tanh(z).
     * Returns a Complex value.
     */
    public static function coth(Complex $c1): Complex {
        $c2 = self::tanh($c1);
        return self::inverse($c2);
    }

    /**
     * Complex inverse hyperbolic sine.
     *
     * Computes asinh(z) using asin(i·z)·(-i).
     * Returns a Complex value.
     */
    public static function asinh(Complex $c1): Complex {
        if (!self::iscomplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        $z = self::multim($c1, 1.0);
        $z = self::asin($z);
        return self::multim($z, -1.0);
    }

    /**
     * Complex inverse hyperbolic cosine.
     *
     * Computes acosh(z) using acos(z) and sign of imaginary part.
     * Returns a Complex value.
     */
    public static function acosh(Complex $c1): Complex {
        if (!self::iscomplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        $z = self::acos($c1);
        return self::multim($z, (($z->getim() > 0) ? 1.0 : -1.0));
    }

    /**
     * Complex inverse hyperbolic tangent.
     *
     * Computes atanh(z) with real/complex branches and guards.
     * Returns a Complex value.
     */
    public static function atanh(Complex $c1): Complex {
        if (!self::iscomplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        if ($c1->getim() == 0.0) {
            $r = $c1->getreal();
            if ($r > -1.0 && $r < 1.0) {
                return self::create(atanh($r), 0.0);
            } else {
                return self::create(atanh(1 / $r), (($r < 0) ? M_PI_2 : -1 * M_PI_2));
            }
        } else {
            $z = self::multim($c1, 1.0);
            $z = self::atan($z);
            return self::multim($z, -1.0);
        }
    }

    /**
     * Complex inverse hyperbolic secant.
     *
     * Computes asech(z) = acosh(1/z).
     * Returns a Complex value.
     */
    public static function asech(Complex $c1): Complex {
        if (!self::iscomplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        $z = self::inverse($c1);
        return self::acosh($z);
    }

    /**
     * Complex inverse hyperbolic cosecant.
     *
     * Computes acsch(z) = asinh(1/z).
     * Returns a Complex value.
     */
    public static function acsch(Complex $c1): Complex {
        if (!self::iscomplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        $z = self::inverse($c1);
        return self::asinh($z);
    }

    /**
     * Complex inverse hyperbolic cotangent.
     *
     * Computes acoth(z) = atanh(1/z).
     * Returns a Complex value.
     */
    public static function acoth(Complex $c1): Complex {
        if (!self::iscomplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        $z = self::inverse($c1);
        return self::atanh($z);
    }

    /**
     * Equality check for Complex values.
     *
     * Compares class type, real and imaginary parts for exact equality.
     * Returns a boolean.
     */
    public static function areequal(Complex $c1, Complex $c2) {
        if (
            !self::iscomplex($c1)
            || !self::iscomplex($c2)
        ) {
            throw new InvalidArgumentException('Both arguments must be Complex objects');
        } else {
            $sameclass = (strtolower(get_class($c1)) == strtolower(get_class($c2)));
            $samer = ($c1->getreal() == $c2->getreal());
            $sameim = ($c1->getim() == $c2->getim());
            return ($sameclass && $samer && $sameim);
        }
    }

    /**
     * Sum of two Complex values.
     *
     * Returns (a+bi)+(c+di) in rectangular form.
     * Returns a Complex value.
     */
    public static function add(Complex $c1, Complex $c2): Complex {
        if (!self::iscomplex($c1) || !self::iscomplex($c2)) {
            throw new InvalidArgumentException('Both arguments must be Complex objects');
        }
        return new Complex($c1->getreal() + $c2->getreal(), $c1->getim() + $c2->getim());
    }

    /**
     * Difference of two Complex values.
     *
     * Returns (a+bi)-(c+di) in rectangular form.
     * Returns a Complex value.
     */
    public static function sub(Complex $c1, Complex $c2): Complex {
        $nc2 = self::negative($c2);
        return self::add($c1, $nc2);
    }

    /**
     * Product of two Complex values.
     *
     * Returns (a+bi)*(c+di) with cross terms.
     * Returns a Complex value.
     */
    public static function mult(Complex $c1, Complex $c2): Complex {
        if (!self::iscomplex($c1) || !self::iscomplex($c2)) {
            throw new InvalidArgumentException('Both arguments must be Complex objects');
        }
        $r = ($c1->getreal() * $c2->getreal()) - ($c1->getim() * $c2->getim());
        $i = ($c1->getreal() * $c2->getim()) + ($c2->getreal() * $c1->getim());
        return new Complex($r, $i);
    }

    /**
     * Division of two Complex values.
     *
     * Returns (a+bi)/(c+di) with zero-divisor protection.
     * Returns a Complex value.
     */
    public static function div(Complex $c1, Complex $c2): Complex {
        if (!self::iscomplex($c1) || !self::iscomplex($c2)) {
            throw new InvalidArgumentException('Both arguments must be Complex objects');
        }
        $a = $c1->getreal();
        $b = $c1->getim();
        $c = $c2->getreal();
        $d = $c2->getim();
        $div = $c * $c + $d * $d;
        if ($div == 0.0) {
            throw new Complex_Exception('Division by zero in Complex::div()');
        }
        $r = ($a * $c + $b * $d) / $div;
        $i = ($b * $c - $a * $d) / $div;
        return new Complex($r, $i);
    }

    /**
     * Power of two Complex values.
     *
     * Uses real arithmetic or integer exponentiation where possible, and the
     * principal complex logarithm for the remaining cases.
     * Returns a Complex value.
     */
    public static function pow(Complex $c1, Complex $c2): Complex {
        if (!self::iscomplex($c1) || !self::iscomplex($c2)) {
            throw new InvalidArgumentException('Both arguments must be Complex objects');
        }
        $ar = $c1->getreal();
        $ai = $c1->getim();
        $br = $c2->getreal();
        $bi = $c2->getim();

        if ($ar == 0.0 && $ai == 0.0) {
            if ($br == 0.0 && $bi == 0.0) {
                throw new Complex_Exception('0^0 is indeterminate.');
            }
            if ($bi != 0.0 || $br < 0.0) {
                throw new Complex_Exception('Zero cannot be raised to a negative or non-real exponent.');
            }
            return new Complex(0.0, 0.0);
        }
        if ($bi == 0.0 && is_finite($br) && floor($br) == $br) {
            $exponent = abs($br);
            $factor = $br < 0 ? ($ai == 0.0 ? new Complex(1.0 / $ar, 0.0) :
                self::div(new Complex(1.0, 0.0), $c1)) : $c1;
            $result = new Complex(1.0, 0.0);
            while ($exponent >= 1.0) {
                if (fmod($exponent, 2.0) == 1.0) {
                    $result = self::mult($result, $factor);
                }
                $exponent = floor($exponent / 2.0);
                if ($exponent >= 1.0) {
                    $factor = self::mult($factor, $factor);
                }
            }
            return $result;
        }
        if ($ai == 0.0 && $bi == 0.0 && $ar > 0.0) {
            return new Complex(pow($ar, $br), 0.0);
        }
        $logr = log($c1->abs());
        // The principal branch uses +π on the negative real axis, regardless
        // of the sign of a zero imaginary component produced by unary minus.
        $theta = $ai == 0.0 && $ar < 0.0 ? M_PI : $c1->arg();
        $rho = exp($logr * $br - $bi * $theta);
        $beta = $theta * $br + $bi * $logr;
        $r = $rho * cos($beta);
        $i = $rho * sin($beta);
        return new Complex($r, $i);
    }

    /**
     * Logarithm base of another Complex.
     *
     * Computes log_{c2}(c1) using change of base.
     * Returns a Complex value.
     */
    public static function logbase(Complex $c1, Complex $c2): Complex {
        if (!self::iscomplex($c1) || !self::iscomplex($c2)) {
            throw new InvalidArgumentException('Both arguments must be Complex objects');
        }
        return self::div(self::log($c1), self::log($c2));
    }

    /**
     * Multiply Complex by real scalar.
     *
     * Scales both real and imaginary parts by a real value.
     * Returns a Complex value.
     */
    public static function multreal(Complex $c1, $real): Complex {
        if (!self::iscomplex($c1)) {
            throw new InvalidArgumentException('First argument is not a Complex object');
        }
        if (!is_numeric($real)) {
            throw new InvalidArgumentException('Second argument is not valid real number');
        }
        $r = $c1->getreal() * $real;
        $i = $c1->getim() * $real;
        return new Complex($r, $i);
    }

    /**
     * Multiply Complex by imaginary scalar.
     *
     * Scales by i·k where k is real and returns rotated/scaled Complex.
     * Returns a Complex value.
     */
    public static function multim(Complex $c1, $im): Complex {
        if (!self::iscomplex($c1)) {
            throw new InvalidArgumentException('First arguments must be Complex object');
        } else if (!is_numeric($im)) {
            throw new InvalidArgumentException("An imaginary coefficient is needed as second parameter");
        } else {
            $r = -1 * $c1->getim() * $im;
            $i = $c1->getreal() * $im;
            return new Complex($r, $i);
        }
    }

    /**
     * Power with real exponent.
     *
     * Computes z^x where x is real via polar form.
     * Returns a Complex value.
     */
    public static function powreal(Complex $c1, $real): Complex {
        if (!self::iscomplex($c1)) {
            throw new InvalidArgumentException('First arguments must be Complex object');
        } else if (!is_numeric($real)) {
            throw new InvalidArgumentException("An real number is needed as second parameter");
        } else {
            return self::pow($c1, new Complex($real, 0));
        }
    }
}
