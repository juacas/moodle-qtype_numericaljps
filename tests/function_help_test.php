<?php
// This file is part of Moodle - https://moodle.org/.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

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
}
