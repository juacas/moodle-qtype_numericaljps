<?php
// This file is part of Moodle - http://moodle.org/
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
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * TODO describe file services
 *
 * @package    qtype_numericaljps
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

defined('MOODLE_INTERNAL') || die();

$functions = [
    'qtype_numericaljps_run_jpscontext' => [
        'classname'   => qtype_numericaljps\external\controller_jps::class,
        'methodname'  => 'run_jpscontext',
        'classpath'   => 'question/type/numericaljps/classes/external/controller_jps.php',
        'description' => 'Run a JPScript and return the updated jpscontext.',
        'type'        => 'write',
        'capabilities' => 'qtype/numericaljps:execjpscripts',
        'ajax'        => true,
    ],
    'qtype_numericaljps_save_jpscontext' => [
        'classname'   => qtype_numericaljps\external\controller_jps::class,
        'methodname'  => 'save_jpscontext',
        'classpath'   => 'question/type/numericaljps/classes/external/controller_jps.php',
        'description' => 'Save a jpscontext and return it (with id).',
        'type'        => 'write',
        'capabilities' => 'qtype/numericaljps:managecontexts',
        'ajax'        => true,
    ],
    'qtype_numericaljps_load_jpscontext' => [
        'classname'   => qtype_numericaljps\external\controller_jps::class,
        'methodname'  => 'load_jpscontext',
        'classpath'   => 'question/type/numericaljps/classes/external/controller_jps.php',
        'description' => 'Load a jpscontext by id.',
        'type'        => 'read',
        'capabilities' => 'qtype/numericaljps:managecontexts',
        'ajax'        => true,
    ],
];

$services = [
    'qtype_numericaljps_service' => [
        'functions' => [
            'qtype_numericaljps_run_jpscontext',
            'qtype_numericaljps_save_jpscontext',
            'qtype_numericaljps_load_jpscontext',
        ],
        'restrictedusers' => 0,
        'enabled' => 1,
        'shortname' => 'numericaljps',
    ],
];