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
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle. If not, see <http://www.gnu.org/licenses/>.

defined('MOODLE_INTERNAL') || die();

if ($hassiteconfig) {
    $ADMIN->add('qtypesettings', new admin_externalpage('qtype_numericaljps_executionstats',
        get_string('executionstats_title', 'qtype_numericaljps'),
        new moodle_url('/question/type/numericaljps/executionstats.php'), 'moodle/site:config'));
}

if ($ADMIN->fulltree) {
    $settings->add(new admin_setting_configtext(
        'qtype_numericaljps/executionlimit',
        get_string('executionlimit', 'qtype_numericaljps'),
        get_string('executionlimit_desc', 'qtype_numericaljps'),
        '10000',
        '/^(?:[1-9][0-9]*|(?:[1-9][0-9]*(?:\.[0-9]+)?|0*\.[0-9]*[1-9][0-9]*)(?:ms|s))$/'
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
        $link = html_writer::link(new moodle_url('/question/type/numericaljps/executionstats.php'),
            get_string('executionstats_open', 'qtype_numericaljps'), ['class' => 'btn btn-secondary']);
        $settings->add(new admin_setting_description('qtype_numericaljps/executionstatslink',
            get_string('executionstats_title', 'qtype_numericaljps'), $link));
    }
}
