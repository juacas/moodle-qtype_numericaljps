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

$origin = optional_param('origin', 'reports', PARAM_ALPHA);
if (!in_array($origin, ['reports', 'settings'], true)) {
    $origin = 'reports';
}
$title = get_string('executionstats_title', 'qtype_numericaljps');
$pageparams = $origin === 'settings' ? ['origin' => 'settings'] : [];
$PAGE->set_url(new moodle_url('/question/type/numericaljps/executionstats.php', $pageparams));
$PAGE->set_title($title);
$PAGE->set_heading($title);
$PAGE->set_pagelayout('admin');
$PAGE->navbar->ignore_active();
if ($origin === 'settings') {
    $PAGE->navbar->add(
        get_string('pluginname', 'qtype_numericaljps'),
        new moodle_url('/admin/settings.php', ['section' => 'qtypesettingnumericaljps'])
    );
} else {
    $PAGE->navbar->add(get_string('reports'), new moodle_url('/admin/category.php', ['category' => 'reports']));
}
$PAGE->navbar->add($title, $PAGE->url);
$PAGE->requires->css(new moodle_url('/question/type/numericaljps/css/contextselector.css'));
$PAGE->requires->strings_for_js([
    'contextui_context', 'contextui_close', 'contextui_selected', 'contextui_nodescription',
    'contextui_created', 'contextui_modified', 'contextui_script',
    'contextui_outputvars', 'contextui_definitions', 'contextui_activityuses',
    'contextui_plots', 'contextui_viewvariables', 'contextui_viewdefinitions',
    'contextui_viewactivityuses', 'contextui_viewplots', 'executionstats_owner',
], 'qtype_numericaljps');

echo $OUTPUT->header();
echo $OUTPUT->heading($title);
echo html_writer::tag('p', get_string('executionstats_intro', 'qtype_numericaljps'));

$overview = \qtype_numericaljps\execution_statistics::overview();
if ($overview && $overview->runs) {
    $facts = [
        get_string('executionstats_context', 'qtype_numericaljps') . ': ' . (int)$overview->contexts,
        get_string('executionstats_runs', 'qtype_numericaljps') . ': ' . (int)$overview->runs,
        get_string('executionstats_failures', 'qtype_numericaljps') . ': ' . (int)$overview->failures,
        get_string('executionstats_mintime', 'qtype_numericaljps') . ': ' .
            format_float((float)$overview->mindurationus / 1000, 3) . ' ms',
        get_string('executionstats_avgtime', 'qtype_numericaljps') . ': ' .
            format_float((float)$overview->avgdurationus / 1000, 3) . ' ms',
        get_string('executionstats_maxtime', 'qtype_numericaljps') . ': ' .
            format_float((float)$overview->maxdurationus / 1000, 3) . ' ms',
    ];
    echo html_writer::div(implode(' · ', $facts), 'alert alert-info');

    $table = new \qtype_numericaljps\execution_statistics_table($PAGE->url, $origin);
    ob_start();
    $table->out(25, false);
    $tablehtml = ob_get_clean();
    $cards = [];
    $contextids = $table->context_ids();
    $owners = [];
    if ($contextids) {
        [$insql, $params] = $DB->get_in_or_equal($contextids, SQL_PARAMS_NAMED, 'contextid');
        $ownerrecords = $DB->get_records_sql(
            "SELECT c.id AS contextid, u.id AS userid, u.firstname, u.lastname,
                    u.firstnamephonetic, u.lastnamephonetic, u.middlename, u.alternatename, u.username
               FROM {qtype_numericaljps_context} c
               JOIN {user} u ON u.id = c.userid
              WHERE c.id $insql",
            $params
        );
        foreach ($ownerrecords as $ownerrecord) {
            $owners[(int)$ownerrecord->contextid] = fullname($ownerrecord);
        }
    }
    foreach ($contextids as $id) {
        $ctx = \qtype_numericaljps\jpscontextmanager::get_context_by_id($id, true);
        if ($ctx) {
            $metadata = \qtype_numericaljps\jpscontextmanager::context_metadata($ctx);
            $metadata['owner'] = $owners[(int)$id] ?? get_string('unknownuser');
            $cards[] = $metadata;
        }
    }
    $chartdata = \qtype_numericaljps\execution_statistics::execution_points_for_contexts($table->context_ids());
    $chartdata['labels'] = [
        'allpoints' => get_string('executionstats_allpoints', 'qtype_numericaljps'),
        'title' => get_string('executionstats_charttitle', 'qtype_numericaljps'),
        'axis' => get_string('executionstats_chartaxis', 'qtype_numericaljps'),
    ];
    echo html_writer::div('', 'mb-4', [
        'id' => 'jps-execution-times-chart',
        'data-jps-execution-chart' => json_encode($chartdata, JSON_THROW_ON_ERROR),
    ]);
    echo html_writer::div($tablehtml, 'table-responsive', [
        'data-jps-contexts' => json_encode($cards, JSON_THROW_ON_ERROR),
    ]);
    $PAGE->requires->js_call_amd('qtype_numericaljps/contextstats', 'init');
    $PAGE->requires->js_call_amd('qtype_numericaljps/executionchart', 'init');
} else {
    echo html_writer::div(get_string('executionstats_nodata', 'qtype_numericaljps'), 'alert alert-info');
}
echo $OUTPUT->footer();
