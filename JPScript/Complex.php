<?php
require_once 'ComplexException.php';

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
     */
    var $_r;

    /**
     * The imaginary part of the complex number.
     *
     * Stored as a float. Use getIm() to read and constructors to set.
     */
    var $_im;

    /**
     * Construct a Complex value.
     *
     * Accepts real and imaginary components and coerces them to float.
     * Use create(), createFromPolar() or createFromArray() for clarity.
     */
    public function __construct($real, $im) {
        $this->_r = floatval($real);
        $this->_im = floatval($im);
    }

    /**
     * Convert to real number if imaginary part is zero.
     *
     * Returns the real component as float when imag is exactly 0.0.
     * Throws if the imaginary part is non-zero to prevent silent loss.
     */
    public function toNumber() {
        if ($this->_im == 0.0) {
            return $this->_r;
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
        if ($this->_im == 0.0) {
            return $this->_r;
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
        $r = $this->getReal();
        $i = $this->getIm();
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
        return ($this->_r * $this->_r + $this->_im * $this->_im);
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
        $arg = atan2($this->_im, $this->_r);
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
    public function getReal() {
        return $this->_r;
    }

    /**
     * Get imaginary part.
     *
     * Returns the imaginary component of the complex number as float.
     * Does not modify internal state.
     */
    public function getIm() {
        return $this->_im;
    }

    /**
     * Check if an object is Complex.
     *
     * Returns true if the argument is a Complex instance or subclass.
     * Used by static operations for validation.
     */
    public static function isComplex(Complex $c1) {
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
    public static function createFromPolar($r, $theta): Complex {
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
    public static function createFromArray(array $arr): Complex {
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
        $r = round($c1->getReal(), $precision);
        $i = round($c1->getIm(), $precision);
        return new Complex($r, $i);
    }
    /**
     * Magnitude helper for ops.
     *
     * Returns abs() of the provided Complex. Kept for naming consistency.
     * Used by JPScripter math ops.
     */
    public static function absOp(Complex $c1) {
        return $c1->abs();
    }

    /**
     * Squared magnitude helper for ops.
     *
     * Returns abs2() of the provided Complex. Kept for naming consistency.
     * Useful in comparisons without sqrt.
     */
    public static function abs2Op(Complex $c1) {
        return $c1->abs2();
    }

    /**
     * Argument helper for ops.
     *
     * Returns arg() of the provided Complex. Kept for naming consistency.
     * Useful in polar conversions.
     */
    public static function argOp(Complex $c1) {
        return $c1->arg();
    }

    /**
     * Real part helper for ops.
     *
     * Returns getReal() of the provided Complex. Kept for naming consistency.
     * Useful in projections.
     */
    public static function realOp(Complex $c1) {
        return $c1->getReal();
    }

    /**
     * Imaginary part helper for ops.
     *
     * Returns getIm() of the provided Complex. Kept for naming consistency.
     * Useful in projections.
     */
    public static function imagOp(Complex $c1) {
        return $c1->getIm();
    }

    /**
     * Complex square root.
     *
     * Computes principal square root using stable branch selection.
     * Returns a Complex value.
     */
    public static function sqrt(Complex $c1): Complex {
        $x = abs($c1->getReal());
        $y = abs($c1->getIm());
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

            if ($c1->getReal() >= 0.0) {
                $r = $w;
                $i = $c1->getIm() / (2.0 * $w);
            } else {
                $i = ($c1->getIm() >= 0) ? $w : -1 * $w;
                $r = $c1->getIm() / (2.0 * $i);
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
    public static function sqrtReal($realnum): Complex {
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
        $rho = exp($c1->getReal());
        $theta = $c1->getIm();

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
        $log = Complex::log($c1);
        return Complex::multReal($log, 1 / log(10));
    }

    /**
     * Conjugate of a complex number.
     *
     * Returns a - bi for input a + bi.
     * Validates input is Complex.
     */
    public static function conjugate(Complex $c1): Complex {
        if (!Complex::isComplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        return new Complex($c1->getReal(), -1 * $c1->getIm());
    }

    /**
     * Negation of a complex number.
     *
     * Returns -(a + bi) = -a - bi.
     * Validates input is Complex.
     */
    public static function negative(Complex $c1): Complex {
        if (!Complex::isComplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        } else {
            return new Complex(-1 * $c1->getReal(), -1 * $c1->getIm());
        }
    }

    /**
     * Multiplicative inverse.
     *
     * Returns 1/z with zero-norm protection.
     * Throws on division by zero.
     */
    public static function inverse(Complex $c1): Complex {
        if (!Complex::isComplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        $abs = $c1->abs();
        if ($abs == 0.0) {
            throw new Complex_Exception('Complex object\'s norm is zero');
        }
        $temp = 1.0 / $c1->abs();
        $r = $c1->getReal() * $temp * $temp;
        $i = -1 * $c1->getIm() * $temp * $temp;
        return new Complex($r, $i);
    }

    /**
     * Complex sine.
     *
     * Computes sin(a+bi) = sin(a)cosh(b) + i·cos(a)sinh(b).
     * Returns a Complex value.
     */
    public static function sin(Complex $c1): Complex {
        $a = $c1->getReal();
        $b = $c1->getIm();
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
        $a = $c1->getReal();
        $b = $c1->getIm();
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
        return Complex::div(Complex::sin($c1), Complex::cos($c1));
    }

    /**
     * Complex secant.
     *
     * Computes sec(z) = 1/cos(z).
     * Returns a Complex value.
     */
    public static function sec(Complex $c1): Complex {
        $z = Complex::cos($c1);
        return Complex::inverse($z);
    }

    /**
     * Complex cosecant.
     *
     * Computes csc(z) = 1/sin(z).
     * Returns a Complex value.
     */
    public static function csc(Complex $c1): Complex {
        $z = Complex::sin($c1);
        return Complex::inverse($z);
    }

    /**
     * Complex cotangent.
     *
     * Computes cot(z) = 1/tan(z).
     * Returns a Complex value.
     */
    public static function cot(Complex $c1): Complex {
        $z = Complex::tan($c1);
        return Complex::inverse($z);
    }

    /**
     * Complex arcsine.
     *
     * Computes principal asin(z) via logarithmic identity.
     * Returns a Complex value.
     */
    public static function asin(Complex $c1): Complex {
        $t = Complex::mult($c1, $c1);
        $v = Complex::sub(new Complex(1, 0), $t);
        $t = Complex::sqrt($v);
        $v = new Complex(
            $t->getReal() - $c1->getIm(),
            $t->getIm() + $c1->getReal()
        );
        $z = Complex::log($v);
        return new Complex($z->getIm(), -1 * $z->getReal());
    }

    /**
     * Alternative arcsine.
     *
     * Uses a numerically stable algorithm for wide ranges.
     * Returns a Complex value.
     */
    public static function asinAlt(Complex $c1): Complex {
        if (!Complex::isComplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        $r = $c1->getReal();
        $i = $c1->getIm();
        if ($i == 0) {
            return Complex::asinReal($r);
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
    public static function asinReal($r): Complex {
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
        $t = Complex::mult($c1, $c1);
        $v = Complex::sub(new Complex(1, 0), $t);
        $t = Complex::sqrt($v);
        $v = new Complex(
            $c1->getReal() - $t->getIm(),
            $c1->getIm() + $t->getReal()
        );
        $z = Complex::log($v);
        return new Complex($z->getIm(), -1 * $z->getReal());
    }

    /**
     * Complex arctangent.
     *
     * Computes principal atan(z) through log identity.
     * Returns a Complex value.
     */
    public static function atan(Complex $c1): Complex {
        $u = new Complex(-1 * $c1->getIm(), $c1->getReal());
        $t = new Complex(1, 0);
        $d1 = Complex::sub($t, $u);
        $d2 = Complex::add($t, $u);
        $u = Complex::div($d1, $d2);

        return Complex::multIm(Complex::log($u), 0.5);
    }

    /**
     * Inverse secant.
     *
     * Computes asec(z) = acos(1/z).
     * Returns a Complex value.
     */
    public static function asec(Complex $c1): Complex {
        $z = Complex::inverse($c1);
        return Complex::acos($z);
    }

    /**
     * Inverse cosecant.
     *
     * Computes acsc(z) = asin(1/z).
     * Returns a Complex value.
     */
    public static function acsc(Complex $c1): Complex {
        $z = Complex::inverse($c1);
        return Complex::asin($z);
    }

    /**
     * Inverse cotangent.
     *
     * Computes acot(z) = atan(1/z).
     * Returns a Complex value.
     */
    public static function acot(Complex $c1): Complex {
        $z = Complex::inverse($c1);
        return Complex::atan($z);
    }

    /**
     * Complex hyperbolic sine.
     *
     * Computes sinh(a+bi) in rectangular form.
     * Returns a Complex value.
     */
    public static function sinh(Complex $c1): Complex {
        $r = $c1->getReal();
        $i = $c1->getIm();
        return new Complex(sinh($r) * cos($i), cosh($r) * sin($i));
    }

    /**
     * Complex hyperbolic cosine.
     *
     * Computes cosh(a+bi) in rectangular form.
     * Returns a Complex value.
     */
    public static function cosh(Complex $c1): Complex {
        $r = $c1->getReal();
        $i = $c1->getIm();
        return new Complex(cosh($r) * cos($i), sinh($r) * sin($i));
    }

    /**
     * Complex hyperbolic tangent.
     *
     * Computes tanh(a+bi) = sinh/ cosh in rectangular form.
     * Returns a Complex value.
     */
    public static function tanh(Complex $c1): Complex {
        $r = $c1->getReal();
        $i = $c1->getIm();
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
        $c2 = Complex::cosh($c1);
        return Complex::inverse($c2);
    }

    /**
     * Complex hyperbolic cosecant.
     *
     * Computes csch(z) = 1/sinh(z).
     * Returns a Complex value.
     */
    public static function csch(Complex $c1): Complex {
        $c2 = Complex::sinh($c1);
        return Complex::inverse($c2);
    }

    /**
     * Complex hyperbolic cotangent.
     *
     * Computes coth(z) = 1/tanh(z).
     * Returns a Complex value.
     */
    public static function coth(Complex $c1): Complex {
        $c2 = Complex::tanh($c1);
        return Complex::inverse($c2);
    }

    /**
     * Complex inverse hyperbolic sine.
     *
     * Computes asinh(z) using asin(i·z)·(-i).
     * Returns a Complex value.
     */
    public static function asinh(Complex $c1): Complex {
        if (!Complex::isComplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        $z = Complex::multIm($c1, 1.0);
        $z = Complex::asin($z);
        return Complex::multIm($z, -1.0);
    }

    /**
     * Complex inverse hyperbolic cosine.
     *
     * Computes acosh(z) using acos(z) and sign of imaginary part.
     * Returns a Complex value.
     */
    public static function acosh(Complex $c1): Complex {
        if (!Complex::isComplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        $z = Complex::acos($c1);
        return Complex::multIm($z, (($z->getIm() > 0) ? 1.0 : -1.0));
    }

    /**
     * Complex inverse hyperbolic tangent.
     *
     * Computes atanh(z) with real/complex branches and guards.
     * Returns a Complex value.
     */
    public static function atanh(Complex $c1): Complex {
        if (!Complex::isComplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        if ($c1->getIm() == 0.0) {
            $r = $c1->getReal();
            if ($r > -1.0 && $r < 1.0) {
                return Complex::create(atanh($r), 0.0);
            } else {
                return Complex::create(atanh(1 / $r), (($r < 0) ? M_PI_2 : -1 * M_PI_2));
            }
        } else {
            $z = Complex::multIm($c1, 1.0);
            $z = Complex::atan($z);
            return Complex::multIm($z, -1.0);
        }
    }

    /**
     * Complex inverse hyperbolic secant.
     *
     * Computes asech(z) = acosh(1/z).
     * Returns a Complex value.
     */
    public static function asech(Complex $c1): Complex {
        if (!Complex::isComplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        $z = Complex::inverse($c1);
        return Complex::acosh($z);
    }

    /**
     * Complex inverse hyperbolic cosecant.
     *
     * Computes acsch(z) = asinh(1/z).
     * Returns a Complex value.
     */
    public static function acsch(Complex $c1): Complex {
        if (!Complex::isComplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        $z = Complex::inverse($c1);
        return Complex::asinh($z);
    }

    /**
     * Complex inverse hyperbolic cotangent.
     *
     * Computes acoth(z) = atanh(1/z).
     * Returns a Complex value.
     */
    public static function acoth(Complex $c1): Complex {
        if (!Complex::isComplex($c1)) {
            throw new InvalidArgumentException('argument is not a Complex object');
        }
        $z = Complex::inverse($c1);
        return Complex::atanh($z);
    }

    /**
     * Equality check for Complex values.
     *
     * Compares class type, real and imaginary parts for exact equality.
     * Returns a boolean.
     */
    public static function areEqual(Complex $c1, Complex $c2) {
        if (
            !Complex::isComplex($c1)
            || !Complex::isComplex($c2)
        ) {
            throw new InvalidArgumentException('Both arguments must be Complex objects');
        } else {
            $same_class = (strtolower(get_class($c1)) == strtolower(get_class($c2)));
            $same_r = ($c1->getReal() == $c2->getReal());
            $same_im = ($c1->getIm() == $c2->getIm());
            return ($same_class && $same_r && $same_im);
        }
    }

    /**
     * Sum of two Complex values.
     *
     * Returns (a+bi)+(c+di) in rectangular form.
     * Returns a Complex value.
     */
    public static function add(Complex $c1, Complex $c2): Complex {
        if (!Complex::isComplex($c1) || !Complex::isComplex($c2)) {
            throw new InvalidArgumentException('Both arguments must be Complex objects');
        }
        return new Complex($c1->getReal() + $c2->getReal(), $c1->getIm() + $c2->getIm());
    }

    /**
     * Difference of two Complex values.
     *
     * Returns (a+bi)-(c+di) in rectangular form.
     * Returns a Complex value.
     */
    public static function sub(Complex $c1, Complex $c2): Complex {
        $nc2 = Complex::negative($c2);
        return Complex::add($c1, $nc2);
    }

    /**
     * Product of two Complex values.
     *
     * Returns (a+bi)*(c+di) with cross terms.
     * Returns a Complex value.
     */
    public static function mult(Complex $c1, Complex $c2): Complex {
        if (!Complex::isComplex($c1) || !Complex::isComplex($c2)) {
            throw new InvalidArgumentException('Both arguments must be Complex objects');
        }
        $r = ($c1->getReal() * $c2->getReal()) - ($c1->getIm() * $c2->getIm());
        $i = ($c1->getReal() * $c2->getIm()) + ($c2->getReal() * $c1->getIm());
        return new Complex($r, $i);
    }

    /**
     * Division of two Complex values.
     *
     * Returns (a+bi)/(c+di) with zero-divisor protection.
     * Returns a Complex value.
     */
    public static function div(Complex $c1, Complex $c2): Complex {
        if (!Complex::isComplex($c1) || !Complex::isComplex($c2)) {
            throw new InvalidArgumentException('Both arguments must be Complex objects');
        }
        $a = $c1->getReal();
        $b = $c1->getIm();
        $c = $c2->getReal();
        $d = $c2->getIm();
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
        if (!Complex::isComplex($c1) || !Complex::isComplex($c2)) {
            throw new InvalidArgumentException('Both arguments must be Complex objects');
        }
        $ar = $c1->getReal();
        $ai = $c1->getIm();
        $br = $c2->getReal();
        $bi = $c2->getIm();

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
                if ($exponent >= 1.0) { $factor = self::mult($factor, $factor); }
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
    public static function logBase(Complex $c1, Complex $c2): Complex {
        if (!Complex::isComplex($c1) || !Complex::isComplex($c2)) {
            throw new InvalidArgumentException('Both arguments must be Complex objects');
        }
        return Complex::div(Complex::log($c1), Complex::log($c2));
    }

    /**
     * Multiply Complex by real scalar.
     *
     * Scales both real and imaginary parts by a real value.
     * Returns a Complex value.
     */
    public static function multReal(Complex $c1, $real): Complex {
        if (!Complex::isComplex($c1)) {
            throw new InvalidArgumentException('First argument is not a Complex object');
        }
        if (!is_numeric($real)) {
            throw new InvalidArgumentException('Second argument is not valid real number');
        }
        $r = $c1->getReal() * $real;
        $i = $c1->getIm() * $real;
        return new Complex($r, $i);
    }

    /**
     * Multiply Complex by imaginary scalar.
     *
     * Scales by i·k where k is real and returns rotated/scaled Complex.
     * Returns a Complex value.
     */
    public static function multIm(Complex $c1, $im): Complex {
        if (!Complex::isComplex($c1)) {
            throw new InvalidArgumentException('First arguments must be Complex object');
        } elseif (!is_numeric($im)) {
            throw new InvalidArgumentException("An imaginary coefficient is needed as second parameter");
        } else {
            $r = -1 * $c1->getIm() * $im;
            $i = $c1->getReal() * $im;
            return new Complex($r, $i);
        }
    }

    /**
     * Power with real exponent.
     *
     * Computes z^x where x is real via polar form.
     * Returns a Complex value.
     */
    public static function powReal(Complex $c1, $real): Complex {
        if (!Complex::isComplex($c1)) {
            throw new InvalidArgumentException('First arguments must be Complex object');
        } elseif (!is_numeric($real)) {
            throw new InvalidArgumentException("An real number is needed as second parameter");
        } else {
            return self::pow($c1, new Complex($real, 0));
        }
    }
}
