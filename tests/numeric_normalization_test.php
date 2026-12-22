<?php
// This file is part of Moodle - https://moodle.org/.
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

namespace qtype_numericaljps;

use qtype_numericaljps\jpscript\Complex;
use qtype_numericaljps\jpscript\JPScripter;
use qtype_numericaljps\jpscript\JPScripterInterpreter;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

#[\PHPUnit\Framework\Attributes\CoversClass(\qtype_numericaljps_answer_processor::class)]
/**
 *  Tests numeric conversion at the PHP/JPScript boundaries.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps_answer_processor
 */
final class numeric_normalization_test extends \basic_testcase {
    /**
     * Verify nested inputs work in scalar and vector operations.
     *
     * This test exercises conversion between PHP scalars, Complex values and nested JPScript results using the
     * concrete fixture values below.
     * Its assertions protect against numeric types being truncated, wrapped inconsistently or accepted when non-real.
     */
    public function test_nested_inputs_work_in_scalar_and_vector_operations(): void {
        $complex = Complex::create(2, 3);
        $inputs = [
            'integer' => 2,
            'decimal' => 1.5,
            'matrix' => [[1, 2.5], [3, 4]],
            'object' => ['value' => 4, 'text' => '12', 'enabled' => false, 'empty' => null],
            'complex' => $complex,
        ];
        $script = 'total = integer + decimal; sum = vec.sum(matrix); '
            . 'product = vec.dot(matrix, [[1], [2]]); value = -object.value; '
            . 'func identity(value) { return value; } copy = identity(matrix);';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => $inputs]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertSame(3.5, $result->vars['total']->tonumber());
        $this->assertSame(10.5, $result->vars['sum']->tonumber());
        $this->assertSame([[6.0], [11.0]], JPScripter::tonumber($result->vars['product']));
        $this->assertSame(-4.0, $result->vars['value']->tonumber());
        $this->assertSame($complex, $result->vars['complex']);
        $this->assertSame('12', $result->vars['object']['text']);
        $this->assertFalse($result->vars['object']['enabled']);
        $this->assertNull($result->vars['object']['empty']);
        $this->assertInstanceOf(Complex::class, $result->vars['copy'][0][1]);
        $this->assertSame([[1, 2.5], [3, 4]], $inputs['matrix']);
    }

    /**
     * Verify CSV JSON and function arrays return complex numbers.
     *
     * This test exercises conversion between PHP scalars, Complex values and nested JPScript results using the
     * concrete fixture values below.
     * Its assertions protect against numeric types being truncated, wrapped inconsistently or accepted when non-real.
     */
    public function test_csv_json_and_function_arrays_return_complex_numbers(): void {
        $files = [
            'samples.csv' => ['format' => 'csv', 'content' => "label,value\na,1.5\nb,2.5\n"],
            'samples.json' => ['format' => 'json', 'content' => '[{"value":1.5},{"value":2.5}]'],
        ];
        $script = 'datos = data.loadNumber("samples.csv", 2, true); '
            . 'var count = vec.size(datos)[1]; x = range(1, count); mean = vec.sum(datos)/count; '
            . 'rounded = round(datos); sum = vec.sum(rounded); '
            . 'json = data.load("samples.json"); values = data.attribute(json, "value"); '
            . 'jsonsum = vec.sum(values); dimensions = vec.size(datos);';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => [], 'files' => $files]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertInstanceOf(Complex::class, $result->vars['datos'][0]);
        $this->assertInstanceOf(Complex::class, $result->vars['json'][0]['value']);
        $this->assertInstanceOf(Complex::class, $result->vars['dimensions'][1]);
        $this->assertSame(2.0, $result->vars['mean']->tonumber());
        $this->assertSame(4.0, $result->vars['jsonsum']->tonumber());
        $this->assertSame([1.0, 2.0], JPScripter::tonumber($result->vars['x']));
        $this->assertArrayNotHasKey('count', $result->vars);
    }

    /**
     * Verify increments and zero keep numeric semantics.
     *
     * This test exercises conversion between PHP scalars, Complex values and nested JPScript results using the
     * concrete fixture values below.
     * Its assertions protect against numeric types being truncated, wrapped inconsistently or accepted when non-real.
     */
    public function test_increments_and_zero_keep_numeric_semantics(): void {
        $script = 'counter++; counter--; previous = counter++; next = ++counter; '
            . 'negative = --counter; counter--; total = vec.sum([counter, previous, next, negative]); '
            . 'zero = !counter; nonzero = !imaginary; unchanged = false; '
            . 'if (counter) { unchanged = true; }';
        $result = (new JPScripterInterpreter($script))->runscript((object)[
            'vars' => ['counter' => 0, 'imaginary' => Complex::create(0, 1)],
        ]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertSame(0.0, $result->vars['counter']->tonumber());
        $this->assertSame(3.0, $result->vars['total']->tonumber());
        $this->assertTrue($result->vars['zero']);
        $this->assertFalse($result->vars['nonzero']);
        $this->assertFalse($result->vars['unchanged']);
    }

    /**
     * Verify PHP integer and float parameters accept runtime numbers.
     *
     * This test exercises conversion between PHP scalars, Complex values and nested JPScript results using the
     * concrete fixture values below.
     * Its assertions protect against numeric types being truncated, wrapped inconsistently or accepted when non-real.
     */
    public function test_php_integer_and_float_parameters_accept_runtime_numbers(): void {
        $script = 'quotient = intdiv(integer, 2); sine = math.sin(decimal); '
            . 'text = str.repeat("x", 2); seedRandom(integer); dice = random(1, 1); '
            . 'isnumber = str.is_numeric(integer); parsed = str.intval(integer); '
            . 'nativefloat = str.floatval(decimal); roundeddown = floor(2.9); explicit = str.intval(2.9);';
        $result = (new JPScripterInterpreter($script))->runscript((object)[
            'vars' => ['integer' => 7, 'decimal' => 0.5],
        ]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertSame(3.0, $result->vars['quotient']->tonumber());
        $this->assertSame(sin(0.5), $result->vars['sine']->tonumber());
        $this->assertSame('xx', $result->vars['text']);
        $this->assertSame(1.0, $result->vars['dice']->tonumber());
        $this->assertTrue($result->vars['isnumber']);
        $this->assertSame(7.0, $result->vars['parsed']->tonumber());
        $this->assertSame(0.5, $result->vars['nativefloat']->tonumber());
        $this->assertSame(2.0, $result->vars['roundeddown']->tonumber());
        $this->assertSame(2.0, $result->vars['explicit']->tonumber());
    }

    /**
     * Verify non real values are rejected by real PHP functions.
     *
     * This test exercises conversion between PHP scalars, Complex values and nested JPScript results using the
     * concrete fixture values below.
     * Its assertions protect against numeric types being truncated, wrapped inconsistently or accepted when non-real.
     */
    public function test_non_real_values_are_rejected_by_real_php_functions(): void {
        $result = (new JPScripterInterpreter('value = math.sin(1+2i);'))->runscript((object)['vars' => []]);

        $this->assertTrue($result->terminated);
        $this->assertStringContainsString('non-zero imaginary part', $result->error);
    }

    /**
     * Verify integer parameters reject nonintegral values without truncation.
     *
     * This test exercises conversion between PHP scalars, Complex values and nested JPScript results using the
     * concrete fixture values below.
     * Its assertions protect against numeric types being truncated, wrapped inconsistently or accepted when non-real.
     */
    public function test_integer_parameters_reject_nonintegral_values_without_truncation(): void {
        $cases = [
            'intdiv(226,15.9)', 'math.intdiv(7,2.5)', 'intdiv(7,1i)', 'intdiv(null,2)',
            'str.repeat("x",2.9)', 'str.substr("abc",1.5)', 'str.number_format(1,1.5)',
            'str.chunk_split("abc",1.5)', 'round(1.23,1.5)', 'seedRandom(1.5)',
            'math.toBaseString(2.5,2)', 'math.toBaseString(2,2.5)', 'math.toBaseString(2,2,1.5)',
            'math.parseBaseInt("10",2.5)', 'bp(1.5)',
        ];
        foreach ($cases as $expression) {
            $result = (new JPScripterInterpreter('value = ' . $expression . ';'))
                ->runscript((object)['vars' => []]);
            $this->assertTrue($result->terminated, $expression);
            $this->assertStringContainsString('entero', $result->error, $expression);
        }
    }

    /**
     * Verify array range bound reports a type error.
     *
     * This test exercises conversion between PHP scalars, Complex values and nested JPScript results using the
     * concrete fixture values below.
     * Its assertions protect against numeric types being truncated, wrapped inconsistently or accepted when non-real.
     */
    public function test_array_range_bound_reports_a_type_error(): void {
        $result = (new JPScripterInterpreter('x = range(1, [1,462]);'))->runscript((object)['vars' => []]);

        $this->assertTrue($result->terminated);
        $this->assertStringContainsString('número escalar para fin', $result->error);
        $this->assertStringContainsString('array', $result->error);
    }
}
