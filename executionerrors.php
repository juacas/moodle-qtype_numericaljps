<?php
// Compatibility redirect to the unified execution log page.

require_once(__DIR__ . '/../../../config.php');

$contextid = required_param('contextid', PARAM_INT);
redirect(new moodle_url('/question/type/numericaljps/executionlogs.php', [
    'contextid' => $contextid,
    'error' => 1,
]));
