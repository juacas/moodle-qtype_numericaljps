<?php
// This file is part of Moodle - http://moodle.org/.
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

/**
 * Standalone JPScript context editor.
 *
 * @package    qtype_numericaljps
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

require_once(__DIR__ . '/../../../config.php');

require_login();

$courseid = optional_param('courseid', 0, PARAM_INT);
$jpscriptid = required_param('jpscontextid', PARAM_ALPHANUM);
$newcontextname = optional_param('name', '', PARAM_TEXT);


$context = $courseid ? context_course::instance($courseid) : context_system::instance();
require_capability('qtype/numericaljps:managecontexts', $context);
$PAGE->set_context($context);
$PAGE->set_url(new moodle_url('/question/type/numericaljps/jpseditor.php', [
    'courseid' => $courseid,
    'jpscontextid' => $jpscriptid,
]));
$PAGE->set_pagelayout('embedded');
$PAGE->add_body_class('jps-editor-page');
$PAGE->set_title(get_string('jpscontext_editor_title', 'qtype_numericaljps'));
$PAGE->set_heading(get_string('jpscontext_editor_title', 'qtype_numericaljps'));

// Register styles before the page header prints the document head.
$PAGE->requires->css(new moodle_url('/question/type/numericaljps/css/styles.css'));
$PAGE->requires->css(new moodle_url('/question/type/numericaljps/css/contextselector.css'));

$renderer = $PAGE->get_renderer('qtype_numericaljps', 'jpseditor');

$page = new \qtype_numericaljps\output\jpseditor_page($courseid, $jpscriptid, $newcontextname);

echo $OUTPUT->header();
echo $renderer->render($page);
echo $OUTPUT->footer();
