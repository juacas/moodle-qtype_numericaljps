<?php
// This file is part of Moodle - http://moodle.org/.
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

/**
 * Numerical JPScript component implementation.
 *
 * @package    qtype_numericaljps
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace qtype_numericaljps\local;

use qtype_numericaljps\jpscontext;


/**
 * Immutable render state for one JPScript attempt.
 *
 * Consumers deliberately receive this object instead of the individual storage
 * fields, so adding render metadata does not change other question types.
 */
final class attempt_render_snapshot {
    /**
     * Defines the field_vars value.
     */
    public const FIELD_VARS = '_jps_vars';
    /**
     * Defines the field_plots value.
     */
    public const FIELD_PLOTS = '_jps_plots';
    /**
     * Defines the field_version value.
     */
    public const FIELD_VERSION = '_jps_version';
    /**
     * Defines the field_context_id value.
     */
    public const FIELD_CONTEXT_ID = '_jpscontextid';
    /**
     * Defines the field_function_definitions value.
     */
    public const FIELD_FUNCTION_DEFINITIONS = '_jps_plot_function_definitions';
    /**
     * Defines the field_function_vars value.
     */
    public const FIELD_FUNCTION_VARS = '_jps_plot_function_vars';

    /**
     * Handles construct.
     */
    public function __construct(
        /** @var array Output variables. */
        private readonly array $outputvars,
        /** @var array Plot definitions. */
        private readonly array $plots,
        /** @var int Context version. */
        private readonly int $version,
        /** @var int Context record identifier. */
        private readonly int $contextid,
        /** @var array Compiled function definitions. */
        private readonly array $functiondefinitions,
        /** @var array Function scalar variables. */
        private readonly array $functionvars
    ) {
    }

    /**
     * Handles from context.
     *
     * Build the complete snapshot produced by a context execution.
     */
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

    /**
     * Handles empty.
     *
     * Empty but valid snapshot for questions without an executable context.
     */
    public static function empty(array $outputvars = [], int $version = 0, int $contextid = 0): self {
        return new self($outputvars, [], $version, $contextid, [], []);
    }

    /**
     * Handles state fields.
     *
     * Names used to persist the snapshot in Moodle question attempt state.
     */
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

    /**
     * Handles to state.
     *
     * Serialize to Moodle question attempt state.
     */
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

    /**
     * Handles outputvars.
     */
    public function outputvars(): array {
        return $this->outputvars;
    }

    /**
     * Handles plots.
     */
    public function plots(): array {
        return $this->plots;
    }

    /**
     * Handles version.
     */
    public function version(): int {
        return $this->version;
    }

    /**
     * Handles contextid.
     */
    public function contextid(): int {
        return $this->contextid;
    }

    /**
     * Handles functiondefinitions.
     */
    public function functiondefinitions(): array {
        return $this->functiondefinitions;
    }

    /**
     * Handles functionvars.
     */
    public function functionvars(): array {
        return $this->functionvars;
    }
}
