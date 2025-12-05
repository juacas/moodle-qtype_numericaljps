<?php
defined('MOODLE_INTERNAL') || die();

$functions = [
    'qtype_numericaljps_run_jpscript' => [
        'classname'   => '\qtype_numericaljps\external\run_jpscript',
        'methodname'  => 'execute',
        'classpath'   => 'question/type/numericaljps/classes/external/run_jpscript.php',
        'description' => 'Run a JPScript and return the updated jpscontext.',
        'type'        => 'write',
        'capabilities'=> 'qtype/numericaljps:execjpscripts',
        'ajax'        => true,
    ],
    'qtype_numericaljps_save_jpscontext' => [
        'classname'   => '\qtype_numericaljps\external\save_jpscontext',
        'methodname'  => 'execute',
        'classpath'   => 'question/type/numericaljps/classes/external/save_jpscontext.php',
        'description' => 'Save a jpscontext and return it (with id).',
        'type'        => 'write',
        'capabilities'=> 'qtype/numericaljps:managecontexts',
        'ajax'        => true,
    ],
    'qtype_numericaljps_load_jpscontext' => [
        'classname'   => '\qtype_numericaljps\external\load_jpscontext',
        'methodname'  => 'execute',
        'classpath'   => 'question/type/numericaljps/classes/external/load_jpscontext.php',
        'description' => 'Load a jpscontext by id.',
        'type'        => 'read',
        'capabilities'=> 'qtype/numericaljps:managecontexts',
        'ajax'        => true,
    ],
];

$services = [
    'qtype_numericaljps_service' => [
        'functions' => [
            'qtype_numericaljps_run_jpscript',
            'qtype_numericaljps_save_jpscontext',
            'qtype_numericaljps_load_jpscontext',
        ],
        'restrictedusers' => 0,
        'enabled' => 1,
        'shortname' => 'numericaljps',
    ],
];