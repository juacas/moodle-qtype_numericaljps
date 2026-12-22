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
// along with Moodle.  If not, see <http://www.gnu.org/licenses/>.

/**
 * Numericaljps question definition class.
 *
 * @package    qtype_numericaljps
 * @subpackage numericaljps
 * @copyright  2009 The Open University
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

use qtype_numericaljps\jpscript\Complex;
use qtype_numericaljps\jpscript\JPScripter;
use qtype_numericaljps\jpscript\JPScriptAnswerExpression;
use qtype_numericaljps\jpscontext;
use qtype_numericaljps\jpscontextmanager;
use qtype_numericaljps\local\jps_context_service;

defined('MOODLE_INTERNAL') || die();

require_once($CFG->dirroot . '/question/type/questionbase.php');

/**
 * Represents a numericaljps question.
 *
 * @copyright  2009 The Open University
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class qtype_numericaljps_question extends question_graded_automatically {
    /** @var array of jpscript variables. */
    public $vars = [];
    /** @var array Plot definitions saved with the attempt. */
    public $plots = [];
    /** @var array of question_answer. */
    public $answers = [];

    /** @var int one of the constants UNITNONE, UNITRADIO, UNITSELECT or UNITINPUT. */
    public $unitdisplay;
    /** @var int one of the constants UNITGRADEDOUTOFMARK or UNITGRADEDOUTOFMAX. */
    public $unitgradingtype;
    /** @var number the penalty for a missing or unrecognised unit. */
    public $unitpenalty;
    /** @var bool whether the units come before or after the number */
    public $unitsleft;
    /** @var bool whether to show the units in the question text */
    public $showunits;
    /** @var int jpscontextid and vars. */
    public $jpscontextid = null;
    /** @var int context last ran version */
    public $runversion = 0;
    /** @var bool Whether responses prefixed with = may contain a safe expression. */
    public $allowanswerexpressions = false;
    /** @var qtype_numericaljps_answer_processor */
    public $ap;

    /**
     * Gets expected data.
     */
    public function get_expected_data() {
        $expected = ['answer' => PARAM_RAW_TRIMMED];
        if ($this->has_separate_unit_field()) {
            $expected['unit'] = PARAM_RAW_TRIMMED;
        }
        return $expected;
    }

    /**
     * Handles process response value.
     *
     * Parse an ordinary response or evaluate its explicitly prefixed expression first.
     */
    public function process_response_value(
        ?string $response,
        ?string $separateunit = null,
        bool $throw = false
    ): array {
        if (!$this->allowanswerexpressions || $response === null || !str_starts_with(ltrim($response), '=')) {
            return $this->ap->apply_units($response, $separateunit);
        }
        try {
            require_once(__DIR__ . '/JPScript/AnswerExpression.php');
            [$expressionresponse, $inlineunit] = $this->ap->split_answer_expression($response, $separateunit);
            $value = JPScriptAnswerExpression::evaluateresponse($expressionresponse);
            $number = JPScriptAnswerExpression::totext($value);
            if ($separateunit === null && $inlineunit !== '') {
                $number = $this->ap->add_unit($number, $inlineunit);
            }
            return $this->ap->apply_units($number, $separateunit);
        } catch (Throwable $error) {
            if ($throw) {
                throw $error;
            }
            return [null, null, null];
        }
    }
    /**
     * Checks whether separate unit field.
     */
    public function has_separate_unit_field() {
        return $this->unitdisplay == qtype_numericaljps::UNITRADIO ||
                $this->unitdisplay == qtype_numericaljps::UNITSELECT;
    }

    /**
     * Utility: compute variables using a shared var generator.
     * If version of jpscontext is less than minversion, do not run and return null.
     *
     * @param stdClass $question
     * @param question_attempt_step $step
     * @param mixed $variant
     * @param int $minversion minimum version of jpscontext to run.
     * @param int|null $questionusageid Persisted usage ID, when available.
     * @return jpscontext|null the executed jpscontext or null if not ran due to version.
     */
    public static function compute_attempt_variables(
        $question,
        question_attempt_step $step,
        $variant,
        $minversion = 0,
        ?int $questionusageid = null
    ): jpscontext|null {

        // Load context.
        $jpscontext = jpscontextmanager::get_context_by_id((int)$question->jpscontextid);
        if (!$jpscontext) {
            return null; // No context found.
        }
        // Check version. Avoid recompute if jpscontext hasn't changed.
        $ctxversion = (int)$jpscontext->version;
        if ($ctxversion < $minversion) {
            return null;
        }
        // Gather attempt-related vars.
        $user = core_user::get_user($step->get_user_id());
        $jpscontext = jpscontextmanager::add_default_initial_vars(
            jpscontext: $jpscontext,
            step: $step,
            question: $question,
            user: $user,
            questionusageid: $questionusageid
        );
        // Run script.
        $scripter = new qtype_numericaljps\jpscripter($jpscontext);
        $scripter->run_script(true);
        $runtimeinfo = $jpscontext->runtimeinfo ?? null;
        if (!empty($runtimeinfo->terminated) || !empty($runtimeinfo->error)) {
            // Do not initialise or persist a question step with values from a
            // partially executed script. Moodle saves attempts only after
            // question initialisation succeeds.
            $reason = $runtimeinfo->error ?? $runtimeinfo->reason ?? get_string('unknownerror', 'error');
            throw new \moodle_exception('attemptscriptfailed', 'qtype_numericaljps', '', $reason);
        }
        return $scripter->get_context();
    }

    /**
     * Get variables from question_attempt_step state.
     * @param mixed $step
     * @return array
     */
    protected function get_step_vars(?question_attempt_step $step): array {
        if (!$step) {
            return [];
        }
        if ($this->vars) {
            return $this->vars;
        }
        $json = $step->get_qt_var('_jps_vars');
        if (!$json) {
            return [];
        }
        $this->vars = json_decode($json, true);
        return is_array($this->vars) ? $this->vars : [];
    }

    /**
     * Handles context attempt state.
     *
     * Shared snapshot for numericaljps and embedded majpscript questions.
     */
    public static function context_attempt_state(jpscontext $ctx): array {
        return jps_context_service::attempt_state($ctx);
    }

    /**
     * Handles get step plot functions.
     *
     * Restore derived plot functions saved with this attempt.
     */
    public static function get_step_plot_functions(?question_attempt_step $step): array {
        $definitions = json_decode((string)($step ? $step->get_qt_var('_jps_plot_function_definitions') : ''), true);
        $variables = json_decode((string)($step ? $step->get_qt_var('_jps_plot_function_vars') : ''), true);
        return [is_array($definitions) ? $definitions : [], is_array($variables) ? $variables : []];
    }

    /**
     * Handles get step plots.
     *
     * Restore saved plot records without reading a newer context definition.
     */
    public static function get_step_plots(?question_attempt_step $step): array {
        $plots = json_decode((string)($step ? $step->get_qt_var('_jps_plots') : ''), true);
        return is_array($plots) ? $plots : [];
    }

    /**
     * Get one consistent set of saved plot records, function definitions and scopes for rendering.
     * Older question attempts may predate the derived function metadata fields, so regenerate only
     * the missing entries from the current source and the values and plot records saved with the step.
     * @param question_attempt_step|null $step Attempt step.
     * @return array{plots: array, functiondefinitions: array, functionvars: array}
     */
    public static function get_step_plot_render_data_for_context(
        ?question_attempt_step $step,
        int $contextid,
        array $outputvars
    ): array {
        $plots = self::get_step_plots($step);
        [$definitions, $scopes] = self::get_step_plot_functions($step);
        $rendercontext = new jpscontext();
        $rendercontext->outputvars = $outputvars;
        $rendercontext->plots = $plots;
        $expectedplots = $rendercontext->get_plots();
        $missing = [];
        foreach (array_keys($expectedplots) as $name) {
            $definition = $expectedplots[$name];
            $hasfunctionexpressions = !empty($definition['piecewiseFunctions']);
            // Attempts created while function compilation was unavailable may
            // contain valid keys with empty metadata. Treat those as incomplete
            // too; otherwise an old empty list permanently masks the functions
            // that the current script can compile (for example s(x)).
            if (
                !array_key_exists($name, $definitions) || !array_key_exists($name, $scopes) ||
                    (empty($definitions[$name]) && $hasfunctionexpressions)
            ) {
                $missing[] = $name;
            }
        }
        $sourcecontextid = (int)($step ? $step->get_qt_var('_jpscontextid') : 0);
        if ($sourcecontextid <= 0) {
            $sourcecontextid = $contextid;
        }
        if ($missing && $sourcecontextid > 0) {
            $sourcecontext = jpscontextmanager::get_context_by_id($sourcecontextid);
            if ($sourcecontext) {
                $rendercontext->script = $sourcecontext->script ?? '';
                $derived = $rendercontext->get_plot_render_data();
                foreach ($missing as $name) {
                    // Prefer a recovered non-empty compilation over stale empty
                    // snapshot data. Keep snapshot metadata when the plot only
                    // uses built-in Math.js functions.
                    if (!empty($derived['functiondefinitions'][$name])) {
                        $definitions[$name] = $derived['functiondefinitions'][$name];
                        $scopes[$name] = $derived['functionvars'][$name] ?? [];
                    }
                    if (!array_key_exists($name, $definitions) && array_key_exists($name, $derived['functiondefinitions'])) {
                        $definitions[$name] = $derived['functiondefinitions'][$name];
                    }
                    if (!array_key_exists($name, $scopes) && array_key_exists($name, $derived['functionvars'])) {
                        $scopes[$name] = $derived['functionvars'][$name];
                    }
                }
            }
        }
        return ['plots' => $plots, 'functiondefinitions' => $definitions, 'functionvars' => $scopes];
    }

    /**
     * Handles start attempt.
     */
    public function start_attempt(question_attempt_step $step, $variant) {
        $step->set_qt_var(
            '_separators',
            $this->ap->get_point() . '$' . $this->ap->get_separator()
        );
        // Add jpscript vars if step does not already have them.
        // An embedded MAJPScript answer sees the snapshot already written by
        // its parent through the step adapter. Reuse it instead of executing
        // the same context and attempting to persist prefixed copies.
        $executedctx = jps_context_service::has_attempt_snapshot($step)
            ? null
            : self::compute_attempt_variables($this, $step, $variant, 0);
        if ($executedctx !== null) {
            $snapshot = jps_context_service::snapshot_from_context($executedctx);
            jps_context_service::write_attempt_snapshot($step, $snapshot);
        } else {
            $snapshot = jps_context_service::snapshot_from_attempt(
                $step,
                (int)$this->jpscontextid
            );
        }
        $this->vars = $snapshot->outputvars();
        $this->plots = $snapshot->plots();
        $this->runversion = $snapshot->version();
        jps_context_service::render_snapshot_question($this, $snapshot);
    }
    /**
     * Apply attempt state to question.
     * Get vars from step and apply to question text.
     */
    public function apply_attempt_state(question_attempt_step $step) {
        $separators = explode('$', (string)$step->get_qt_var('_separators'), 2);
        $point = $separators[0] ?? $this->ap->get_point();
        $separator = $separators[1] ?? $this->ap->get_separator();
        $this->ap->set_characters($point, $separator);
        $snapshot = jps_context_service::snapshot_from_attempt(
            $step,
            (int)$this->jpscontextid
        );
        $this->vars = $snapshot->outputvars();
        $this->plots = $snapshot->plots();
        $this->runversion = $snapshot->version();
        jps_context_service::render_snapshot_question($this, $snapshot);
    }
    /**
     * Updates attempt state data for new version.
     */
    public function update_attempt_state_data_for_new_version(
        question_attempt_step $oldstep,
        question_definition $oldquestion
    ) {
        $result = parent::update_attempt_state_data_for_new_version($oldstep, $oldquestion);
        $snapshot = jps_context_service::snapshot_from_attempt(
            $oldstep,
            (int)($this->jpscontextid ?? 0)
        );
        $result = jps_context_service::merge_attempt_state($result, $snapshot);
        // Moodle invokes this hook while regrading against another question
        // object. Refresh here so it also works without changes to Moodle core.
        return jps_context_service::refresh_attempt_state_for_regrade($this, $oldstep, $result);
    }

    /**
     * Updates attempt state data for regrade.
     */
    public function update_attempt_state_data_for_regrade(
        array $data,
        question_attempt_step $oldstep
    ): array {
        return jps_context_service::refresh_attempt_state_for_regrade($this, $oldstep, $data);
    }

    /**
     * Replaces all placeholders in different parts of the question.
     * @param question_definition $question Question to update.
     * @param array $vars
     * @param array|null $plotrecords Shared plot records, or the question's own plots by default.
     * @return void
     */
    public static function apply_placeholders_to_question(
        $question,
        array $vars,
        ?array $plotrecords = null,
        array $functiondefinitions = [],
        array $plotfunctionvars = []
    ) {
        // Subtitute placeholders in texts and answers.
        $plots = $plotrecords ?? $question->plots ?? [];
        $question->questiontext = self::apply_placeholders_to_text(
            $question->questiontext,
            $vars,
            $plots,
            $functiondefinitions,
            $plotfunctionvars
        );
        $question->generalfeedback = self::apply_placeholders_to_text(
            $question->generalfeedback,
            $vars,
            $plots,
            $functiondefinitions,
            $plotfunctionvars
        );
        foreach ($question->answers ?? [] as $answer) {
            // Answers are data, not HTML. Tables are useful in question text,
            // but a short-text answer must use the same plain representation
            // that JPScript's print() produces for vectors and matrices.
            $answer->answer = self::apply_placeholders_to_answer($answer->answer, $vars);
            $answer->feedback = self::apply_placeholders_to_text(
                $answer->feedback,
                $vars,
                $plots,
                $functiondefinitions,
                $plotfunctionvars
            );
        }
        // Question hints.
        foreach ($question->hints as $hint) {
            $hint->hint = self::apply_placeholders_to_text(
                $hint->hint,
                $vars,
                $plots,
                $functiondefinitions,
                $plotfunctionvars
            );
        }
    }

    /**
     * Replace answer placeholders without adding presentation markup.
     *
     * @param string $answer Stored answer text.
     * @param array $vars Final output variables.
     * @return string Answer text after substitution.
     */
    public static function apply_placeholders_to_answer($answer, array $vars): string {
        global $CFG;
        require_once($CFG->dirroot . '/question/type/numericaljps/classes/jpscripter.php');

        $placeholders = [];
        foreach (jpscontext::plain_vars('', $vars) as $name => $value) {
            if ($name === 'plotdefs') {
                continue;
            }
            $placeholders['[' . $name . ']'] = is_object($value) && !$value instanceof \qtype_numericaljps\jpscript\Complex
                ? JPScripter::tostring((array)$value)
                : JPScripter::tostring($value);
        }
        return str_replace(array_keys($placeholders), array_values($placeholders), (string)$answer);
    }
    /**
     * Insert mathPlotWidget.
     * Plots are defined in var 'plotdefs' as an array of plot definitions.
     * Each plot definition must have a 'name' field.
     * Placeholders in text are of the form $plot[plotname].
     * @param mixed $text
     * @param array<mixed> $plots
     * @return string
     */
    public static function apply_mathplot_widgets(
        $text,
        $plots,
        array $functionvars = [],
        array $functiondefinitions = [],
        array $plotfunctionvars = []
    ): string {
        global $PAGE;
        if (isset($PAGE->requires)) {
            $PAGE->requires->strings_for_js([
                'jpside_plotfullscreen', 'jpside_plotrestore', 'jpside_externalplot', 'jpside_iframeratioinvalid',
                'jpside_iframeurlrequired', 'jpside_iframeurlinvalid', 'jpside_iframeprotocolinvalid',
                'jpside_iframeparamsobject', 'jpside_iframeparamname', 'jpside_plotdisplayerror',
                'jpside_mathplotfunctionerror',
            ], 'qtype_numericaljps');
        }
        foreach ($plots as $plotname => $plotdef) {
            $text = self::insert_plot_in_text(
                $text,
                $plotname,
                $plotdef,
                $functionvars,
                $functiondefinitions[$plotname] ?? [],
                $plotfunctionvars[$plotname] ?? null
            );
        }
        return $text;
    }
    /**
     * Embed plot definition in text.
     * @param mixed $text
     * @param mixed $plotname
     * @param mixed $plotdef
     * @return array|string
     */
    public static function insert_plot_in_text(
        $text,
        $plotname,
        $plotdef,
        array $functionvars = [],
        array $functiondefinitions = [],
        ?array $plotfunctionvars = null
    ) {
        $placeholder = '[plot-' . $plotname . ']';
        $render = static function (?array $properties = null) use (
            $plotname,
            $plotdef,
            $functionvars,
            $functiondefinitions,
            $plotfunctionvars
): string {
            if (isset($plotdef['__error'])) {
                return html_writer::tag(
                    'div',
                    get_string(
                        'plotdefinitionerror',
                        'qtype_numericaljps',
                        (object)['name' => $plotname, 'error' => $plotdef['__error']]
                    ),
                    ['class' => 'alert alert-warning']
                );
            }
            $definition = $plotdef;
            // Keep compiled functions in the definition used by every renderer.
            if (strtolower((string)($definition['engine'] ?? 'mathplot')) === 'mathplot' && $functiondefinitions) {
                $definition['jpsFunctionDefinitions'] = array_values($functiondefinitions);
            }
            if ($properties) {
                $width = $properties['width'];
                $height = $properties['height'];
                $definition['width'] = $width;
                $definition['height'] = $height;
                if (strtolower((string)($definition['engine'] ?? '')) === 'plotly') {
                    $definition['figure']['layout']['width'] = $width;
                    $definition['figure']['layout']['height'] = $height;
                } else if (($definition['type'] ?? '') === 'iframe') {
                    $definition['aspect-ratio'] = $width . ':' . $height;
                }
            }
            $plotdivid = 'mathplotwidget_' . $plotname . '_' . uniqid();
            $widgetdef = self::encodeURIComponent(json_encode($definition));
            $widgetscope = $plotfunctionvars ?? jpscontext::plot_scope($functionvars, $definition);
            $widgetvars = self::encodeURIComponent(json_encode($widgetscope));
            $widgetfunctiondefs = self::encodeURIComponent(json_encode($functiondefinitions));
            $plottag = $properties ? 'span' : 'div';
            $plotattrs = ['id' => $plotdivid, 'data-mathplotwidget' => $widgetdef,
                'data-jpsplotvars' => $widgetvars, 'data-jpsplotfunctions' => $widgetfunctiondefs];
            if ($properties) {
                $plotattrs['style'] = 'display:block;width:100%;height:100%';
            }
            $div = html_writer::tag($plottag, '', $plotattrs);
            if (!$properties) {
                return $div;
            }
            $style = 'display:inline-block;vertical-align:middle;width:' . $width . 'px;height:' . $height .
                'px;max-width:100%;overflow:hidden';
            if ($properties['align'] === 'left') {
                $style .= ';float:left;margin:0 .75em .5em 0';
            } else if ($properties['align'] === 'right') {
                $style .= ';float:right;margin:0 0 .5em .75em';
            } else if ($properties['align'] === 'center') {
                $style .= ';display:block;clear:both;margin:.5em auto';
            }
            return html_writer::tag('span', $div, [
                'class' => 'jps-inline-plot-rendered',
                'role' => 'img',
                'aria-label' => $properties['alt'] ?: $plotname,
                'style' => $style,
            ]);
        };

        // TinyMCE stores only this small editable wrapper, never the preview DOM.
        // Replace the whole wrapper before replacing legacy plain-text markers.
        $text = preg_replace_callback(
            '~<span\b[^>]*\bdata-jps-plot\s*=\s*(["\'])(.*?)\1[^>]*>.*?</span>~is',
            static function (array $match) use ($plotname, $render): string {
                $name = html_entity_decode($match[2], ENT_QUOTES | ENT_HTML5, 'UTF-8');
                if ($name !== (string)$plotname || !preg_match('~\bjps-inline-plot\b~', $match[0])) {
                    return $match[0];
                }
                $properties = ['width' => 560, 'height' => 320, 'alt' => '', 'align' => ''];
                foreach (['width', 'height', 'alt'] as $field) {
                    if (preg_match('~\bdata-jps-' . $field . '\s*=\s*(["\'])(.*?)\1~is', $match[0], $attribute)) {
                        $value = html_entity_decode($attribute[2], ENT_QUOTES | ENT_HTML5, 'UTF-8');
                        if ($field === 'alt') {
                            $properties[$field] = $value;
                        } else if (ctype_digit($value) && (int)$value >= 120 && (int)$value <= 2400) {
                            $properties[$field] = (int)$value;
                        }
                    }
                }
                if (preg_match('~\bdata-jps-align\s*=\s*(["\'])(.*?)\1~is', $match[0], $attribute)) {
                    $alignment = strtolower(html_entity_decode($attribute[2], ENT_QUOTES | ENT_HTML5, 'UTF-8'));
                    if (in_array($alignment, ['left', 'center', 'right'], true)) {
                        $properties['align'] = $alignment;
                    }
                }
                return $render($properties);
            },
            (string)$text
        );
        return preg_replace_callback(
            '~' . preg_quote($placeholder, '~') . '~',
            static fn(): string => $render(),
            $text
        );
    }
    /**
     * Source - https://stackoverflow.com/a
     * Posted by Gumbo, modified by community. See post 'Timeline' for change history
     * Retrieved 2025-12-04, License - CC BY-SA 3.0
     */
    public static function encodeURIComponent($str) { // phpcs:ignore
        $revert = ['%21' => '!', '%2A' => '*', '%27' => "'", '%28' => '(', '%29' => ')'];
        return strtr(rawurlencode($str), $revert);
    }
    /**
     * Apply placeholeders to text.
     * @param string $text
     * @param array $vars
     * @return string
     */
    public static function apply_placeholders_to_text(
        $text,
        $vars,
        $plotrecords = [],
        array $functiondefinitions = [],
        array $plotfunctionvars = []
    ) {
        // Optional fields such as general feedback may be null on embedded questions.
        $text = (string)$text;
        // Create array of placeholders with dollar signs.
        $placeholders = [];
        // Expand objects and arrays into strings.
        $allvars = jpscontext::plain_vars('', $vars);
        foreach ($allvars as $varname => $value) {
            if ($varname === 'plotdefs') {
                // Skip plot definitions.
                continue;
            }
            if (is_array($value)) {
                // Render as a table.
                $value = self::render_vector_as_table($value);
            }
            $placeholders['[' . $varname . "]"] = $value;
        }
        // Replace all placeholders in text.
        $text = str_replace(array_keys($placeholders), array_values($placeholders), $text);
         // Insert plots in any at marks $plot[plotname].
        if ($plotrecords) {
            $ctx = new jpscontext();
            $ctx->plots = $plotrecords;
            $ctx->outputvars = $vars;
            $text = self::apply_mathplot_widgets(
                $text,
                $ctx->get_plots(),
                $vars,
                $functiondefinitions,
                $plotfunctionvars
            );
        } else {
            $text = self::apply_mathplot_widgets(
                $text,
                jpscontext::extract_plots($vars),
                $vars,
                $functiondefinitions,
                $plotfunctionvars
            );
        }

        return $text;
    }

    /**
     * Render array as a table:
     * If it is an array of arrays, then each entry is a row.
     * If it is an array of scalars, then each entry is a cell in a single row.
     */
    public static function render_vector_as_table(array $vector): string {
        $table = new html_table();
        // Fit table to data.
        $table->attributes['style'] = 'width: auto;';
        // Border black.
        $table->attributes['border'] = '1';

        if (empty($vector)) {
            return '';
        }
        // Check if it is an array of arrays.
        $isarrayofarrays = true;
        foreach ($vector as $entry) {
            if (!is_array($entry)) {
                $isarrayofarrays = false;
                break;
            }
        }
        if ($isarrayofarrays) {
            // Each entry is a row.
            foreach ($vector as $rowname => $rowdata) {
                $row = new html_table_row();
                foreach ($rowdata as $cellname => $celldata) {
                    if (is_array($celldata)) {
                        $celldata = self::render_vector_as_table($celldata);
                    }
                    if (!is_numeric($cellname)) {
                        $celldata = $cellname . ': ' . $celldata;
                    }
                    $cell = new html_table_cell(htmlspecialchars((string)$celldata));
                    $row->cells[] = $cell;
                }
                if (!is_numeric($rowname)) {
                    // Add row name as first cell.
                    $row->cells = array_merge(
                        [new html_table_cell(html_writer::tag('strong', htmlspecialchars((string)$rowname)))],
                        $row->cells
                    );
                }
                $table->data[] = $row;
            }
        } else {
            // Single row with each entry as a cell.
            $row = new html_table_row();
            foreach ($vector as $cellname => $celldata) {
                if (is_array($celldata)) {
                    $celldata = self::render_vector_as_table($celldata);
                }
                if (!is_numeric($cellname)) {
                    $celldata = $cellname . ': ' . $celldata;
                }
                $cell = new html_table_cell($celldata);
                $row->cells[] = $cell;
            }
            $table->data[] = $row;
        }
        return html_writer::table($table);
    }
    /**
     * Produce a plain text summary of a response.
     * @param array $response
     * @return string|null
     */
    public function summarise_response(array $response) {
        if (isset($response['answer'])) {
            $resp = $response['answer'];
        } else {
            $resp = null;
        }

        if ($this->has_separate_unit_field() && !empty($response['unit'])) {
            $resp = $this->ap->add_unit($resp, $response['unit']);
        }

        return $resp;
    }
    /**
     * Constructs a response that could have produced the supplied summary.
     *
     * This is the inverse of summarise_response() and is intended for testing.
     * @param $summary: a string, which might have come from summarise_response
     * @return a response that could have lead to that.
     * @throws coding_exception
     */
    public function un_summarise_response(string $summary) {
        if ($this->has_separate_unit_field()) {
            throw new coding_exception('Sorry, but at the moment un_summarise_response cannot handle the
                has_separate_unit_field case for numericaljps questions.
                    If you need this, you will have to implement it yourself.');
        }

        if (!empty($summary)) {
            return ['answer' => $summary];
        } else {
            return [];
        }
    }

    /**
     * Generate a brief, plain-text, summary of the correct answer to this question.
     * This is used by various reports, and can also be useful when testing.
     * This method will return null if such a summary is not possible, or
     * inappropriate.
     * @return string|null a plain text summary of the right answer to this question.
     */
    public function get_right_answer_summary() {
        $answer = $this->get_correct_answer();
        if (!$answer) {
            return null;
        }

        $response = str_replace('.', $this->ap->get_point(), $answer->answer);

        if ($this->has_separate_unit_field()) {
            $response = $this->ap->add_unit($response, $this->ap->get_default_unit());
        } else if ($this->unitdisplay == qtype_numericaljps::UNITINPUT) {
            $response = $this->ap->add_unit($response);
        }
        // Add list of vars and values to the summary. Convert arrays/objects to strings. Exclude plotdefs.
        $reportvars = array_filter(
            $this->vars,
            fn($k) => $k !== 'plotdefs',
            ARRAY_FILTER_USE_KEY
        );
        $formatvalue = static function ($value): string {
            if (is_array($value)) {
                return (string)json_encode($value);
            }
            if ($value instanceof \qtype_numericaljps\jpscript\Complex) {
                return strval($value);
            }
            if (is_object($value)) {
                return (string)json_encode(get_object_vars($value));
            }
            return strval($value);
        };
        $response .= ' ( Vars in context = ' .
            implode(
                ', ',
                array_map(
                    fn($key, $value) => "$key=" . $formatvalue($value),
                    array_keys($reportvars),
                    $reportvars
                )
            ) .
        ' )';

        return $response;
    }
    /**
     * Use by many of the behaviours to determine whether the student has provided enough of an answer
     * for the question to be graded automatically, or whether it must be considered aborted.
     * @param $response: responses, as returned by {@link question_attempt_step::get_qt_data()}.
     * @return bool whether this response can be graded.
     */
    public function is_gradable_response(array $response) {
        return array_key_exists('answer', $response) &&
                ($response['answer'] || $response['answer'] === '0' || $response['answer'] === 0);
    }
    /**
     * Used by many of the behaviours, to work out whether the student's response to the question
     * is complete. That is, whether the question attempt should move to the COMPLETE or INCOMPLETE state.
     * @param $response: responses, as returned by {@link question_attempt_step::get_qt_data()}.
     * @return bool whether this response is a complete answer to this question.
     */
    public function is_complete_response(array $response) {
        if (!$this->is_gradable_response($response)) {
            return false;
        }

        [$value, $unit] = $this->process_response_value($response['answer']);
        if (is_null($value)) {
            return false;
        }

        if ($this->unitdisplay != qtype_numericaljps::UNITINPUT && $unit) {
            return false;
        }

        if ($this->has_separate_unit_field() && empty($response['unit'])) {
            return false;
        }

        if ($this->ap->contains_thousands_seaparator($response['answer'])) {
            return false;
        }
        return true;
    }
    /**
     * In situations where is_gradable_response() returns false, this method should generate a description of what the problem is.
     * @param array $response
     * @return string
     */
    public function get_validation_error(array $response) {
        if (!$this->is_gradable_response($response)) {
            return get_string('pleaseenterananswer', 'qtype_numericaljps');
        }

        // Report a locale separator before parsing rejects it as an invalid number.
        if ($this->ap->contains_thousands_seaparator($response['answer'])) {
            return get_string(
                'pleaseenteranswerwithoutthousandssep',
                'qtype_numericaljps',
                $this->ap->get_separator()
            );
        }

        try {
            [$value, $unit] = $this->process_response_value($response['answer'], null, true);
        } catch (Throwable $error) {
            return get_string('invalidanswerexpression', 'qtype_numericaljps', $error->getMessage());
        }
        if (is_null($value)) {
            return get_string('invalidnumber', 'qtype_numericaljps');
        }

        if ($this->unitdisplay != qtype_numericaljps::UNITINPUT && $unit) {
            return get_string('invalidnumbernounit', 'qtype_numericaljps');
        }

        if ($this->has_separate_unit_field() && empty($response['unit'])) {
            return get_string('unitnotselected', 'qtype_numericaljps');
        }

        return '';
    }
    /**
     * Use by many of the behaviours to determine whether the student's response has changed.
     * This is normally used to determine that a new set of responses can safely be discarded.
     * @param array $prevresponse Responses previously recorded for this question.
     * @param $newresponse: the new responses, in the same format.
     * @return bool the two sets of responses are the same - that is whether the new set of responses can safely be discarded.
     */
    public function is_same_response(array $prevresponse, array $newresponse) {
        if (
            !question_utils::arrays_same_at_key_missing_is_blank(
                $prevresponse,
                $newresponse,
                'answer'
            )
        ) {
            return false;
        }

        if ($this->has_separate_unit_field()) {
            return question_utils::arrays_same_at_key_missing_is_blank(
                $prevresponse,
                $newresponse,
                'unit'
            );
        }

        return true;
    }
    /**
     * Returns data that would make this question correct.
     *
     * If several answers are correct, this returns one possibility.
     * If it is not possible to compute a correct response, this method should return null.
     * @return array|array{answer: array|string}
     */
    public function get_correct_response() {
        $answer = $this->get_correct_answer();
        if (!$answer) {
            return [];
        }

        $response = ['answer' => str_replace('.', $this->ap->get_point(), $answer->answer)];

        if ($this->has_separate_unit_field()) {
            $response['unit'] = $this->ap->get_default_unit();
        } else if ($this->unitdisplay == qtype_numericaljps::UNITINPUT) {
            $response['answer'] = $this->ap->add_unit($answer->answer);
        }

        return $response;
    }

    /**
     * Get an answer that contains the feedback and fraction that should be
     * awarded for this response.
     * @param number $value the numericaljps value of a response.
     * @param number $multiplier for the unit the student gave, if any. When no
     *      unit was given, or an unrecognised unit was given, $multiplier will be null.
     * @return question_answer|null the matching answer.
     */
    public function get_matching_answer($value, $multiplier) {
        if (
            is_null($value)
            || $value === ''
            || !(is_numeric($value) || Complex::parse($value, false) instanceof Complex === true )
        ) {
            return null;
        }
        $value = Complex::parse((string)$value, false);

        if (!is_null($multiplier)) {
            $scaledvalue = Complex::multreal($value, $multiplier);
        } else {
            $scaledvalue = $value;
        }
        foreach ($this->answers as $answer) {
            if ($answer->within_tolerance($scaledvalue)) {
                return $answer;
            } else if ($answer->within_tolerance($value)) {
                return $answer;
            }
        }

        return null;
    }

    /**
     * Checks if the provided $multiplier is appropriate for the unit of the given $value,
     * ensuring that multiplying $value by the $multiplier yields the expected $answer.
     *
     * @param qtype_numericaljps_answer $answer The expected result when multiplying $value by the appropriate $multiplier.
     * @param Complex $value The provided value
     * @param float|null $multiplier The multiplier value for the unit of $value.
     * @return bool Returns true if the $multiplier is correct for the unit of $value, false otherwise.
     */
    public function is_unit_right(qtype_numericaljps_answer $answer, Complex $value, ?float $multiplier): bool {
        if (is_null($multiplier)) {
            return false;
        }

        return $answer->within_tolerance(Complex::multreal($value, $multiplier));
    }

    /**
     * Gets correct answer.
     */
    public function get_correct_answer() {
        foreach ($this->answers as $answer) {
            $state = question_state::graded_state_for_fraction($answer->fraction);
            if ($state == question_state::$gradedright) {
                return $answer;
            }
        }
        return null;
    }

    /**
     * Adjust the fraction based on whether the unit was correct.
     * @param number $fraction
     * @param bool $unitisright
     * @return number
     */
    public function apply_unit_penalty($fraction, $unitisright) {
        if ($unitisright) {
            return $fraction;
        }

        if ($this->unitgradingtype == qtype_numericaljps::UNITGRADEDOUTOFMARK) {
            $fraction -= $this->unitpenalty * $fraction;
        } else if ($this->unitgradingtype == qtype_numericaljps::UNITGRADEDOUTOFMAX) {
            $fraction -= $this->unitpenalty;
        }
        return max($fraction, 0);
    }

    /**
     * Handles grade response.
     */
    public function grade_response(array $response) {
        if ($this->has_separate_unit_field()) {
            $selectedunit = $response['unit'];
        } else {
            $selectedunit = null;
        }
        [$value, $unit, $multiplier] = $this->process_response_value(
            $response['answer'],
            $selectedunit
        );
        $complex = $this->to_complex_value($value);

        /** @var qtype_numericaljps_answer $answer */
        $answer = $this->get_matching_answer($complex, $multiplier);
        if (!$answer) {
            return [0, question_state::$gradedwrong];
        }

        $unitisright = $this->is_unit_right($answer, $complex, $multiplier);
        $fraction = $this->apply_unit_penalty($answer->fraction, $unitisright);
        return [$fraction, question_state::graded_state_for_fraction($fraction)];
    }
    /**
     * Categorise the student's response according to the categories defined by get_possible_responses.
     * @param $response: a response, as might be passed to {@link grade_response()}.
     * @return subpartid => {@link question_classified_response} objects. returns an empty array if no analysis is possible.
     */
    public function classify_response(array $response) {
        if (!$this->is_gradable_response(response: $response)) {
            return [$this->id => question_classified_response::no_response()];
        }

        if ($this->has_separate_unit_field()) {
            $selectedunit = $response['unit'];
        } else {
            $selectedunit = null;
        }
        [$value, $unit, $multiplier] = $this->process_response_value($response['answer'], $selectedunit);
        $complex = $this->to_complex_value($value);
        /** @var qtype_numericaljps_answer $ans */
        $ans = $this->get_matching_answer($complex, $multiplier);

        $resp = $response['answer'];
        if ($this->has_separate_unit_field()) {
            $resp = $this->ap->add_unit($resp, $unit);
        }

        if ($value === null) {
            // Invalid response shown as no response (but show actual response).
            return [$this->id => new question_classified_response(null, $resp, 0)];
        } else if (!$ans) {
            // Does not match any answer.
            return [$this->id => new question_classified_response(0, $resp, 0)];
        }

        $unitisright = $this->is_unit_right($ans, $complex, $multiplier);
        return [
            $this->id => new question_classified_response($ans->id, $resp, $this->apply_unit_penalty($ans->fraction, $unitisright)),
        ];
    }
    /**
     * Checks whether the users is allow to be served a particular file.
     * @param $qa: the question attempt being displayed.
     * @param $options: the options that control display of the question.
     * @param mixed $component
     * @param mixed $filearea
     * @param mixed $args
     * @param mixed $forcedownload
     * @return bool
     */
    public function check_file_access($qa, $options, $component, $filearea, $args, $forcedownload) {
        if ($component == 'question' && $filearea == 'answerfeedback') {
            $currentanswer = $qa->get_last_qt_var('answer');
            if ($this->has_separate_unit_field()) {
                $selectedunit = $qa->get_last_qt_var('unit');
            } else {
                $selectedunit = null;
            }
            [$value, $unit, $multiplier] = $this->process_response_value(
                $currentanswer,
                $selectedunit
            );
            $answer = $this->get_matching_answer($this->to_complex_value($value), $multiplier);
            $answerid = reset($args); // Itemid is answer id.
            return $options->feedback && $answer && $answerid == $answer->id;
        } else if ($component == 'question' && $filearea == 'hint') {
            return $this->check_hint_file_access($qa, $options, $args);
        } else {
            return parent::check_file_access(
                $qa,
                $options,
                $component,
                $filearea,
                $args,
                $forcedownload
            );
        }
    }

    /**
     * Convert the processor's backwards-compatible scalar/string result into
     * the value used by complex-number grading.
     *
     * @param mixed $value
     * @return Complex|null
     */
    protected function to_complex_value($value): ?Complex {
        if ($value instanceof Complex) {
            return $value;
        }
        if ($value === null || $value === '') {
            return null;
        }
        $complex = Complex::parse((string)$value, false);
        return $complex instanceof Complex ? $complex : null;
    }

    /**
     * Return the question settings that define this question as structured data.
     *
     * @param question_attempt $qa the current attempt for which we are exporting the settings.
     * @param question_display_options $options the question display options which say which aspects of the question
     * should be visible.
     * @return mixed structure representing the question settings. In web services, this will be JSON-encoded.
     */
    public function get_question_definition_for_external_rendering(question_attempt $qa, question_display_options $options) {
        // This is a partial implementation, returning only the most relevant question settings for now,
        // ideally, we should return as much as settings as possible (depending on the state and display options).

        return [
            'unitgradingtype' => $this->unitgradingtype,
            'unitpenalty' => $this->unitpenalty,
            'unitdisplay' => $this->unitdisplay,
            'unitsleft' => $this->unitsleft,
        ];
    }
}


