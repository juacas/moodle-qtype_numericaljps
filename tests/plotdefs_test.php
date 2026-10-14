<?php
// This file is part of Moodle - http://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.

namespace qtype_numericaljps;

defined('MOODLE_INTERNAL') || die();

/**
 * Tests for plot definition extraction and embedding.
 *
 * @package qtype_numericaljps
 * @copyright 2026 Juan Pablo de Castro
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
final class plotdefs_test extends \advanced_testcase {
    public function test_extract_plots_keeps_legacy_definition_compatible(): void {
        $vars = [
            'plotdefs' => [
                [
                    'name' => 'legacy',
                    'samples' => [
                        ['x_data' => [0, 1], 'y_data' => [0, 1]],
                    ],
                ],
            ],
        ];

        $plots = jpscontext::extract_plots($vars);

        $this->assertArrayHasKey('legacy', $plots);
        $this->assertArrayNotHasKey('engine', $plots['legacy']);
        $this->assertSame([0, 1], $plots['legacy']['samples'][0]['x_data']);
    }

    public function test_extract_plots_preserves_plotly_figure(): void {
        $plotly = [
            'name' => 'plotly-example',
            'engine' => 'plotly',
            'figure' => [
                'data' => [
                    [
                        'type' => 'scatter',
                        'mode' => 'lines+markers',
                        'x' => [1, 2, 3],
                        'y' => [3, 1, 2],
                    ],
                ],
                'layout' => [
                    'title' => ['text' => 'Plotly test'],
                ],
                'config' => [
                    'responsive' => true,
                ],
            ],
        ];

        $plots = jpscontext::extract_plots(['plotdefs' => [$plotly]]);

        $this->assertArrayHasKey('plotly-example', $plots);
        $this->assertSame('plotly', $plots['plotly-example']['engine']);
        $this->assertSame($plotly['figure'], $plots['plotly-example']['figure']);
    }

    public function test_embed_plot_preserves_plotly_definition(): void {
        $definition = [
            'name' => 'chart',
            'engine' => 'plotly',
            'figure' => [
                'data' => [
                    ['type' => 'bar', 'x' => ['A', 'B'], 'y' => [2, 5]],
                ],
                'layout' => ['title' => ['text' => 'Bars']],
                'config' => ['responsive' => true],
            ],
        ];

        $html = \qtype_numericaljps_question::insert_plot_in_text('[plot-chart]', 'chart', $definition);

        $this->assertStringContainsString('data-mathplotwidget=', $html);
        $this->assertMatchesRegularExpression('/data-mathplotwidget="([^"]+)"/', $html);
        preg_match('/data-mathplotwidget="([^"]+)"/', $html, $matches);
        $decoded = json_decode(rawurldecode($matches[1]), true, 512, JSON_THROW_ON_ERROR);

        $this->assertSame('plotly', $decoded['engine']);
        $this->assertSame($definition['figure'], $decoded['figure']);
    }
}
