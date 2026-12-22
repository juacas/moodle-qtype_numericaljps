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

use qtype_numericaljps\jpscript\JPScriptDefaultFunctionPackages;
use qtype_numericaljps\jpscript\JPScriptFunctionRegistry;
use qtype_numericaljps\jpscript\JPScripterInterpreter;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/FunctionPackages/LanguageStrings.php');

#[\PHPUnit\Framework\Attributes\CoversClass(JPScriptFunctionRegistry::class)]
/**
 *  Tests the function metadata used by IDE autocomplete.
 *
 * @copyright 2026 Juan Pablo de Castro
 *
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @package qtype_numericaljps
 * @covers \qtype_numericaljps\jpscript\JPScriptFunctionRegistry
 */
final class function_help_test extends \advanced_testcase {
    /**
     * Verify help covers available functions.
     *
     * This test exercises the function registry, localized help catalogues and generated website reference using the
     * concrete fixture values below.
     * Its assertions protect against public built-ins being undocumented or differently named across languages.
     */
    public function test_help_covers_available_functions(): void {
        $result = (new JPScripterInterpreter('names = info("functions"); help = info("functionHelp");'))
            ->runscript((object)['vars' => []]);

        $this->assertFalse($result->terminated);
        $this->assertEqualsCanonicalizing($result->vars['names'], array_keys($result->vars['help']));
        foreach ($result->vars['help'] as $name => $entry) {
            $this->assertStringStartsWith($name . '(', $entry['signature']);
            $this->assertNotEmpty($entry['description']);
            $this->assertNotEmpty($entry['example']);
            $this->assertNotEmpty($entry['output']);
        }
        $this->assertTrue($result->vars['help']['data.column']['deprecated']);
    }

    /**
     * Verify localized help has the same public names and falls back to english.
     *
     * This test exercises the function registry, localized help catalogues and generated website reference using the
     * concrete fixture values below.
     * Its assertions protect against public built-ins being undocumented or differently named across languages.
     */
    public function test_localized_help_has_the_same_public_names_and_falls_back_to_english(): void {
        // The language manager persists compiled component strings between test runs.
        get_string_manager()->reset_caches(true);
        $catalogs = [];
        foreach (['en', 'es', 'fr'] as $language) {
            $runner = new JPScripterInterpreter('names = info("functions"); help = info("functionHelp");');
            $runner->helplanguage = $language;
            $result = $runner->runscript((object)['vars' => []]);
            $this->assertFalse($result->terminated, $result->error ?? '');
            $this->assertEqualsCanonicalizing($result->vars['names'], array_keys($result->vars['help']));
            foreach ($result->vars['help'] as $name => $entry) {
                $this->assertStringStartsWith($name . '(', $entry['signature']);
                foreach (['description', 'example', 'output'] as $field) {
                    $this->assertNotSame('', trim($entry[$field]));
                }
            }
            $catalogs[$language] = $result->vars['help'];
        }

        $this->assertSame(array_keys($catalogs['en']), array_keys($catalogs['es']));
        $this->assertSame($catalogs['en'], $catalogs['fr']);
        $this->assertNotSame($catalogs['en']['vec.mean']['description'], $catalogs['es']['vec.mean']['description']);
        $this->assertTrue($catalogs['es']['data.column']['deprecated']);
        $this->assertArrayNotHasKey('math.srand', $catalogs['en']);
        $this->assertArrayNotHasKey('srand', $catalogs['en']);
        $this->assertArrayNotHasKey('rand', $catalogs['en']);
        $this->assertSame($catalogs['en']['vec.mean']['description'], get_string_manager()->get_string(
            'jpshelp_vec_mean_description',
            'qtype_numericaljps',
            null,
            'en'
        ));
    }

    /**
     * Verify Moodle language keys are exported from package catalogs.
     *
     * This test exercises the function registry, localized help catalogues and generated website reference using the
     * concrete fixture values below.
     * Its assertions protect against public built-ins being undocumented or differently named across languages.
     */
    public function test_moodle_language_keys_are_exported_from_package_catalogs(): void {
        global $CFG;

        $english = [];
        $spanish = [];
        \qtype_numericaljps\jpscript\qtype_numericaljps_add_function_help_strings($english, 'en');
        \qtype_numericaljps\jpscript\qtype_numericaljps_add_function_help_strings($spanish, 'es');

        $this->assertCount(4 * count(JPScriptDefaultFunctionPackages::registry()->names()), $english);
        $this->assertSame(array_keys($english), array_keys($spanish));
        $this->assertNotSame($english['jpshelp_vec_mean_description'], $spanish['jpshelp_vec_mean_description']);

        foreach (['en' => $english, 'es' => $spanish] as $language => $catalog) {
            $string = [];
            require($CFG->dirroot . '/question/type/numericaljps/lang/' . $language . '/qtype_numericaljps.php');
            foreach ($catalog as $key => $value) {
                $formatted = preg_replace('/\x60([^\x60]+)\x60/', '<code>$1</code>', $value);
                $this->assertSame($formatted, $string[$key] ?? null, $language . ': ' . $key);
            }
        }
    }

    /**
     * Verify generated website contains every documented function in both languages.
     *
     * This test exercises the function registry, localized help catalogues and generated website reference using the
     * concrete fixture values below.
     * Its assertions protect against public built-ins being undocumented or differently named across languages.
     */
    public function test_generated_website_contains_every_documented_function_in_both_languages(): void {
        global $CFG;
        $registry = JPScriptDefaultFunctionPackages::registry();
        foreach (['en' => 'website/language.html', 'es' => 'website/es/language.html'] as $language => $page) {
            $html = file_get_contents($CFG->dirroot . '/question/type/numericaljps/' . $page);
            $this->assertStringNotContainsString('FUNCTION_CATALOG', $html);
            foreach ($registry->names() as $name) {
                $this->assertStringContainsString(
                    '<code>' . $name . '</code></td>',
                    $html,
                    "{$name} no aparece en la referencia {$language}."
                );
            }
        }
    }
}
