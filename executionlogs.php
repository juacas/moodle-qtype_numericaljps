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
 * Numerical JPScript component implementation.
 *
 * @package    qtype_numericaljps
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

require_once(__DIR__ . '/../../../config.php');
require_once($CFG->libdir . '/adminlib.php');

admin_externalpage_setup('qtype_numericaljps_executionstats');

$contextid = required_param('contextid', PARAM_INT);
$onlyerrors = optional_param('error', 0, PARAM_BOOL);
$origin = optional_param('origin', 'reports', PARAM_ALPHA);
if (!in_array($origin, ['reports', 'settings'], true)) {
    $origin = 'reports';
}
$jpscontext = $DB->get_record('qtype_numericaljps_context', ['id' => $contextid], 'id,name,uuid', MUST_EXIST);
$displayname = format_string($jpscontext->name);
$title = get_string(
    $onlyerrors ? 'executionerrors_title' : 'executionlogs_title',
    'qtype_numericaljps',
    $displayname
);
$baseparams = ['contextid' => $contextid] + ($origin === 'settings' ? ['origin' => 'settings'] : []);
$url = new moodle_url('/question/type/numericaljps/executionlogs.php', $baseparams +
    ($onlyerrors ? ['error' => 1] : []));

$PAGE->set_url($url);
$PAGE->set_title($title);
$PAGE->set_heading($title);
$PAGE->set_pagelayout('admin');
$statsparams = $origin === 'settings' ? ['origin' => 'settings'] : [];
$statsurl = new moodle_url('/question/type/numericaljps/executionstats.php', $statsparams);
$PAGE->navbar->ignore_active();
if ($origin === 'settings') {
    $PAGE->navbar->add(
        get_string('pluginname', 'qtype_numericaljps'),
        new moodle_url('/admin/settings.php', ['section' => 'qtypesettingnumericaljps'])
    );
} else {
    $PAGE->navbar->add(get_string('reports'), new moodle_url('/admin/category.php', ['category' => 'reports']));
}
$PAGE->navbar->add(get_string('executionstats_title', 'qtype_numericaljps'), $statsurl);
$PAGE->navbar->add($title, $url);

echo $OUTPUT->header();
echo $OUTPUT->heading($title);
echo html_writer::tag('p', get_string(
    $onlyerrors ? 'executionerrors_intro' : 'executionlogs_intro',
    'qtype_numericaljps'
));
echo html_writer::tag('p', s($jpscontext->uuid), ['class' => 'text-muted']);

$allurl = new moodle_url('/question/type/numericaljps/executionlogs.php', $baseparams);
$errorsurl = new moodle_url('/question/type/numericaljps/executionlogs.php', $baseparams + ['error' => 1]);
$filterlinks = [
    html_writer::link($allurl, get_string('executionlogs_showall', 'qtype_numericaljps'), [
        'class' => $onlyerrors ? 'btn btn-secondary' : 'btn btn-primary',
    ]),
    html_writer::link($errorsurl, get_string('executionlogs_showerrors', 'qtype_numericaljps'), [
        'class' => $onlyerrors ? 'btn btn-primary' : 'btn btn-secondary',
    ]),
];
echo html_writer::div(implode(' ', $filterlinks), 'mb-3');

$conditions = ['contextid' => $contextid];
if ($onlyerrors) {
    $conditions['failed'] = 1;
}
$total = $DB->count_records('qtype_numericaljps_run', $conditions);
$table = new \qtype_numericaljps\execution_logs_table($url, $contextid, $onlyerrors);
if ($total) {
    $table->out(50, false);
} else {
    $message = get_string($onlyerrors ? 'executionerrors_none' : 'executionlogs_none', 'qtype_numericaljps');
    echo html_writer::div($message, 'alert alert-info');
}

echo $OUTPUT->footer();
