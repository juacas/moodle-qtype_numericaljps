<?php
namespace qtype_numericaljps\output;

defined('MOODLE_INTERNAL') || die();

use renderable;
use templatable;
use renderer_base;
use moodle_url;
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

    public function __construct(int $courseid = 0) {
        $this->courseid = $courseid;
        $this->baseurl = new moodle_url('/question/type/numericaljps');
    }

    public function export_for_template(renderer_base $output): array {
        return [
            'courseid' => $this->courseid,
            'baseurl' => $this->baseurl->out(false),
        ];
    }
}