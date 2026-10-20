<?php
namespace qtype_numericaljps\output;

defined('MOODLE_INTERNAL') || die();

use renderable;
use templatable;
use renderer_base;
use moodle_url;
use qtype_numericaljps\jpscontext;
use qtype_numericaljps\jpscontextmanager;

/**
 * Page class for the JPS Context Editor.
 * @package qtype_numericaljps
 * @copyright 2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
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
    public function __construct(int $courseid = 0, string $jpscontextid = 'new') {
        global $DB;
        global $USER;

        $this->courseid = $courseid;
        $this->baseurl = new moodle_url('/question/type/numericaljps');
        // Get the jpscontext data if needed (for existing contexts).
        if ($jpscontextid === 'new') {
            $this->jpscontext = new jpscontext();
            $this->jpscontext->id = null;
            $this->jpscontext->name = "new jpscript 🫢";
            $this->jpscontext->script = "// Write your JPScript code here\n" .
                "test_var = 42;\n".
                "print('Hello, JPScript! test_var=' + test_var);\n";
        } else {
            $this->jpscontext = jpscontextmanager::get_context_by_id($jpscontextid, true, $USER->id);
            if (!$this->jpscontext) {
                throw new \moodle_exception('invalidrecord', 'error');
            }
        }
        // Test initial vars.
        jpscontextmanager::add_default_initial_vars(
            jpscontext: $this->jpscontext,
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
        return [
            'courseid' => $this->courseid,
            'baseurl' => $this->baseurl->out(false),
            'jpscontext' => $this->jpscontext,
            'jpscontextjsonenc' => self::encodeURIComponent($this->jpscontext->to_json()),
            'sharedwarning' => jpscontextmanager::shared_usage_warning($this->jpscontext),
        ];
    }
    /**
     * Source - https://stackoverflow.com/a
     * Posted by Gumbo, modified by community. See post 'Timeline' for change history
     * Retrieved 2025-12-04, License - CC BY-SA 3.0
     */
    public static function encodeURIComponent($str) { // phpcs:ignore
        $revert = array('%21'=>'!', '%2A'=>'*', '%27'=>"'", '%28'=>'(', '%29'=>')');
        return strtr(rawurlencode($str), $revert);
    }

}
