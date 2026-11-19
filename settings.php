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

defined('MOODLE_INTERNAL') || die();

if ($hassiteconfig) {
    $ADMIN->add('reports', new admin_externalpage(
        'qtype_numericaljps_executionstats',
        get_string('executionstats_title', 'qtype_numericaljps'),
        new moodle_url('/question/type/numericaljps/executionstats.php'),
        'moodle/site:config'
    ));
}

if ($ADMIN->fulltree) {
    $adminpath = str_starts_with(current_language(), 'es') ? '/es/admins.html' : '/admins.html';
    $architecturelink = html_writer::link(
        'https://juacas.github.io/moodle-qtype_numericaljps' . $adminpath,
        get_string('settingsarchitecture_more', 'qtype_numericaljps'),
        ['target' => '_blank', 'rel' => 'noopener']
    );
    $settings->add(new admin_setting_heading(
        'qtype_numericaljps/settingsarchitecture',
        get_string('settingsarchitecture', 'qtype_numericaljps'),
        get_string('settingsarchitecture_desc', 'qtype_numericaljps', $architecturelink)
    ));
    $settings->add(new \qtype_numericaljps\admin\execution_limit_setting(
        'qtype_numericaljps/executionmaxsteps',
        get_string('executionmaxsteps', 'qtype_numericaljps'),
        get_string('executionmaxsteps_desc', 'qtype_numericaljps'),
        '10000',
        'qtype_numericaljps/executionmaxtimems'
    ));
    $settings->add(new \qtype_numericaljps\admin\positive_integer_setting(
        'qtype_numericaljps/executionmaxgeneratedsize',
        get_string('executionmaxgeneratedsize', 'qtype_numericaljps'),
        get_string('executionmaxgeneratedsize_desc', 'qtype_numericaljps'),
        20000,
        PARAM_INT
    ));
    $settings->add(new \qtype_numericaljps\admin\execution_limit_setting(
        'qtype_numericaljps/executionmaxtimems',
        get_string('executionmaxtimems', 'qtype_numericaljps'),
        get_string('executionmaxtimems_desc', 'qtype_numericaljps'),
        '0',
        'qtype_numericaljps/executionmaxsteps'
    ));
    $settings->add(new admin_setting_configcheckbox(
        'qtype_numericaljps/executionlogenabled',
        get_string('executionlogenabled', 'qtype_numericaljps'),
        get_string('executionlogenabled_desc', 'qtype_numericaljps'),
        1
    ));
    $settings->add(new admin_setting_configduration(
        'qtype_numericaljps/executionlogretention',
        get_string('executionlogretention', 'qtype_numericaljps'),
        get_string('executionlogretention_desc', 'qtype_numericaljps'),
        180 * DAYSECS
    ));
    if ($hassiteconfig) {
        $link = html_writer::link(
            new moodle_url('/question/type/numericaljps/executionstats.php', [
            'origin' => 'settings',
            ]),
            get_string('executionstats_open', 'qtype_numericaljps'),
            ['class' => 'btn btn-secondary']
        );
        $settings->add(new admin_setting_description(
            'qtype_numericaljps/executionstatslink',
            get_string('executionstats_title', 'qtype_numericaljps'),
            $link
        ));
    }
}
