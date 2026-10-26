<?php
// This file is part of Moodle - http://moodle.org/.

namespace qtype_numericaljps\local;

use qtype_numericaljps\jpscontext;

defined('MOODLE_INTERNAL') || die();

/**
 * Immutable render state for one JPScript attempt.
 *
 * Consumers deliberately receive this object instead of the individual storage
 * fields, so adding render metadata does not change other question types.
 */
final class attempt_render_snapshot {
    public const FIELD_VARS = '_jps_vars';
    public const FIELD_PLOTS = '_jps_plots';
    public const FIELD_VERSION = '_jps_version';
    public const FIELD_CONTEXT_ID = '_jpscontextid';
    public const FIELD_FUNCTION_DEFINITIONS = '_jps_plot_function_definitions';
    public const FIELD_FUNCTION_VARS = '_jps_plot_function_vars';

    public function __construct(
        private readonly array $outputvars,
        private readonly array $plots,
        private readonly int $version,
        private readonly int $contextid,
        private readonly array $functiondefinitions,
        private readonly array $functionvars
    ) {
    }

    /** Build the complete snapshot produced by a context execution. */
    public static function from_context(jpscontext $context): self {
        $renderdata = $context->get_plot_render_data();
        return new self(
            $context->get_outputvars(),
            $context->plots ?? [],
            (int)($context->version ?? 0),
            (int)($context->id ?? 0),
            $renderdata['functiondefinitions'] ?? [],
            $renderdata['functionvars'] ?? []
        );
    }

    /** Empty but valid snapshot for questions without an executable context. */
    public static function empty(array $outputvars = [], int $version = 0, int $contextid = 0): self {
        return new self($outputvars, [], $version, $contextid, [], []);
    }

    /** Names used to persist the snapshot in Moodle question attempt state. */
    public static function state_fields(): array {
        return [
            self::FIELD_VARS,
            self::FIELD_PLOTS,
            self::FIELD_VERSION,
            self::FIELD_CONTEXT_ID,
            self::FIELD_FUNCTION_DEFINITIONS,
            self::FIELD_FUNCTION_VARS,
        ];
    }

    /** Serialize to Moodle question attempt state. */
    public function to_state(): array {
        return [
            self::FIELD_VARS => json_encode($this->outputvars),
            self::FIELD_PLOTS => json_encode($this->plots),
            self::FIELD_VERSION => $this->version,
            self::FIELD_CONTEXT_ID => $this->contextid,
            self::FIELD_FUNCTION_DEFINITIONS => json_encode($this->functiondefinitions),
            self::FIELD_FUNCTION_VARS => json_encode($this->functionvars),
        ];
    }

    public function outputvars(): array {
        return $this->outputvars;
    }

    public function plots(): array {
        return $this->plots;
    }

    public function version(): int {
        return $this->version;
    }

    public function contextid(): int {
        return $this->contextid;
    }

    public function functiondefinitions(): array {
        return $this->functiondefinitions;
    }

    public function functionvars(): array {
        return $this->functionvars;
    }
}
