<?php
require_once(__DIR__ . '/../../../config.php');

require_login();

$courseid = optional_param('courseid', 0, PARAM_INT);
$jpscriptid = required_param('jpscontextid', PARAM_ALPHANUM);
$newcontextname = optional_param('name', '', PARAM_TEXT);


$context = $courseid ? context_course::instance($courseid) : context_system::instance();
require_capability('qtype/numericaljps:managecontexts', $context);
$PAGE->set_context($context);
$PAGE->set_url(new moodle_url('/question/type/numericaljps/jpseditor.php', ['courseid' => $courseid]));
$PAGE->set_pagelayout('embedded');
$PAGE->set_title(get_string('jpscontext_editor_title', 'qtype_numericaljps'));
$PAGE->set_heading(get_string('jpscontext_editor_title', 'qtype_numericaljps'));

$renderer = $PAGE->get_renderer('qtype_numericaljps', 'jpseditor');

$page = new \qtype_numericaljps\output\jpseditor_page($courseid, $jpscriptid, $newcontextname);

echo $renderer->render($page);
echo $OUTPUT->header();
echo $OUTPUT->footer();
