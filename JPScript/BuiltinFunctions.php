<?php
// This file is part of Moodle - http://moodle.org/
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
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * Class with static methods for built-in functions in JPScript. These functions are available in the JPScript code and are implemented in PHP.
 *
 * @package    qtype_numericaljps
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class BuiltinFunctions {
    public static function getbuiltinfunctions() {
        return  [
            'extension' => 'builtin',
            'prefix' => '',
            'functions' => [
                'toPoints' => ['method' => self::toPoints],
                'vec.sum' => ['method' => self::vecSum],
            ],
        ];
    }
    /**
     * Convert from paired array to array of objects {x:val1, y:val2}
     */
    public static function to_points($arrx, $arry) {
        if (!is_array($arrx)) {
            $arrx = [];
        }
        if (!is_array($arry)) {
            $arry = [];
        }
        $len = min(count($arrx), count($arry));
        $result = [];
        for ($i = 0; $i < $len; $i++) {
            $result[] = ['x' => $arrx[$i], 'y' => $arry[$i]];
        }
        return $result;
    }

    /**
     * Convert from array of objects {x:val1, y:val2} to two paired array.
     */
    public static function from_points($objarr) {
        if (!is_array($objarr)) {
            $objarr = [];
        }
        $arrx = [];
        $arry = [];
        foreach ($objarr as $obj) {
            if (is_array($obj) && array_key_exists('x', $obj) && array_key_exists('y', $obj)) {
                $arrx[] = $obj['x'];
                $arry[] = $obj['y'];
            } else {
                throw new RuntimeException("fromPoints() espera un array de objetos con propiedades 'x' y 'y'. Se encontró un elemento inválido: " . self::toString($obj));
            }
        }
        return ['x_data' => $arrx, 'y_data' => $arry];
    }
    /**
     * Sum elements of a vector (array).
     * @param mixed $args
     * @throws RuntimeException
     * @return Complex
     */
    public static function vec_sum(array $arr) {
        if (!is_array($arr)) {
            throw new RuntimeException("sum() espera un array como argumento");
        }
        $total = Complex::create(0, 0);
        foreach ($arr as $v) {
            if (is_array($v)) {
                // fila de matriz
                foreach ($v as $vv) {
                    $total = Complex::add($total, $vv);
                }
                continue;
            } else {
                // elemento de vector
                $total = Complex::add($total, $v);
            }
        }
        return $total;
    }
    /**
     * Vector dot product: vec.dot(a, b) returns the dot product of two vectors a and b. If a and b are matrices, it returns the sum of element-wise products.
     * Inner product of a vector or a matrix with itself or another one.
     * Vector: array of numbers (rows).
     * Matrix: array of arrays of numbers (rows).
     * Returns resulting matrix, a number if dimension is 1x1
     * @param mixed $args
     * @throws RuntimeException
     * @return array|Complex
     */
    public static function vec_dot($arra, $arrb) {

        if (!is_array($arra) || !is_array($arrb)) {
            throw new RuntimeException("dot(A,B) esperan dos arrays ");
        }
        $matrixa = [];
        $matrixb = [];
        // If any of the arrays is a vector, convert to single-row matrix.
        if (array_keys($arra) === range(0, count($arra) - 1) && !is_array($arra[0])) {
            // arrayA is a vector
            $matrixa[] = $arra;
        } else {
            $matrixa = $arra;
        }
        if (array_keys($arrb) === range(0, count($arrb) - 1) && !is_array($arrb[0])) {
            // arrayB is a vector
            $matrixb[] = $arrb;
        } else {
            $matrixb = $arrb;
        }
        // Validate dimensions
        $rowsa = count($matrixa);
        $colsa = count($matrixa[0]);
        $rowsb = count($matrixb);
        $colsb = count($matrixb[0]);
        if ($colsa !== $rowsb) {
            throw new RuntimeException("dot() dimensiones incompatibles: ({$rowsa}x{$colsa}) · ({$rowsb}x{$colsb})");
        }
                // Compute product
                $result = [];
        for ($i = 0; $i < $rowsa; $i++) {
            $resultrow = [];
            for ($j = 0; $j < $colsb; $j++) {
                $sum = Complex::create(0, 0);
                for ($k = 0; $k < $colsa; $k++) {
                    $sum = Complex::add($sum, Complex::mult($matrixa[$i][$k], $matrixb[$k][$j]));
                }
                $resultrow[] = $sum;
            }
            $result[] = $resultrow;
        }
                // If result is 1x1, return single number
        if (count($result) === 1 && count($result[0]) === 1) {
            return $result[0][0];
        }
        return $result;
    }
    /**
     * vec.flip vec.traspose: vec.flip(a) or vec.transpose(a) returns the transpose of a vector or matrix. If a is a vector, it converts it to a single-column matrix.
     * Traspose a vector or matrix.
     * Vector: array of numbers.
     * Matrix: array of arrays of numbers (rows).
     */
    public static function vec_flip($arr) {
        if (!is_array($arr)) {
            throw new RuntimeException("transpose() espera un array como argumento");
        }
        $matrix = [];
        // If the array is a vector, convert to single-row matrix.
        if (array_keys($arr) === range(0, count($arr) - 1) && !is_array($arr[0])) {
            // array is a vector
            $matrix[] = $arr;
        } else {
            $matrix = $arr;
        }

        return self::transposeMatrix($matrix);
    }
    /**
     * Builtin function to transpose a matrix (array of arrays).
     */
    public static function transposematrix(array $matrix): array {
        $rows = count($matrix);
        if ($rows === 0) {
            return [];
        }
        $cols = count($matrix[0]);
        $transposed = [];
        for ($j = 0; $j < $cols; $j++) {
            $newrow = [];
            for ($i = 0; $i < $rows; $i++) {
                $newrow[] = $matrix[$i][$j] ?? 0;
            }
            $transposed[] = $newrow;
        }
        return $transposed;
    }
    /**
     * range(start, end, step): generate array of numbers from start to end (exclusive) with given step. If step is 0, treat as 1. If only one argument, treat as end with start=0.
     */
    public static function range($start = 0, $end = null, $step = null) {
        $start = JPScripter::toNumber($start);
        if ($end === null) {
            $end = $start;
            }
        $end = JPScripter::toNumber($end);
        if ($step === null || $step == 0) {
            if ($start > $end) {
                $step = -1;
            } else {
                $step = 1;
            }
        } else {
            $step = JPScripter::toNumber($step);
            if ($step == 0) {
                throw new RuntimeException("range() step no puede ser 0");
            }
        }
        $result = [];
        if ($step > 0) {
            for ($i = $start; $i <= $end; $i += $step) {
                $result[] = Complex::create($i, 0);
            }
        } else {
            for ($i = $start; $i >= $end; $i += $step) {
                $result[] = Complex::create($i, 0);
            }
        }
        return $result;
    }
    /**
     * Cast to string.
     */
    public static function to_string($value) {
        return JPScripter::toString($value);
    }
    /**
     * Cast to number (complex).
     */
    public static function to_number($value) {
        return JPScripter::toNumber($value);
    }
    /**
     * Minimum of arguments.
     */
    public static function min(...$args) {
        $args = JPScripter::toNumber($args);
        return min(...$args);
    }
    /**
     * Maximum of arguments.
     */
    public static function max(...$args) {
        $args =  JPScripter::toNumber($args);
        return max(...$args);
    }
    /**
     * Round number or array of numbers to given precision (number of decimal places).
     * If precision is not given, round to nearest integer. If argument is an array, round each element.
     * @param mixed $args
     */
    public static function round($num, $precision = 0) {
        $precision = isset($precision) ? (int)JPScripter::toNumber($precision) : 0;
        if (is_array($num)) {
            $result = [];
            foreach ($num as $n) {
                $result[] = self::round($n, $precision);
            }
            return $result;
        } else {
            return Complex::round($num, $precision);
        }
    }
    /**
     * Return args as array without modification.
     * Used to convert a list of arguments into an array.
     */
    public static function array(...$args) {
        return $args;
    }
}
