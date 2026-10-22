<?php
// This file is part of Moodle - https://moodle.org/.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

global $CFG;
require_once($CFG->dirroot . '/question/type/numericaljps/JPScript/JPScripterAPI.php');

/** ISO 8601 values parsed from attached time series and passed to plots. */
final class datetime_series_test extends \basic_testcase {
    public function test_parse_times_loads_csv_strings_with_php_formats_and_timezones(): void {
        $files = [
            'humidity.csv' => [
                'format' => 'csv',
                'content' => "when,value\n2026-01-01 00:00,10\n2026-01-02 00:00,12\n",
            ],
        ];
        $script = 'rows = data.load("humidity.csv", true); '
            . 'dates = data.parseTimes(data.column(rows, 0), "Y-m-d H:i", "Europe/Madrid"); '
            . 'x0 = dates[0]; x1 = dates[1]; '
            . 'plotdefs = [{name: "humidity", samples: [{x_data: dates, y_data: data.loadNumber("humidity.csv", 2, true), '
            . 'style: {shape: "segment"}}]}];';
        $result = (new \JPScripterInterpreter($script))->runScript((object)['vars' => [], 'files' => $files]);

        $this->assertFalse($result->terminated, $result->error ?? '');
        $this->assertSame('2025-12-31T23:00:00.000Z', $result->vars['x0']);
        $this->assertSame('2026-01-01T23:00:00.000Z', $result->vars['x1']);
        $serialized = json_decode(json_encode($result->vars['plotdefs']), true);
        $this->assertSame('2025-12-31T23:00:00.000Z', $serialized[0]['samples'][0]['x_data'][0]);
    }

    public function test_parse_times_rejects_invalid_dates_and_non_text_values(): void {
        foreach ([
            ['script' => 'times = data.parseTimes(["2026-02-30"], "Y-m-d");', 'message' => 'Fecha no válida'],
            ['script' => 'times = data.parseTimes([20260101], "Ymd");', 'message' => 'espera texto'],
        ] as $case) {
            $result = (new \JPScripterInterpreter($case['script']))->runScript((object)['vars' => []]);
            $this->assertTrue($result->terminated, $case['script']);
            $this->assertStringContainsString($case['message'], $result->error, $case['script']);
        }
    }

    public function test_timestamp_input_is_returned_as_iso_utc_text(): void {
        $result = (new \JPScripterInterpreter('times = data.parseTimes([1767225600], "timestamp");'))
            ->runScript((object)['vars' => []]);

        $this->assertFalse($result->terminated);
        $this->assertSame(['2026-01-01T00:00:00.000Z'], $result->vars['times']);
    }
}
