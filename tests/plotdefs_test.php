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
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

namespace qtype_numericaljps;

use qtype_numericaljps\jpscript\Complex;

#[\PHPUnit\Framework\Attributes\CoversClass(\qtype_numericaljps\plotbindings::class)]
/**
 *
 * Tests for plot definition extraction and embedding.
 *
 * @package qtype_numericaljps
 * @copyright 2026 Juan Pablo de Castro
 * @license http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 *
 * @covers \qtype_numericaljps\plotbindings
 */
final class plotdefs_test extends \advanced_testcase {
    /**
     * Verify persistent plots round trip and bind to final vars.
     *
     * This test exercises persistent plot definitions, bindings and attempt render snapshots using the concrete
     * fixture values below.
     * Its assertions protect against IDE, preview and final question rendering materializing different plot data.
     */
    public function test_persistent_plots_round_trip_and_bind_to_final_vars(): void {
        $context = new jpscontext();
        $context->script = 'xs = [1, 2];';
        $context->plots = [
            'chart' => [
                'engine' => 'plotly',
                'definition' => ['figure' => ['data' => [['x' => ['ref' => 'xs'], 'y' => [3, 4]]]]],
            ],
        ];
        (new jpscripter($context))->run_script();

        $this->assertArrayNotHasKey('plotdefs', $context->outputvars);
        $series = $context->get_plots()['chart']['figure']['data'][0]['x'];
        $this->assertContainsOnlyInstancesOf(Complex::class, $series);
        $this->assertSame([1.0, 2.0], array_map(static fn(Complex $value): float => $value->tonumber(), $series));
        $this->assertSame([1, 2], json_decode(
            json_encode($series, JSON_THROW_ON_ERROR),
            true,
            512,
            JSON_THROW_ON_ERROR
        ));
        $copy = jpscontext::from_json($context->to_json());
        $this->assertSame($context->plots, $copy->plots);
        $copy->outputvars['xs'] = [8, 9];
        $this->assertSame([8, 9], $copy->get_plots()['chart']['figure']['data'][0]['x']);
        $this->assertSame(['ref' => 'xs'], $copy->plots['chart']['definition']['figure']['data'][0]['x']);
        $copy->outputvars['data'] = (object)['series' => [10, 11]];
        $copy->plots['chart']['definition']['figure']['data'][0]['x'] = ['ref' => 'data.series'];
        $this->assertSame([10, 11], $copy->get_plots()['chart']['figure']['data'][0]['x']);
        unset($copy->outputvars['xs']);
        unset($copy->outputvars['data']);
        $this->assertStringContainsString('data.series', $copy->get_plots()['chart']['__error']);
    }

    /**
     * Verify extract plots keeps legacy definition compatible.
     *
     * This test exercises persistent plot definitions, bindings and attempt render snapshots using the concrete
     * fixture values below.
     * Its assertions protect against IDE, preview and final question rendering materializing different plot data.
     */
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

    /**
     * Verify plot scope includes scalars used by numeric literal expressions.
     *
     * This test exercises persistent plot definitions, bindings and attempt render snapshots using the concrete
     * fixture values below.
     * Its assertions protect against IDE, preview and final question rendering materializing different plot data.
     */
    public function test_plot_scope_includes_scalars_used_by_numeric_literal_expressions(): void {
        $scope = jpscontext::plot_scope([
            'plotmax' => 12,
            'scale' => 3,
            'pointdata' => (object)['x' => 8, 'private' => 100],
            'secret' => 99,
            'vector' => [1, 2],
        ], [
            'initialFrame' => ['xDomain' => [0, 'plotmax / 2']],
            'samples' => [['points' => [['x' => '-plotmax', 'y' => 'plotmax + 1']]]],
            'zoomScaleExtent' => ['1', 'scale * 2'],
            'forceAspectRatio' => 'scale / 2',
            'legacySeries' => [['x_data' => ['scale'], 'y_data' => ['pointdata.x + scale']]],
        ]);

        $this->assertSame([
            'plotmax' => 12,
            'scale' => 3,
            'pointdata' => ['x' => 8],
        ], $scope);
    }

