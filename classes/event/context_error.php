<?php
// This file is part of Moodle - http://moodle.org/.

namespace qtype_numericaljps\event;

defined('MOODLE_INTERNAL') || die();

/** A saved JPScript context stopped with a controlled execution error. */
final class context_error extends \core\event\base {
    protected function init(): void {
        $this->data['objecttable'] = 'qtype_numericaljps_context';
        $this->data['crud'] = 'r';
        $this->data['edulevel'] = self::LEVEL_OTHER;
    }

    public static function get_name(): string {
        return get_string('event_context_error', 'qtype_numericaljps');
    }

    public function get_description(): string {
        $details = (object)[
            'contextid' => $this->objectid,
            'version' => $this->other['contextversion'],
            'milliseconds' => format_float($this->other['durationus'] / 1000, 3),
            'steps' => $this->other['steps'],
            'error' => $this->other['errormessage'],
        ];
        return get_string('event_context_error_description', 'qtype_numericaljps', $details);
    }

    public function get_url(): \moodle_url {
        return new \moodle_url('/question/type/numericaljps/executionlogs.php', [
            'contextid' => $this->objectid,
            'error' => 1,
        ]);
    }

    public static function get_objectid_mapping() {
        return self::NOT_MAPPED;
    }

    public static function get_other_mapping(): array {
        return [];
    }
}
