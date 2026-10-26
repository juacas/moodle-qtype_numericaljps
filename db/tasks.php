<?php
// This file is part of Moodle - http://moodle.org/.

defined('MOODLE_INTERNAL') || die();

$tasks = [
    [
        'classname' => 'qtype_numericaljps\\task\\purge_execution_logs',
        'blocking' => 0,
        'minute' => '17',
        'hour' => '3',
        'day' => '*',
        'dayofweek' => '*',
        'month' => '*',
    ],
];
