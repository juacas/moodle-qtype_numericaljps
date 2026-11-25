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
 * Unit tests for the numericaljps questions answers processor.
 *
 * @package    qtype_numericaljps
 * @category   test
 * @copyright  2008 The Open University
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace qtype_numericaljps;

use qtype_numericaljps_answer_processor;

#[\PHPUnit\Framework\Attributes\CoversClass(\qtype_numericaljps_answer_processor::class)]
/**
 * Unit test for the numericaljps questions answers processor.
 *
 * @package    qtype_numericaljps
 * @category   test
 * @copyright  2008 The Open University
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @covers \qtype_numericaljps_answer_processor
 */
final class answerprocessor_test extends \advanced_testcase {
    /**
     * Test setup.
     */
    public function setUp(): void {
        global $CFG;

        require_once("{$CFG->dirroot}/question/type/numericaljps/questiontype.php");
        parent::setUp();
    }

    /**
     * Verify locale-aware parsing of raw numerical responses.
     *
     * The provider covers signs, decimal and grouping separators, exponents,
     * non-numeric text and values that contain units. Each case must split into
     * the normalized numeric text and the unconsumed remainder expected by grading.
     *
     * @param array $expected Expected normalized response components.
     * @param mixed $args Raw response and parsing options supplied by the provider.
     * @dataProvider parse_response_provider
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('parse_response_provider')]
    public function test_parse_response(array $expected, $args): void {
        $ap = new qtype_numericaljps_answer_processor([
            'm' => 1,
            'cm' => 100,
        ], false, '.', ',');

        $rc = new \ReflectionClass($ap);
        $rcm = $rc->getMethod('parse_response');

        $this->assertEquals($expected, $rcm->invoke($ap, $args));
    }

    /**
     * Data provider for the parse_response function.
     *
     * @return array
     */
    public static function parse_response_provider(): array {
        return [
            [['3', '142', '', ''], '3.142'],
            [['', '2', '', ''], '.2'],
            [['1', '', '', ''], '1.'],
            [['1', '0', '', ''], '1.0'],
            [['-1', '', '', ''], '-1.'],
            [['+1', '0', '', ''], '+1.0'],

            [['1', '', '4', ''], '1e4'],
            [['3', '142', '-4', ''], '3.142E-4'],
            [['', '2', '+2', ''], '.2e+2'],
            [['1', '', '-1', ''], '1.e-1'],
            [['1', '0', '0', ''], '1.0e0'],

            [['3', '', '8', ''], '3x10^8'],
            [['3', '', '8', ''], '3×10^8'],
            [['3', '0', '8', ''], '3.0*10^8'],
            [['3', '00', '-8', ''], '3.00x10**-8'],
            [['0', '001', '7', ''], '0.001×10**7'],

            [['1', '', '', 'm'], '1m'],
            [['3', '142', '', 'm'], '3.142 m'],
            [['', '2', '', 'm'], '.2m'],
            [['1', '', '', 'cm'], '1.cm'],
            [['1', '0', '', 'cm'], '1.0   cm'],
            [['-1', '', '', 'm'], '-1.m'],
            [['+1', '0', '', 'cm'], '+1.0cm'],

            [['1', '', '4', 'm'], '1e4 m'],
            [['3', '142', '-4', 'cm'], '3.142E-4  cm'],
            [['', '2', '+2', 'm'], '.2e+2m'],
            [['1', '', '-1', 'm'], '1.e-1 m'],
            [['1', '0', '0', 'cm'], '1.0e0cm'],

            [['1000000', '', '', ''], '1,000,000'],
            [['1000', '00', '', 'm'], '1,000.00 m'],

            [[null, null, null, null], 'frog'],
            [['3', '', '', 'frogs'], '3 frogs'],
            [[null, null, null, null], '. m'],
            [[null, null, null, null], '.e8 m'],
            [[null, null, null, null], ','],
        ];
    }

