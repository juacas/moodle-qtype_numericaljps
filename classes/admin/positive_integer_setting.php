<?php

namespace qtype_numericaljps\admin;

defined('MOODLE_INTERNAL') || die();

/** Admin setting that accepts a strictly positive integer. */
final class positive_integer_setting extends \admin_setting_configtext {
    public function validate($data) {
        $data = trim((string)$data);
        if (!preg_match('/^[1-9][0-9]*$/D', $data)) {
            return get_string('validateerror', 'admin');
        }
        return true;
    }
}
