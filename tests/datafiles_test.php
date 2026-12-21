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
use qtype_numericaljps\jpscript\JPScriptDataFiles;
use qtype_numericaljps\jpscript\JPScripterInterpreter;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/DataFiles.php');
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

#[\PHPUnit\Framework\Attributes\CoversClass(JPScriptDataFiles::class)]
/**
 * Data files tests.
 *
 * @copyright 2026 Juan Pablo de Castro
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\jpscript\JPScriptDataFiles
 */
final class datafiles_test extends \advanced_testcase {
    /**
     * Verify CSV and JSON data can be loaded and extracted.
     *
     * This test exercises CSV and JSON attachment validation, loading and extraction built-ins using the concrete
     * fixture values below.
     * Its assertions protect against attached data being corrupted, accepted unsafely or lost during serialization.
     */
    public function test_csv_and_json_data_can_be_loaded_and_extracted(): void {
        $files = [
            'points.csv' => [
                'format' => 'csv',
                'content' => "x,y\n\"1,2\",\"first\npoint\"\n3,second\n",
            ],
            'semicolon.csv' => [
                'format' => 'csv',
                'content' => "\"x,y\";value\nfirst;2\n",
            ],
            'people.json' => [
                'format' => 'json',
                'content' => '[{"profile":{"city":"Madrid"}},{"profile":{"city":"Lugo"}}]',
            ],
        ];
        JPScriptDataFiles::validate($files);
        $matrix = JPScriptDataFiles::load($files, 'points.csv', true);
        $this->assertSame([['1,2', "first\npoint"], ['3', 'second']], $matrix);
        $this->assertSame(['1,2', '3'], JPScriptDataFiles::column($matrix, 0));
        $this->assertSame([['first', '2']], JPScriptDataFiles::load($files, 'semicolon.csv', true));
        $people = JPScriptDataFiles::load($files, 'people.json');
        $this->assertSame(['Madrid', 'Lugo'], JPScriptDataFiles::attribute($people, 'profile.city'));
    }

    /**
     * Verify missing column reports the row.
     *
     * This test exercises CSV and JSON attachment validation, loading and extraction built-ins using the concrete
     * fixture values below.
     * Its assertions protect against attached data being corrupted, accepted unsafely or lost during serialization.
     */
    public function test_missing_column_reports_the_row(): void {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('fila 1');
        JPScriptDataFiles::column([['a', 'b'], ['c']], 1);
    }

    /**
     * Verify direct loads extract numeric CSV and JSON attribute.
     *
     * This test exercises CSV and JSON attachment validation, loading and extraction built-ins using the concrete
     * fixture values below.
     * Its assertions protect against attached data being corrupted, accepted unsafely or lost during serialization.
     */
    public function test_direct_loads_extract_numeric_csv_and_json_attribute(): void {
        $files = [
            'numbers.csv' => ['format' => 'csv', 'content' => "name,value\na,1.5\nb,-2e1\n"],
            'people.json' => ['format' => 'json', 'content' => '[{"profile":{"city":"Madrid"}}]'],
        ];
        $this->assertSame([1.5, -20.0], JPScriptDataFiles::loadnumber($files, 'numbers.csv', 2, true));
        $this->assertSame(['Madrid'], JPScriptDataFiles::loadattribute($files, 'people.json', 'profile.city'));

        $script = 'values = data.loadNumber("numbers.csv", 2, true); '
            . 'cities = data.loadAttribute("people.json", "profile.city");';
        $result = (new JPScripterInterpreter($script))->runscript((object)['vars' => [], 'files' => $files]);
        $this->assertFalse($result->terminated);
        $this->assertEquals([1.5, -20.0], array_map(
            static fn(Complex $value) => $value->tonumber(),
            $result->vars['values']
        ));
        $this->assertSame(['Madrid'], $result->vars['cities']);
    }

    /**
     * Verify invalid JSON and oversized files are rejected.
     *
     * This test exercises CSV and JSON attachment validation, loading and extraction built-ins using the concrete
     * fixture values below.
     * Its assertions protect against attached data being corrupted, accepted unsafely or lost during serialization.
     */
    public function test_invalid_json_and_oversized_files_are_rejected(): void {
        try {
            JPScriptDataFiles::validate(['bad.json' => ['format' => 'json', 'content' => '{']]);
            $this->fail('Expected invalid JSON to be rejected.');
        } catch (\JsonException $expected) {
            $this->assertNotEmpty($expected->getMessage());
        }
        $this->expectException(\InvalidArgumentException::class);
        JPScriptDataFiles::validate([
            'large.csv' => ['format' => 'csv', 'content' => str_repeat('x', 262145)],
        ]);
    }

    /**
     * Verify context files survive serialization.
     *
     * This test exercises CSV and JSON attachment validation, loading and extraction built-ins using the concrete
     * fixture values below.
     * Its assertions protect against attached data being corrupted, accepted unsafely or lost during serialization.
     */
    public function test_context_files_survive_serialization(): void {
        $ctx = new jpscontext();
        $ctx->files = ['data.csv' => ['format' => 'csv', 'content' => "x\n1\n"]];
        $copy = jpscontext::from_json($ctx->to_json());
        $this->assertSame($ctx->files, $copy->files);
        $this->assertSame([], jpscontext::from_json('{}')->files);
    }

    /**
     * Verify script reads attached data.
     *
     * This test exercises CSV and JSON attachment validation, loading and extraction built-ins using the concrete
     * fixture values below.
     * Its assertions protect against attached data being corrupted, accepted unsafely or lost during serialization.
     */
    public function test_script_reads_attached_data(): void {
        $script = 'rows = data.load("table.csv", true); values = data.column(rows, 1); '
            . 'people = data.load("people.json"); names = data.attribute(people, "name");';
        $context = (object)[
            'vars' => [],
            'files' => [
                'table.csv' => ['format' => 'csv', 'content' => "label,value\na,10\nb,20\n"],
                'people.json' => ['format' => 'json', 'content' => '[{"name":"Ana"},{"name":"Luis"}]'],
            ],
        ];
        $result = (new JPScripterInterpreter($script))->runscript($context);
        $this->assertFalse($result->terminated);
        $this->assertSame(['10', '20'], $result->vars['values']);
        $this->assertSame(['Ana', 'Luis'], $result->vars['names']);
    }
}