    /**
     * Verify plot function definitions are serialized as lists for the IDE.
     *
     * This test exercises persistent plot definitions, bindings and attempt render snapshots using the concrete
     * fixture values below.
     * Its assertions protect against IDE, preview and final question rendering materializing different plot data.
     */
    public function test_plot_function_definitions_are_serialized_as_lists_for_the_ide(): void {
        $context = new jpscontext();
        $context->script = 'func f1(t) { return t; } func s(t) { return f1(t) + 1; }';
        $context->plots = [
            'signal' => [
                'engine' => 'mathplot',
                'definition' => ['piecewiseFunctions' => [['expr' => 's(x)']]],
            ],
        ];

        $definitions = $context->get_plot_function_definitions();

        $this->assertArrayHasKey('signal', $definitions);
        $this->assertTrue(array_is_list($definitions['signal']));
        $this->assertSame(['f1(t) = t', 's(t) = (f1(t) + 1)'], $definitions['signal']);
    }

    /**
     * Verify question attempt plot snapshot keeps function definitions for question rendering.
     *
     * This test exercises persistent plot definitions, bindings and attempt render snapshots using the concrete
     * fixture values below.
     * Its assertions protect against IDE, preview and final question rendering materializing different plot data.
     */
    public function test_question_attempt_plot_snapshot_keeps_function_definitions_for_question_rendering(): void {
        global $CFG;
        require_once($CFG->dirroot . '/question/type/numericaljps/question.php');
        $context = new jpscontext();
        $context->script = 'func s(t) { return t; }';
        $context->outputvars = ['secret' => 123];
        $context->plots = [
            'signal' => [
                'engine' => 'mathplot',
                'definition' => ['piecewiseFunctions' => [['expr' => 's(x)', 'domain' => [-1, 1]]]],
            ],
        ];

        $state = \qtype_numericaljps_question::context_attempt_state($context);
        $definitions = json_decode($state['_jps_plot_function_definitions'], true, 512, JSON_THROW_ON_ERROR);
        $scopes = json_decode($state['_jps_plot_function_vars'], true, 512, JSON_THROW_ON_ERROR);
        $html = \qtype_numericaljps_question::apply_mathplot_widgets(
            '[plot-signal]',
            $context->get_plots(),
            $context->outputvars,
            $definitions,
            $scopes
        );

        $this->assertSame(['s(t) = t'], $definitions['signal']);
        $this->assertSame([], $scopes['signal']);
        $this->assertMatchesRegularExpression('/data-jpsplotfunctions="([^"]+)"/', $html);
        preg_match('/data-jpsplotfunctions="([^"]+)"/', $html, $matches);
        $this->assertSame(['s(t) = t'], json_decode(rawurldecode($matches[1]), true, 512, JSON_THROW_ON_ERROR));
        preg_match('/data-mathplotwidget="([^"]+)"/', $html, $widgetmatches);
        $widgetdefinition = json_decode(rawurldecode($widgetmatches[1]), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame(['s(t) = t'], $widgetdefinition['jpsFunctionDefinitions']);
    }

    /**
     * Verify question render recovers empty function metadata from older attempts.
     *
     * This test exercises persistent plot definitions, bindings and attempt render snapshots using the concrete
     * fixture values below.
     * Its assertions protect against IDE, preview and final question rendering materializing different plot data.
     */
    public function test_question_render_recovers_empty_function_metadata_from_older_attempts(): void {
        global $CFG, $USER;
        $this->resetAfterTest();
        require_once($CFG->dirroot . '/question/type/numericaljps/question.php');
        $course = $this->getDataGenerator()->create_course();
        $context = new jpscontext();
        $context->name = 'Legacy plot function recovery';
        $context->script = 'func s(t) { return amplitude * t; }';
        $context->outputvars = ['amplitude' => 4, 'Ts' => 0.25];
        $context->plots = [
            'signal' => [
                'engine' => 'mathplot',
                'definition' => ['piecewiseFunctions' => [['expr' => 's(x)']]],
            ],
        ];
        $saved = jpscontextmanager::store_as_new_version($context, $USER, (int)$course->id);

        $step = new \question_attempt_step();
        $step->set_qt_var('_jps_vars', json_encode($context->outputvars));
        $step->set_qt_var('_jps_plots', json_encode($context->plots));
        $step->set_qt_var('_jpscontextid', (int)$saved->id);
        $step->set_qt_var('_jps_plot_function_definitions', json_encode(['signal' => []]));
        $step->set_qt_var('_jps_plot_function_vars', json_encode(['signal' => ['Ts' => 0.25]]));

        $renderdata = \qtype_numericaljps_question::get_step_plot_render_data_for_context(
            $step,
            (int)$saved->id,
            $context->outputvars
        );

        $this->assertSame(['s(t) = (amplitude * t)'], $renderdata['functiondefinitions']['signal']);
        $this->assertSame(['amplitude' => 4], $renderdata['functionvars']['signal']);
    }

    /**
     * Verify iframe plot uses final URL and parameter variables.
     *
     * This test exercises persistent plot definitions, bindings and attempt render snapshots using the concrete
     * fixture values below.
     * Its assertions protect against IDE, preview and final question rendering materializing different plot data.
     */
    public function test_iframe_plot_uses_final_url_and_parameter_variables(): void {
        $context = new jpscontext();
        $context->outputvars = ['page' => 'https://example.org/chart', 'points' => [2, 4]];
        $context->plots = [
            'external' => [
                'engine' => 'iframe',
                'definition' => [
                    'url' => ['ref' => 'page'],
                    'params' => ['values' => ['ref' => 'points'], 'mode' => 'detail'],
                    'height' => 400,
                ],
            ],
        ];

        $plot = $context->get_plots()['external'];
        $this->assertSame('https://example.org/chart', $plot['url']);
        $this->assertSame([2, 4], $plot['params']['values']);
        $this->assertSame(['ref' => 'page'], $context->plots['external']['definition']['url']);
        $context->outputvars['page'] = 'https://example.org/updated';
        $this->assertSame('https://example.org/updated', $context->get_plots()['external']['url']);
        unset($context->outputvars['page']);
        $this->assertStringContainsString('page', $context->get_plots()['external']['__error']);
    }

    /**
     * Verify empty iframe params are serialized as array for the browser.
     *
     * This test exercises persistent plot definitions, bindings and attempt render snapshots using the concrete
     * fixture values below.
     * Its assertions protect against IDE, preview and final question rendering materializing different plot data.
     */
    public function test_empty_iframe_params_are_serialized_as_array_for_the_browser(): void {
        $context = new jpscontext();
        $context->plots = [
            'external' => [
                'engine' => 'iframe',
                'definition' => ['url' => 'https://example.org/view', 'params' => []],
            ],
        ];
        $plots = json_decode(json_encode($context->get_plots(), JSON_THROW_ON_ERROR), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame([], $plots['external']['params']);
    }

    /**
     * Verify extract plots preserves plotly figure.
     *
     * This test exercises persistent plot definitions, bindings and attempt render snapshots using the concrete
     * fixture values below.
     * Its assertions protect against IDE, preview and final question rendering materializing different plot data.
     */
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

    /**
     * Verify plot bindings store references and materialize on render.
     *
     * This test exercises persistent plot definitions, bindings and attempt render snapshots using the concrete
     * fixture values below.
     * Its assertions protect against IDE, preview and final question rendering materializing different plot data.
     */
    public function test_plot_bindings_store_references_and_materialize_on_render(): void {
        $context = new jpscontext();
        $context->script = 'xs = [0, 1, 2]; plotdefs = [{name: "dynamic", engine: "plotly", ' .
            'figure: {data: [{type: "scatter", x: xs, y: [4, 5, 6]}]}}];';
        (new jpscripter($context))->run_script();

        $this->assertSame(['ref' => 'xs'], $context->outputvars['plotdefs'][0]['figure']['data'][0]['x']);
        $this->assertSame([4, 5, 6], json_decode(json_encode(
            $context->outputvars['plotdefs'][0]['figure']['data'][0]['y']
        ), true));
        $plots = $context->get_plots();
        $this->assertSame([0, 1, 2], json_decode(json_encode($plots['dynamic']['figure']['data'][0]['x']), true));

        $context->outputvars['xs'] = [7, 8, 9];
        $this->assertSame([7, 8, 9], $context->get_plots()['dynamic']['figure']['data'][0]['x']);
    }

    /**
     * Verify changed variable does not replace earlier plot value.
     *
     * This test exercises persistent plot definitions, bindings and attempt render snapshots using the concrete
     * fixture values below.
     * Its assertions protect against IDE, preview and final question rendering materializing different plot data.
     */
    public function test_changed_variable_does_not_replace_earlier_plot_value(): void {
        $context = new jpscontext();
        $context->script = 'xs = [0, 1]; plotdefs = [{name: "snapshot", ' .
            'samples: [{x_data: xs}]}]; xs = [8, 9];';
        (new jpscripter($context))->run_script();

        $this->assertSame([0, 1], json_decode(json_encode(
            $context->outputvars['plotdefs'][0]['samples'][0]['x_data']
        ), true));
        $this->assertSame([0, 1], json_decode(json_encode(
            $context->get_plots()['snapshot']['samples'][0]['x_data']
        ), true));
    }

    /**
     * Verify plot name reference is resolved before indexing.
     *
     * This test exercises persistent plot definitions, bindings and attempt render snapshots using the concrete
     * fixture values below.
     * Its assertions protect against IDE, preview and final question rendering materializing different plot data.
     */
    public function test_plot_name_reference_is_resolved_before_indexing(): void {
        $context = new jpscontext();
        $context->script = 'plotname = "named"; plotdefs = [{name: plotname, samples: []}];';
        (new jpscripter($context))->run_script();

        $this->assertSame(['ref' => 'plotname'], $context->outputvars['plotdefs'][0]['name']);
        $this->assertSame('named', $context->get_plots()['named']['name']);
    }

    /**
     * Verify legacy plot binding is still readable.
     *
     * This test exercises persistent plot definitions, bindings and attempt render snapshots using the concrete
     * fixture values below.
     * Its assertions protect against IDE, preview and final question rendering materializing different plot data.
     */
    public function test_legacy_plot_binding_is_still_readable(): void {
        $plots = jpscontext::extract_plots([
            'xs' => [1, 2],
            'plotdefs' => [['name' => 'legacy', 'samples' => [['x_data' => ['$jpsref' => 'xs']]]]],
        ]);

        $this->assertSame([1, 2], $plots['legacy']['samples'][0]['x_data']);
    }

    /**
     * Verify embed plot preserves plotly definition.
     *
     * This test exercises persistent plot definitions, bindings and attempt render snapshots using the concrete
     * fixture values below.
     * Its assertions protect against IDE, preview and final question rendering materializing different plot data.
     */
    public function test_embed_plot_preserves_plotly_definition(): void {
        global $CFG;
        require_once(__DIR__ . '/../question.php');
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
        $scopehtml = \qtype_numericaljps_question::insert_plot_in_text('[plot-function]', 'function', [
            'piecewiseFunctions' => [['expr' => 'Ac * cos(2 * fc * pi * x)']],
        ], ['Ac' => 5, 'fc' => 100, 'secret' => 999]);
        preg_match('/data-jpsplotvars="([^"]+)"/', $scopehtml, $scopematches);
        $this->assertSame(
            ['Ac' => 5, 'fc' => 100],
            json_decode(rawurldecode($scopematches[1]), true, 512, JSON_THROW_ON_ERROR)
        );
    }

    /**
     * Verify inline plot widget is rendered with saved image properties.
     *
     * This test exercises persistent plot definitions, bindings and attempt render snapshots using the concrete
     * fixture values below.
     * Its assertions protect against IDE, preview and final question rendering materializing different plot data.
     */
    public function test_inline_plot_widget_is_rendered_with_saved_image_properties(): void {
        require_once(__DIR__ . '/../question.php');
        $source = '<p>Before <span class="jps-inline-plot" data-jps-plot="chart" '
            . 'data-jps-width="640" data-jps-height="360" data-jps-alt="Power &amp; time" '
            . 'data-jps-align="right" '
            . 'contenteditable="false">[plot-chart]</span> after.</p>';
        $definition = ['engine' => 'plotly', 'figure' => ['data' => [], 'layout' => []]];

        $html = \qtype_numericaljps_question::insert_plot_in_text($source, 'chart', $definition, [], [], []);

        $this->assertStringNotContainsString('jps-inline-plot"', $html);
        $this->assertStringNotContainsString('[plot-chart]', $html);
        $this->assertStringContainsString('<span class="jps-inline-plot-rendered"', $html);
        $this->assertStringContainsString('display:block;width:100%;height:100%', $html);
        $this->assertStringContainsString('aria-label="Power &amp; time"', $html);
        $this->assertStringContainsString('width:640px;height:360px', $html);
        $this->assertStringContainsString('float:right;margin:0 0 .5em .75em', $html);
        preg_match('/data-mathplotwidget="([^"]+)"/', $html, $matches);
        $decoded = json_decode(rawurldecode($matches[1]), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame(640, $decoded['figure']['layout']['width']);
        $this->assertSame(360, $decoded['figure']['layout']['height']);
    }
}
