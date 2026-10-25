<?php
// This file is part of Moodle - http://moodle.org/.

namespace qtype_numericaljps\event;

defined('MOODLE_INTERNAL') || die();

/** A saved JPScript context completed one interpreter invocation. */
final class context_executed extends \core\event\base {
    protected function init(): void {
        $this->data['objecttable'] = 'qtype_numericaljps_context';
        $this->data['crud'] = 'r';
        $this->data['edulevel'] = self::LEVEL_OTHER;
    }

    public static function get_name(): string {
        return get_string('event_context_executed', 'qtype_numericaljps');
    }

    public function get_description(): string {
        $details = (object)[
            'contextid' => $this->objectid,
            'version' => $this->other['contextversion'],
            'milliseconds' => format_float($this->other['durationus'] / 1000, 3),
            'steps' => $this->other['steps'],
            'status' => get_string($this->other['failed'] ? 'event_context_failed' :
                'event_context_completed', 'qtype_numericaljps'),
        ];
        return get_string('event_context_executed_description', 'qtype_numericaljps', $details);
    }

    public function get_url(): \moodle_url {
        return new \moodle_url('/question/type/numericaljps/executionstats.php');
    }

    public static function get_objectid_mapping() {
        return self::NOT_MAPPED;
    }

    public static function get_other_mapping(): array {
        return [];
    }
}
