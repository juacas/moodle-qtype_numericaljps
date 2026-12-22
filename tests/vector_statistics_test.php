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

use qtype_numericaljps\jpscript\BuiltinFunctions;
use qtype_numericaljps\jpscript\Complex;
use qtype_numericaljps\jpscript\JPScripterInterpreter;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

#[\PHPUnit\Framework\Attributes\CoversClass(BuiltinFunctions::class)]
/**
 *  Statistics over numeric series exposed in the JPScript vec namespace.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\jpscript\BuiltinFunctions
 */
final class vector_statistics_test extends \basic_testcase {
    /**
     * Verify statistics return complex values and use population defaults.
     *
     * This test exercises the vector statistics built-ins with real, Complex, empty and nested inputs using the
     * concrete fixture values below.
     * Its assertions protect against statistical defaults and input validation diverging between PHP and JPScript.
     */
    public function test_statistics_return_complex_values_and_use_population_defaults(): void {
        $script = 'values = [1, 2, 3, 4]; mean = vec.mean(values); median = vec.median(values); '
            . 'variance = vec.variance(values); stddev = vec.stddev(values); '
            . 'samplevariance = vec.variance(values, true); samplestddev = vec.stddev(values, true); '
            . 'minimum = vec.min(values); maximum = vec.max(values);';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => []]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        foreach (['mean', 'median', 'variance', 'stddev', 'samplevariance', 'samplestddev', 'minimum', 'maximum'] as $name) {
            $this->assertInstanceOf(Complex::class, $result->vars[$name]);
        }
        $this->assertSame(2.5, $result->vars['mean']->tonumber());
        $this->assertSame(2.5, $result->vars['median']->tonumber());
        $this->assertSame(1.25, $result->vars['variance']->tonumber());
        $this->assertEqualsWithDelta(sqrt(1.25), $result->vars['stddev']->tonumber(), 1e-12);
        $this->assertSame(5 / 3, $result->vars['samplevariance']->tonumber());
        $this->assertEqualsWithDelta(sqrt(5 / 3), $result->vars['samplestddev']->tonumber(), 1e-12);
        $this->assertSame(1.0, $result->vars['minimum']->tonumber());
        $this->assertSame(4.0, $result->vars['maximum']->tonumber());
    }

    /**
     * Verify statistics reject empty complex and nested series.
     *
     * This test exercises the vector statistics built-ins with real, Complex, empty and nested inputs using the
     * concrete fixture values below.
     * Its assertions protect against statistical defaults and input validation diverging between PHP and JPScript.
     */
    public function test_statistics_reject_empty_complex_and_nested_series(): void {
        $cases = [
            ['script' => 'v = vec.mean([]);', 'message' => 'serie no vacía'],
            ['script' => 'v = vec.median([[1, 2]]);', 'message' => 'elemento 0 no válido'],
            ['script' => 'v = vec.stddev([1+2i]);', 'message' => 'non-zero imaginary part'],
            ['script' => 'v = vec.variance([1], true);', 'message' => 'al menos dos valores'],
        ];
        foreach ($cases as $case) {
            $result = (new JPScripterInterpreter($case['script']))->runscript((object)['vars' => []]);
            $this->assertTrue($result->terminated, $case['script']);
            $this->assertStringContainsString($case['message'], $result->error, $case['script']);
        }
    }
}
