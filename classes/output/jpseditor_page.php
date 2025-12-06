<?php
namespace qtype_numericaljps\output;

defined('MOODLE_INTERNAL') || die();

use renderable;
use templatable;
use renderer_base;
use moodle_url;
use qtype_numericaljps\jpscontext;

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
    /**
     * Constructor.
     * @param int $courseid
     * @param string $jpscontextid
     */
    public function __construct(int $courseid = 0, string $jpscontextid = 'new') {
        global $DB;
        $this->courseid = $courseid;
        $this->baseurl = new moodle_url('/question/type/numericaljps');
        // Get the jpscontext data if needed (for existing contexts).
        $jpscontextrecord = $DB->get_record('qtype_jps_context', ['id' => $jpscontextid], '*', IGNORE_MISSING);
        $this->jpscontext = new jpscontext();

        if ($jpscontextrecord) {
            $this->jpscontext->load_json($jpscontextrecord->contextjson);
            // Ensure json fields match db.
            $this->jpscontext->id = $jpscontextrecord->id;
            $this->jpscontext->version = $jpscontextrecord->version;
            $this->jpscontext->name = $jpscontextrecord->name;
        } else {
            $this->jpscontext->id = null;
            $this->jpscontext->name = "new jpscript 🫢";
            $this->jpscontext->script = "// Write your JPScript code here\n" .
                "test_var = 42;\n".
                "print('Hello, JPScript! test_var=' + test_var);\n";
        }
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
            'jpscontextjsonb64' => self::encodeURIComponent($this->jpscontext->to_json()),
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