// Moodle co-locates related API declarations for the question-type loader.
// phpcs:disable PSR1.Classes.ClassDeclaration.MultipleClasses
/**
 * Subclass of {@link question_answer} with the extra information required by
 * the numericaljps question type.
 *
 * @copyright  2009 The Open University
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
class qtype_numericaljps_answer extends question_answer {
// phpcs:enable PSR1.Classes.ClassDeclaration.MultipleClasses
    /** @var float allowable margin of error. */
    public $tolerance;
    /** @var int|string see {@link get_tolerance_interval()} for the meaning of this value. */
    public $tolerancetype = 2;
    // Constants for tolerancetype.
    /**
     * Defines the tolerancetype_relative value.
     */
    public const TOLERANCETYPE_RELATIVE = 1;
    /**
     * Defines the tolerancetype_nominal value.
     */
    public const TOLERANCETYPE_NOMINAL = 2;
    /**
     * Defines the tolerancetype_geometric value.
     */
    public const TOLERANCETYPE_GEOMETRIC = 3;
    /**
     * Model an answer.
     * @param mixed $id
     * @param mixed $answer
     * @param mixed $fraction
     * @param mixed $feedback
     * @param mixed $feedbackformat
     * @param mixed $tolerance
     */
    public function __construct($id, $answer, $fraction, $feedback, $feedbackformat, $tolerance) {
        parent::__construct($id, $answer, $fraction, $feedback, $feedbackformat);

        $this->tolerance = $tolerance;
    }
    /**
     * Calculate interval with Complex.
     * @return array{Complex, Complex}|false
     */
    public function get_tolerance_interval(): array|false {
        $answervalue = Complex::parse((string)$this->answer, false);
        if (! $answervalue instanceof Complex) {
            return false;
        }
        // Check real part.
        [$minr, $maxr] = $this->get_tolerance_interval_real($answervalue->getreal());
        // A real answer has no imaginary tolerance. Otherwise apply the same
        // tolerance rule independently to both components.
        if ($answervalue->getim() == 0.0) {
            $mini = $maxi = 0.0;
        } else {
            [$mini, $maxi] = $this->get_tolerance_interval_real($answervalue->getim());
        }
        return [new Complex($minr, $mini), new Complex($maxr, $maxi)];
    }
    /**
     * Given a reference value, return the tolerance interval
     * as an array with two elements: [min, max].
     * @param number $referencevalue
     * @return array{number, number}
     * @throws coding_exception
     */
    public function get_tolerance_interval_real($referencevalue): array {
        if ($referencevalue === '*') {
            throw new coding_exception('Cannot work out tolerance interval for answer *.');
        }
        if (!is_numeric($referencevalue)) {
            throw new coding_exception('Cannot work out tolerance interval for non-numeric answer ' . $this->answer);
        }
        // Smallest number that, when added to 1, is different from 1.
        $epsilon = pow(10, -1 * ini_get('precision'));

        $tolerancevalue = (string)$this->tolerance;
        if (str_ends_with($tolerancevalue, '%')) {
            $this->tolerancetype = self::TOLERANCETYPE_RELATIVE;
            $tolerance = abs((float)substr($tolerancevalue, 0, -1) / 100.0);
        } else if (str_ends_with($tolerancevalue, 'g')) {
            $this->tolerancetype = self::TOLERANCETYPE_GEOMETRIC;
            $tolerance = abs((float)substr($tolerancevalue, 0, -1) / 100.0);
        } else {
            $tolerance = abs((float)$this->tolerance);
        }
        // We need to add a tiny fraction depending on the set precision to make
        // the comparison work correctly, otherwise seemingly equal values can
        // yield false. See MDL-3225.
        $tolerance = abs($tolerance) + $epsilon;

        switch ($this->tolerancetype) {
            case 1:
            case 'relative':
                $range = abs($referencevalue) * $tolerance;
                return [$referencevalue - $range, $referencevalue + $range];

            case 2:
            case 'nominal':
                // Do not add epsilon itself to a nominal tolerance. At very
                // small reference values that would widen a zero tolerance to
                // roughly 1e-14 and accept clearly different answers.
                $tolerance = abs((float)$this->tolerance) +
                    $epsilon * max(abs((float)$this->tolerance), abs($referencevalue), $epsilon);
                return [$referencevalue - $tolerance, $referencevalue + $tolerance];
            case 3:
            case 'geometric':
                $quotient = 1 + abs($tolerance);
                if ($referencevalue < 0) {
                    return [$referencevalue * $quotient, $referencevalue / $quotient];
                }
                return [$referencevalue / $quotient, $referencevalue * $quotient];

            default:
                throw new coding_exception('Unknown tolerance type ' . $this->tolerancetype);
        }
    }
    /**
     * Check if value is within tolerance.
     * @param Complex $value
     * @return bool
     */
    public function within_tolerance($value): bool {
        if ($this->answer === '*') {
            return true;
        }
        $answervalue = Complex::parse((string)$this->answer, false);
        if (!$answervalue instanceof Complex) {
            return false;
        }
        if (!$value instanceof Complex) {
            if ($value === null || $value === '') {
                return false;
            }
            $value = Complex::parse((string)$value, false);
        }
        if (!$value instanceof Complex) {
            return false;
        }
        // Check real part.
        $interval = $this->get_tolerance_interval();
        if ($interval === false) {
            return false;
        }
        [$min, $max] = $interval;
        if (!($min->getreal() <= $value->getreal() && $value->getreal() <= $max->getreal())) {
            return false;
        }
        // Check imaginary part.
        if (!($min->getim() <= $value->getim() && $value->getim() <= $max->getim())) {
            return false;
        }
        return true;
    }
}
