<?php
// This file is part of Moodle - https://moodle.org/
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

namespace qtype_numericaljps\output;


use renderable;
use templatable;
use renderer_base;
use moodle_url;
use qtype_numericaljps\jpscontext;
use qtype_numericaljps\local\jps_context_service;

/**
 * Page class for the JPS Context Editor.
 * @package qtype_numericaljps
 * @copyright 2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class jpseditor_page implements renderable, templatable {
    /** @var int */
    protected $courseid;
    /** @var moodle_url */
    protected $baseurl;
    /** @var jpscontext */
    protected $jpscontext;
    /** @var array initial variables */
    protected $initialvars;
    /**
     * Constructor.
     * @param int $courseid
     * @param string $jpscontextid
     */
    public function __construct(int $courseid = 0, string $jpscontextid = 'new', string $newcontextname = '') {
        global $DB;
        global $USER;

        $this->courseid = $courseid;
        $this->baseurl = new moodle_url('/question/type/numericaljps');
        // Get the jpscontext data if needed (for existing contexts).
        if ($jpscontextid === 'new') {
            $this->jpscontext = new jpscontext();
            $this->jpscontext->id = null;
            $newcontextname = trim($newcontextname);
            $this->jpscontext->name = $newcontextname === '' ? "new jpscript 🫢" :
                \core_text::substr($newcontextname, 0, 255);
            $this->jpscontext->script = "// Write your JPScript code here\n" .
                "test_var = 42;\n" .
                "print('Hello, JPScript! test_var=' + test_var);\n";
        } else {
            $this->jpscontext = jps_context_service::load((int)$jpscontextid, true, (int)$USER->id);
            if (!$this->jpscontext) {
                throw new \moodle_exception('invalidrecord', 'error');
            }
        }
        // Test initial vars.
        jps_context_service::add_attempt_defaults(
            context: $this->jpscontext,
            step: null,
            question: null,
            user: $USER
        );
    }
    /**
     * Summary of export_for_template
     * @param renderer_base $output
     * @return array{baseurl: string, courseid: int, jpscontext: jpscontext}
     */
    public function export_for_template(renderer_base $output): array {
        // Function definitions are derived from the script, so they are not part of the
        // persisted context JSON. Include them in the IDE's initial payload as well as
        // in run responses; otherwise the Mathplot definitions panel stays empty until
        // the user executes the script.
        // Keep object-shaped maps (notably plots/files) as JSON objects. Decoding
        // with assoc=true turns an empty {} into [], and the IDE then cannot
        // serialize plots added under string identifiers.
        $contextdata = json_decode($this->jpscontext->to_json(), false, 512, JSON_THROW_ON_ERROR);
        $plotdata = $this->jpscontext->get_plot_render_data();
        $contextdata->available_plot_functions = (new \qtype_numericaljps\jpscript_mathjs_compiler(
            $this->jpscontext->script ?? ''
        ))->compile_all();
        $contextdata->plot_function_definitions = (object)$plotdata['functiondefinitions'];
        return [
            'courseid' => $this->courseid,
            'baseurl' => $this->baseurl->out(false),
            'jpscontext' => $this->jpscontext,
            'jpscontextjsonenc' => self::encodeURIComponent(json_encode($contextdata, JSON_THROW_ON_ERROR)),
            'sharedwarning' => jps_context_service::shared_usage_warning($this->jpscontext),
        ];
    }
    /**
     * Source - https://stackoverflow.com/a
     * Posted by Gumbo, modified by community. See post 'Timeline' for change history
     * Retrieved 2025-12-04, License - CC BY-SA 3.0
     */
    public static function encodeURIComponent($str) { // phpcs:ignore
        $revert = ['%21' => '!', '%2A' => '*', '%27' => "'", '%28' => '(', '%29' => ')'];
        return strtr(rawurlencode($str), $revert);
    }
}
