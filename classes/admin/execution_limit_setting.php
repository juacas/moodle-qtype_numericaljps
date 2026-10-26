<?php
// This file is part of Moodle - http://moodle.org/.

namespace qtype_numericaljps\admin;

defined('MOODLE_INTERNAL') || die();

/** Numeric execution limit setting that requires its paired limit when disabled. */
final class execution_limit_setting extends \admin_setting_configtext {
    /** @var string Full setting name of the other execution limit. */
    private string $pairedsetting;

    public function __construct(
        string $name,
        string $visiblename,
        string $description,
        string $defaultsetting,
        string $pairedsetting
    ) {
        parent::__construct($name, $visiblename, $description, $defaultsetting, '/^[0-9]+$/', 10);
        $this->pairedsetting = $pairedsetting;
    }

    #[\Override]
    public function validate($data) {
        $valid = parent::validate($data);
        if ($valid !== true) {
            return $valid;
        }
        if ((int)$data > 0) {
            return true;
        }

        // Admin settings are submitted together. Check the paired field before either value is written.
        $pairedfield = 's_' . str_replace('/', '_', $this->pairedsetting);
        $pairedvalue = $_POST[$pairedfield] ?? null;
        if ($pairedvalue === null) {
            [$component, $settingname] = explode('/', $this->pairedsetting, 2);
            $pairedvalue = get_config($component, $settingname);
        }
        if ($pairedvalue !== null && preg_match('/^[0-9]+$/D', (string)$pairedvalue)
                && (int)$pairedvalue > 0) {
            return true;
        }
        return get_string('executionlimitsrequired', 'qtype_numericaljps');
    }
}
