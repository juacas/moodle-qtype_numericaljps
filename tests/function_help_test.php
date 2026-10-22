<?php
// This file is part of Moodle - https://moodle.org/.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/FunctionPackages/LanguageStrings.php');

/** Tests the function metadata used by IDE autocomplete. */
final class function_help_test extends \advanced_testcase {
    public function test_help_covers_available_functions(): void {
        $result = (new \JPScripterInterpreter('names = info("functions"); help = info("functionHelp");'))
            ->runScript((object)['vars' => []]);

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

    public function test_localized_help_has_the_same_public_names_and_falls_back_to_english(): void {
        // The language manager persists compiled component strings between test runs.
        get_string_manager()->reset_caches(true);
        $catalogs = [];
        foreach (['en', 'es', 'fr'] as $language) {
            $runner = new \JPScripterInterpreter('names = info("functions"); help = info("functionHelp");');
            $runner->helpLanguage = $language;
            $result = $runner->runScript((object)['vars' => []]);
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
            'jpshelp_vec_mean_description', 'qtype_numericaljps', null, 'en'));
    }

    public function test_moodle_language_keys_are_exported_from_package_catalogs(): void {
        $english = [];
        $spanish = [];
        \jpscript_add_function_help_strings($english, 'en');
        \jpscript_add_function_help_strings($spanish, 'es');

        $this->assertCount(4 * count(\JPScriptDefaultFunctionPackages::registry()->names()), $english);
        $this->assertSame(array_keys($english), array_keys($spanish));
        $this->assertNotSame($english['jpshelp_vec_mean_description'], $spanish['jpshelp_vec_mean_description']);
    }

    public function test_generated_website_contains_every_documented_function_in_both_languages(): void {
        global $CFG;
        $registry = \JPScriptDefaultFunctionPackages::registry();
        foreach (['en' => 'website/language.html', 'es' => 'website/es/language.html'] as $language => $page) {
            $html = file_get_contents($CFG->dirroot . '/question/type/numericaljps/' . $page);
            $this->assertStringNotContainsString('FUNCTION_CATALOG', $html);
            foreach ($registry->names() as $name) {
                $this->assertStringContainsString('<code>' . $name . '</code></td>', $html,
                    "{$name} no aparece en la referencia {$language}.");
            }
        }
    }
}