    /**
     * Call apply_units and verify the value and units returned.
     *
     * @param int|float $exectedval
     * @param null|string $expectedunit
     * @param int|float $expectedmultiplier
     * @param qtype_numericaljps_answer_processor $ap
     * @param null|int|float $input
     * @param null|string $separateunit
     */
    protected function verify_value_and_unit(
        $exectedval,
        $expectedunit,
        $expectedmultiplier,
        qtype_numericaljps_answer_processor $ap,
        $input,
        $separateunit = null
    ): void {
        [$val, $unit, $multiplier] = $ap->apply_units($input, $separateunit);
        if (is_null($exectedval)) {
            $this->assertNull($val);
        } else {
            $this->assertEqualsWithDelta($exectedval, $val, 0.0001);
        }
        $this->assertEquals($expectedunit, $unit);
        if (is_null($expectedmultiplier)) {
            $this->assertNull($multiplier);
        } else {
            $this->assertEqualsWithDelta($expectedmultiplier, $multiplier, 0.0001);
        }
    }

    /**
     * Verify separation and normalization of values entered without configured units.
     *
     * Provider cases cover empty input, localized decimals, scientific notation and
     * trailing text. The processor must return the normalized numeric portion, any
     * residual unit text and a null multiplier when no known unit can be applied.
     *
     * @param mixed $expectedvalue
     * @param string|null $expectedunit
     * @param float|int|null $expectedmultiplier
     * @param string|null $input
     * @dataProvider apply_units_provider
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('apply_units_provider')]
    public function test_apply_units(
        $expectedvalue,
        $expectedunit,
        $expectedmultiplier,
        $input
    ): void {
        $ap = new qtype_numericaljps_answer_processor(
            [
                'm/s' => 1,
                'c' => 3.3356409519815E-9,
                'mph' => 2.2369362920544,
            ],
            false,
            '.',
            ','
        );

        $this->verify_value_and_unit(
            $expectedvalue,
            $expectedunit,
            $expectedmultiplier,
            $ap,
            $input
        );
    }

    /**
     * Data provider for apply_units tests.
     *
     * @return array
     */
    public static function apply_units_provider(): array {
        return [
            [3e8, 'm/s', 1, '3x10^8 m/s'],
            [3e8, '', null, '3x10^8'],
            [1, 'c', 299792458, '1c'],
            [1, 'mph', 0.44704, '0001.000 mph'],

            [1, 'frogs', null, '1 frogs'],
            [null, null, null, '. m/s'],
            [null, null, null, null],
            [null, null, null, ''],
            [null, null, null, '    '],
        ];
    }

    /**
     * Verify that answer placeholders retain their complete path and letter case.
     *
     * Object paths are resolved later against JPScript output. Unit parsing must
     * therefore leave a marker such as `[Object.Value]` intact rather than treating
     * part of it as a unit or normalizing its identifier.
     */
    public function test_apply_units_preserves_placeholder_paths(): void {
        $ap = new qtype_numericaljps_answer_processor([], false, '.', ',');
        foreach (['[result]', '[param.m]', '[param.tolerances.0]', '[param.E3]'] as $placeholder) {
            $this->assertSame([$placeholder, '', null], $ap->apply_units($placeholder));
        }
    }

    /**
     * Verify parsing and conversion when several units are configured.
     *
     * The cases exercise attached and spaced unit names, prefixes and multipliers.
     * They ensure that the processor identifies only configured units and returns
     * the multiplier used later to compare the response with the canonical answer.
     *
     * @param mixed $expectedvalue
     * @param string|null $expectedunit
     * @param float|int|null $expectedmultiplier
     * @param string|null $input
     * @param string $units
     * @dataProvider apply_units_provider_with_units
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('apply_units_provider_with_units')]
    public function test_apply_units_with_unit(
        $expectedvalue,
        $expectedunit,
        $expectedmultiplier,
        $input,
        $units
    ): void {
        $ap = new qtype_numericaljps_answer_processor(
            [
                'm/s' => 1,
                'c' => 3.3356409519815E-9,
                'mph' => 2.2369362920544,
            ],
            false,
            '.',
            ','
        );

        $this->verify_value_and_unit(
            $expectedvalue,
            $expectedunit,
            $expectedmultiplier,
            $ap,
            $input,
            $units
        );
    }

    /**
     * Data provider for apply_units with different units.
     *
     * @return array
     */
    public static function apply_units_provider_with_units(): array {
        return [
            [3e8, 'm/s', 1, '3x10^8', 'm/s'],
            [3e8, '', null, '3x10^8', ''],
            [1, 'c', 299792458, '1', 'c'],
            [1, 'mph', 0.44704, '0001.000', 'mph'],

            [1, 'frogs', null, '1', 'frogs'],
            [null, null, null, '.', 'm/s'],
        ];
    }

