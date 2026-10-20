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

// Project implemented by the "Recovery, Transformation and Resilience Plan.
// Funded by the European Union - Next GenerationEU".
//
// Produced by the UNIMOODLE University Group: Universities of
// Valladolid, Complutense de Madrid, UPV/EHU, León, Salamanca,
// Illes Balears, Valencia, Rey Juan Carlos, La Laguna, Zaragoza, Málaga,
// Córdoba, Extremadura, Vigo, Las Palmas de Gran Canaria y Burgos.
/**
 * Web services declaration for numericaljps question type.
 *
 * @package    qtype_numericaljps
 * @license    GPL3
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 */
defined('MOODLE_INTERNAL') || die();

$functions = [
    'qtype_numericaljps_save_jpscontext' => [
        'classname'   => qtype_numericaljps\external\controller_jps::class,
        'methodname'  => 'save_jpscontext',
        'description' => 'Save a jpscontext and return it (with id).',
        'type'        => 'write',
        'capabilities' => 'qtype/numericaljps:managecontexts',
        'ajax'        => true,
    ],
    'qtype_numericaljps_load_jpscontext' => [
        'classname'   => qtype_numericaljps\external\controller_jps::class,
        'methodname'  => 'load_jpscontext',
        'description' => 'Load a jpscontext by id.',
        'type'        => 'read',
        'capabilities' => 'qtype/numericaljps:managecontexts',
        'ajax'        => true,
    ],
    'qtype_numericaljps_delete_jpscontext' => [
        'classname'   => qtype_numericaljps\external\controller_jps::class,
        'methodname'  => 'delete_jpscontext',
        'description' => 'Delete a jpscontext by id.',
        'type'        => 'write',
        'capabilities' => 'qtype/numericaljps:managecontexts',
        'ajax'        => true,
    ],
    'qtype_numericaljps_run_jpscontextid' => [
        'classname'   => qtype_numericaljps\external\controller_jps::class,
        'methodname'  => 'run_jpscontextid',
        'description' => 'Run a JPScript by context id and return the updated jpscontext.',
        'type'        => 'read',
        'capabilities' => 'qtype/numericaljps:execjpscripts',
        'ajax'        => true,
    ],
    'qtype_numericaljps_run_jpscontext' => [
        'classname'   => qtype_numericaljps\external\controller_jps::class,
        'methodname'  => 'run_jpscontext',
        'description' => 'Run a JPScript and return the updated jpscontext.',
        'type'        => 'read',
        'capabilities' => 'qtype/numericaljps:execjpscripts',
        'ajax'        => true,
    ],
    'qtype_numericaljps_get_output_varnames' => [
        'classname'   => qtype_numericaljps\external\controller_jps::class,
        'methodname'  => 'get_output_varnames',
        'description' => 'Get the "plained" output variable names from a jpscontext id.',
        'type'        => 'read',
        'capabilities' => 'qtype/numericaljps:execjpscripts',
        'ajax'        => true,
    ],
    'qtype_numericaljps_get_jpscontexts' => [
        'classname'   => qtype_numericaljps\external\controller_jps::class,
        'methodname'  => 'get_jpscontexts',
        'description' => 'Get the list of jpscontexts for a user and course.',
        'type'        => 'read',
        'capabilities' => 'qtype/numericaljps:managecontexts',
        'ajax'        => true,
    ],
    'qtype_numericaljps_get_jpscontext_collection' => [
        'classname' => qtype_numericaljps\external\controller_jps::class,
        'methodname' => 'get_jpscontext_collection',
        'description' => 'List the current user JPScript contexts with collection metadata.',
        'type' => 'read',
        'capabilities' => 'qtype/numericaljps:managecontexts',
        'ajax' => true,
    ],
    'qtype_numericaljps_get_jpscontext_usages' => [
        'classname' => qtype_numericaljps\external\controller_jps::class,
        'methodname' => 'get_jpscontext_usages',
        'description' => 'List questions and activities using a JPScript context.',
        'type' => 'read',
        'capabilities' => 'qtype/numericaljps:managecontexts',
        'ajax' => true,
    ],
    'qtype_numericaljps_get_jpscontext_definitions' => [
        'classname' => qtype_numericaljps\external\controller_jps::class,
        'methodname' => 'get_jpscontext_definitions',
        'description' => 'List question definitions referencing a JPScript context.',
        'type' => 'read',
        'capabilities' => 'qtype/numericaljps:managecontexts',
        'ajax' => true,
    ],
    'qtype_numericaljps_get_jpscontext_plots' => [
        'classname' => qtype_numericaljps\external\controller_jps::class,
        'methodname' => 'get_jpscontext_plots',
        'description' => 'Load the plots of a JPScript context.',
        'type' => 'read',
        'capabilities' => 'qtype/numericaljps:managecontexts',
        'ajax' => true,
    ],
    'qtype_numericaljps_update_jpscontext_description' => [
        'classname' => qtype_numericaljps\external\controller_jps::class,
        'methodname' => 'update_jpscontext_description',
        'description' => 'Update the description of a JPScript context.',
        'type' => 'write',
        'capabilities' => 'qtype/numericaljps:managecontexts',
        'ajax' => true,
    ],
];

$services = [
    'qtype_numericaljps_service' => [
        'functions' => [
            'qtype_numericaljps_save_jpscontext',
            'qtype_numericaljps_load_jpscontext',
            'qtype_numericaljps_delete_jpscontext',
            'qtype_numericaljps_run_jpscontextid',
            'qtype_numericaljps_run_jpscontext',
            'qtype_numericaljps_get_output_varnames',
            'qtype_numericaljps_get_jpscontexts',
            'qtype_numericaljps_get_jpscontext_collection',
            'qtype_numericaljps_get_jpscontext_usages',
            'qtype_numericaljps_get_jpscontext_definitions',
            'qtype_numericaljps_get_jpscontext_plots',
            'qtype_numericaljps_update_jpscontext_description',
        ],
        'restrictedusers' => 0,
        'enabled' => 1,
        'shortname' => 'numericaljps',
    ],
];
