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
 * Static methods implementing functions available to JPScript programs.
 *
 * @package    qtype_numericaljps
 * @copyright  2026 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace qtype_numericaljps\jpscript;

use InvalidArgumentException;
use OutOfRangeException;
use RuntimeException;
use TypeError;

/**
 * Built-in collection and conversion functions available to JPScript programs.
 */
class BuiltinFunctions {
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
                throw new RuntimeException(
                    "fromPoints() espera objetos con propiedades 'x' e 'y'. Elemento inválido: " .
                    self::tostring($obj)
                );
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
                // Fila de matriz.
                foreach ($v as $vv) {
                    $total = Complex::add($total, $vv);
                }
                continue;
            } else {
                // Elemento de vector.
                $total = Complex::add($total, $v);
            }
        }
        return $total;
    }

    /**
     * Return the arithmetic mean of a non-empty real-valued vector.
     *
     * The result follows JPScript's numeric convention and is a Complex value.
     *
     * @param array $values Flat series of real numeric values.
     * @return Complex Arithmetic mean.
     */
    public static function vec_mean(array $values): Complex {
        $numbers = self::realseries($values, 'vec.mean');
        return Complex::create(array_sum($numbers) / count($numbers), 0);
    }

    /**
     * Return the median of a non-empty real-valued vector.
     *
     * @param array $values Flat series of real numeric values.
     * @return Complex Median.
     */
    public static function vec_median(array $values): Complex {
        $numbers = self::realseries($values, 'vec.median');
        sort($numbers, SORT_NUMERIC);
        $middle = intdiv(count($numbers), 2);
        $median = count($numbers) % 2
            ? $numbers[$middle]
            : ($numbers[$middle - 1] + $numbers[$middle]) / 2;
        return Complex::create($median, 0);
    }

    /**
     * Return population variance, or sample variance when requested.
     *
     * @param array $values Flat series of real numeric values.
     * @param bool $sample When true, divide by n - 1; otherwise divide by n.
     * @return Complex Variance.
     */
    public static function vec_variance(array $values, bool $sample = false): Complex {
        $numbers = self::realseries($values, 'vec.variance');
        $count = count($numbers);
        if ($sample && $count < 2) {
            throw new InvalidArgumentException('vec.variance requiere al menos dos valores para la varianza muestral.');
        }
        $mean = array_sum($numbers) / $count;
        $sumofsquares = 0.0;
        foreach ($numbers as $number) {
            $difference = $number - $mean;
            $sumofsquares += $difference * $difference;
        }
        return Complex::create($sumofsquares / ($sample ? $count - 1 : $count), 0);
    }

    /**
     * Return the population standard deviation, or sample deviation when requested.
     *
     * @param array $values Flat series of real numeric values.
     * @param bool $sample When true, use the sample variance denominator.
     * @return Complex Standard deviation.
     */
    public static function vec_stddev(array $values, bool $sample = false): Complex {
        $variance = self::vec_variance($values, $sample);
        return Complex::create(sqrt($variance->getreal()), 0);
    }

    /**
     * Return the smallest value in a non-empty real-valued vector.
     *
     * @param array $values Flat series of real numeric values.
     * @return Complex Minimum.
     */
    public static function vec_min(array $values): Complex {
        return Complex::create(min(self::realseries($values, 'vec.min')), 0);
    }

    /**
     * Return the largest value in a non-empty real-valued vector.
     *
     * @param array $values Flat series of real numeric values.
     * @return Complex Maximum.
     */
    public static function vec_max(array $values): Complex {
        return Complex::create(max(self::realseries($values, 'vec.max')), 0);
    }

    /**
     * Handles real series.
     *
     * Validate and convert a non-empty numeric vector for real-valued statistics.
     */
    private static function realseries(array $values, string $function): array {
        if ($values === []) {
            throw new InvalidArgumentException("$function requiere una serie no vacía.");
        }
        $numbers = [];
        foreach ($values as $index => $value) {
            if (
                is_array($value) || is_bool($value) || $value === null ||
                    (!is_int($value) && !is_float($value) && !$value instanceof Complex)
            ) {
                throw new InvalidArgumentException("$function espera valores numéricos escalares; elemento $index no válido.");
            }
            $number = JPScripter::tonumber($value);
            if (!is_finite((float)$number)) {
                throw new InvalidArgumentException("$function no admite valores no finitos; elemento $index no válido.");
            }
            $numbers[] = (float)$number;
        }
        return $numbers;
    }

    /**
     * Return [rows, columns]. A flat vector is one row; [] has no dimensions.
     * Matrix rows must be lists of equal length.
     * @param mixed $data Vector or matrix.
     * @return array{int,int}
     */
    public static function vec_size($data): array {
        if (!is_array($data)) {
            throw new InvalidArgumentException('vec.size espera una matriz o un vector.');
        }
        if ($data === []) {
            return [0, 0];
        }
        if (!is_array(reset($data))) {
            foreach ($data as $cell) {
                if (is_array($cell)) {
                    throw new InvalidArgumentException('vec.size espera un vector o una matriz rectangular.');
                }
            }
            return [1, count($data)];
        }
        $width = null;
        foreach ($data as $row) {
            if (!is_array($row) || !array_is_list($row)) {
                throw new InvalidArgumentException('vec.size espera una matriz rectangular.');
            }
            if ($width !== null && count($row) !== $width) {
                throw new InvalidArgumentException('vec.size espera una matriz rectangular.');
            }
            $width = count($row);
        }
        return [count($data), $width];
    }

    /**
     * Compute the determinant of a nonempty square matrix using partial pivoting.
     * A flat vector is a single row, as in the other vec functions.
     * @param mixed $data Matrix of finite real or complex numbers.
     * @return Complex Determinant.
     */
    public static function vec_det($data): Complex {
        if (!is_array($data) || !array_is_list($data) || !$data) {
            throw new InvalidArgumentException('vec.det requires a nonempty square matrix.');
        }
        if (!is_array($data[0])) {
            $data = [$data];
        }
        $size = count($data);
        $matrix = [];
        foreach ($data as $row) {
            if (!is_array($row) || !array_is_list($row) || count($row) !== $size) {
                throw new InvalidArgumentException('vec.det requires a nonempty square matrix.');
            }
            $converted = [];
            foreach ($row as $value) {
                if (is_int($value) || is_float($value)) {
                    $value = Complex::create($value, 0);
                }
                if (!($value instanceof Complex) || !is_finite($value->getreal()) || !is_finite($value->getim())) {
                    throw new InvalidArgumentException('vec.det requires finite real or complex matrix elements.');
                }
                $converted[] = $value;
            }
            $matrix[] = $converted;
        }

        if ($size === 1) {
            return $matrix[0][0];
        }
        if ($size === 2) {
            return Complex::sub(
                Complex::mult($matrix[0][0], $matrix[1][1]),
                Complex::mult($matrix[0][1], $matrix[1][0])
            );
        }

        $determinant = Complex::create(1, 0);
        for ($column = 0; $column < $size; $column++) {
            $pivotrow = $column;
            $pivotmagnitude = hypot($matrix[$column][$column]->getreal(), $matrix[$column][$column]->getim());
            for ($row = $column + 1; $row < $size; $row++) {
                $magnitude = hypot($matrix[$row][$column]->getreal(), $matrix[$row][$column]->getim());
                if ($magnitude > $pivotmagnitude) {
                    $pivotrow = $row;
                    $pivotmagnitude = $magnitude;
                }
            }
            if ($pivotmagnitude == 0.0) {
                return Complex::create(0, 0);
            }
            if ($pivotrow !== $column) {
                [$matrix[$column], $matrix[$pivotrow]] = [$matrix[$pivotrow], $matrix[$column]];
                $determinant = Complex::negative($determinant);
            }
            $pivot = $matrix[$column][$column];
            $determinant = Complex::mult($determinant, $pivot);
            for ($row = $column + 1; $row < $size; $row++) {
                $factor = Complex::div($matrix[$row][$column], $pivot);
                for ($j = $column + 1; $j < $size; $j++) {
                    $matrix[$row][$j] = Complex::sub($matrix[$row][$j], Complex::mult($factor, $matrix[$column][$j]));
                }
            }
        }
        return $determinant;
    }
    /**
     * Compute the cross product of two three-dimensional vectors.
     * @param mixed $x Row vector, one-row matrix or one-column matrix.
     * @param mixed $y Row vector, one-row matrix or one-column matrix.
     * @return Complex[] The result as a flat row vector.
     */
    public static function vec_cross($x, $y): array {
        $vectors = [];
        foreach ([$x, $y] as $value) {
            if (!is_array($value) || !array_is_list($value)) {
                throw new InvalidArgumentException('vec.cross requires two vectors with three elements.');
            }
            if (count($value) === 1 && is_array($value[0]) && array_is_list($value[0])) {
                $value = $value[0];
            } else if (count($value) === 3 && is_array($value[0])) {
                foreach ($value as $row) {
                    if (!is_array($row) || !array_is_list($row) || count($row) !== 1) {
                        throw new InvalidArgumentException('vec.cross requires two vectors with three elements.');
                    }
                }
                $value = array_column($value, 0);
            }
            if (count($value) !== 3) {
                throw new InvalidArgumentException('vec.cross requires two vectors with three elements.');
            }
            $vector = [];
            foreach ($value as $cell) {
                if (is_int($cell) || is_float($cell)) {
                    $cell = Complex::create($cell, 0);
                }
                if (!($cell instanceof Complex) || !is_finite($cell->getreal()) || !is_finite($cell->getim())) {
                    throw new InvalidArgumentException('vec.cross requires finite real or complex vector elements.');
                }
                $vector[] = $cell;
            }
            $vectors[] = $vector;
        }
        [$a, $b] = $vectors;
        return [
            Complex::sub(Complex::mult($a[1], $b[2]), Complex::mult($a[2], $b[1])),
            Complex::sub(Complex::mult($a[2], $b[0]), Complex::mult($a[0], $b[2])),
            Complex::sub(Complex::mult($a[0], $b[1]), Complex::mult($a[1], $b[0])),
        ];
    }

    /**
     * vec.dot(a, b) returns the dot product of two vectors.
     *
     * For matrices, it returns the sum of element-wise products.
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
            // ArrayA is a vector.
            $matrixa[] = $arra;
        } else {
            $matrixa = $arra;
        }
        if (array_keys($arrb) === range(0, count($arrb) - 1) && !is_array($arrb[0])) {
            // ArrayB is a vector.
            $matrixb[] = $arrb;
        } else {
            $matrixb = $arrb;
        }
        // Validate dimensions.
        $rowsa = count($matrixa);
        $colsa = count($matrixa[0]);
        $rowsb = count($matrixb);
        $colsb = count($matrixb[0]);
        if ($colsa !== $rowsb) {
            throw new RuntimeException("dot() dimensiones incompatibles: ({$rowsa}x{$colsa}) · ({$rowsb}x{$colsb})");
        }
                // Compute product.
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
                // If result is 1x1, return single number.
        if (count($result) === 1 && count($result[0]) === 1) {
            return $result[0][0];
        }
        return $result;
    }
    /**
     * vec.flip(a) and vec.transpose(a) transpose a vector or matrix.
     *
     * A vector is converted to a single-column matrix.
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
            // Array is a vector.
            $matrix[] = $arr;
        } else {
            $matrix = $arr;
        }

        return self::transposeMatrix($matrix);
    }

    /**
     * Select matrix cells by zero-based row and column index lists.
     * A vector is treated as a one-row matrix, as in vec.dot and vec.transpose.
     * A single selected row returns a vector; columns retain their matrix shape.
     * Use '*' for every row or column; omitted arguments default to '*'.
     */
    public static function vec_select($data, $rows = '*', $cols = '*'): array {
        if (!is_array($data)) {
            throw new InvalidArgumentException('vec.select espera una matriz o un vector.');
        }
        if ($data === []) {
            self::selectindices($rows, 0, 'rows');
            self::selectindices($cols, 0, 'cols');
            return [];
        }
        $isvector = !is_array(reset($data));
        $matrix = $isvector ? [array_values($data)] : array_values($data);
        $width = null;
        foreach ($matrix as $row) {
            if ($isvector) {
                foreach ($row as $cell) {
                    if (is_array($cell)) {
                        throw new InvalidArgumentException('vec.select espera un vector o una matriz rectangular.');
                    }
                }
            } else if (!is_array($row) || !array_is_list($row)) {
                throw new InvalidArgumentException('vec.select espera un vector o una matriz rectangular.');
            }
            if ($width !== null && count($row) !== $width) {
                throw new InvalidArgumentException('vec.select espera una matriz rectangular.');
            }
            $width = count($row);
        }
        $selectedrows = self::selectindices($rows, count($matrix), 'rows');
        $selectedcols = self::selectindices($cols, $width, 'cols');
        $result = [];
        foreach ($selectedrows as $i) {
            $selectedrow = [];
            foreach ($selectedcols as $j) {
                $selectedrow[] = $matrix[$i][$j];
            }
            $result[] = $selectedrow;
        }
        if (count($selectedrows) === 1) {
            return $result[0];
        }
        return $result;
    }

    /**
     * Handles select indices.
     *
     * Validate and retain the order of a list of indices.
     */
    private static function selectindices($indices, int $size, string $axis): array {
        if ($indices === '*') {
            return $size ? range(0, $size - 1) : [];
        }
        if (!is_array($indices) || !array_is_list($indices)) {
            throw new InvalidArgumentException("Los índices $axis de vec.select deben ser un array o '*'.");
        }
        $result = [];
        foreach ($indices as $index) {
            if (!($index instanceof Complex) && !is_int($index) && !is_float($index)) {
                throw new InvalidArgumentException("Los índices $axis de vec.select deben ser enteros.");
            }
            try {
                $number = JPScripter::tonumber($index);
            } catch (Complex_Exception $e) {
                throw new InvalidArgumentException("Los índices $axis de vec.select deben ser enteros reales.", 0, $e);
            }
            if (
                !is_numeric($number) || !is_finite((float)$number) || $number < 0 ||
                    $number > PHP_INT_MAX || (float)$number !== (float)(int)$number || $number >= $size
            ) {
                throw new OutOfRangeException("Índice $axis fuera de rango en vec.select.");
            }
            $result[] = (int)$number;
        }
        return $result;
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
     * Generates numbers from start to end (exclusive) with the given step.
     *
     * A zero step is treated as one. One argument supplies the end and uses zero as the start.
     */
    public static function range($start = 0, $end = null, $step = null) {
        foreach (['inicio' => $start, 'fin' => $end, 'paso' => $step] as $name => $value) {
            // A null end/step means the optional argument was omitted.
            if ($value === null) {
                continue;
            }
            if (is_array($value) || (!is_numeric($value) && !($value instanceof Complex) && !is_bool($value))) {
                $type = get_debug_type($value);
                throw new TypeError("range() espera un número escalar para {$name}; se recibió {$type}.");
            }
        }
        $start = JPScripter::tonumber($start);
        if ($end === null) {
            $end = $start;
        }
        $end = JPScripter::tonumber($end);
        if ($step !== null) {
            $step = JPScripter::tonumber($step);
        }
        if ($step === null || $step == 0) {
            if ($start > $end) {
                $step = -1;
            } else {
                $step = 1;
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
        return JPScripter::tostring($value);
    }
    /**
     * Cast to number (complex).
     */
    public static function to_number($value) {
        return JPScripter::tonumber($value);
    }
    /**
     * Minimum of arguments.
     */
    public static function min(...$args) {
        $args = JPScripter::tonumber($args);
        return min(...$args);
    }
    /**
     * Maximum of arguments.
     */
    public static function max(...$args) {
        $args = JPScripter::tonumber($args);
        return max(...$args);
    }
    /**
     * Round number or array of numbers to given precision (number of decimal places).
     * If precision is not given, round to nearest integer. If argument is an array, round each element.
     * @param mixed $args
     */
    public static function round($num, $precision = 0) {
        $precision = isset($precision) ? JPScripter::tointeger($precision, 'round: precisión') : 0;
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