    /**
     * Verify unit parsing with European decimal and grouping separators.
     *
     * Values written with a comma decimal separator and period grouping must be
     * normalized without confusing punctuation with a unit. Unknown text remains
     * available for validation instead of being silently discarded.
     *
     * @param array $expected
     * @param string $params
     * @dataProvider euro_provider
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('euro_provider')]
    public function test_euro_style(array $expected, string $params): void {
        $ap = new qtype_numericaljps_answer_processor([], false, ',', ' ');
        $this->assertEquals($expected, $ap->apply_units($params));
    }

    /**
     * Data provider for apply_units with euro float separators.
     *
     * return array
     */
    public static function euro_provider(): array {
        return [
            [[-1000, '', null], '-1 000'],
            [[3.14159, '', null], '3,14159'],
        ];
    }

    /**
     * Verify percentage parsing and conversion to the configured multiplier.
     *
     * Ordinary and scientific-notation percentages must receive multiplier `0.01`,
     * while a value without `%` remains unitless. This protects the distinction
     * between the displayed percentage and the canonical numeric answer.
     *
     * @param array $expected
     * @param string $params
     * @dataProvider percent_provider
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('percent_provider')]
    public function test_percent(array $expected, string $params): void {
        $ap = new qtype_numericaljps_answer_processor(['%' => 100], false, '.', ',');
        $this->assertEquals($expected, $ap->apply_units($params));
    }

    /**
     * Data provider for apply_units with percentages.
     *
     * @return array
     */
    public static function percent_provider(): array {
        return [
            [['3', '%', 0.01], '3%'],
            [['1e-6', '%', 0.01], '1e-6 %'],
            [['100', '', null], '100'],
        ];
    }

    /**
     * Parse currency-prefixed responses into value, unit and multiplier.
     *
     * Each data-provider row verifies how a left-side unit configuration handles
     * grouping separators, decimal digits, a trailing decimal separator, a
     * missing unit and an unknown prefix. Recognized `$` and `£` prefixes have
     * multiplier 1; unknown or absent units return a null multiplier.
     *
     * @param array $expected Expected `[numeric text, unit text, multiplier]` tuple.
     * @param string $params Raw response entered by the student.
     * @dataProvider currency_provider
     */
    #[\PHPUnit\Framework\Attributes\DataProvider('currency_provider')]
    public function test_currency(array $expected, string $params): void {
        $ap = new qtype_numericaljps_answer_processor([
            '$' => 1,
            '£' => 1,
        ], true, '.', ',');
        $this->assertEquals($expected, $ap->apply_units($params));
    }

    /**
     * Verify that unit parsing preserves a Complex numeric value.
     *
     * This test exercises the numerical answer processor and its unit parser using the concrete fixture values below.
     * Its assertions protect against normalization of student-entered values and units changing unexpectedly.
     */
    public function test_apply_units_complex_value_and_unit(): void {
        $ap = new qtype_numericaljps_answer_processor(['m' => 1], false, '.', ',');

        $this->assertSame(['3+4i', 'm', 1], $ap->apply_units('3+4i m'));
    }

    /**
     * Supply representative left-side currency responses for unit parsing.
     *
     * @return array<string, array{0: array{0: string, 1: string, 2: int|null}, 1: string}>
     *     Expected parse tuple and raw response for each case.
     */
    public static function currency_provider(): array {
        return [
            'grouped pounds' => [['1234.56', '£', 1], '£1,234.56'],
            'whole dollars' => [['100', '$', 1], '$100'],
            'trailing decimal separator' => [['100', '$', 1], '$100.'],
            'decimal dollars' => [['100.00', '$', 1], '$100.00'],
            'missing currency' => [['100', '', null], '100'],
            'unknown prefix' => [['100', 'frog', null], 'frog 100'],
        ];
    }
}
