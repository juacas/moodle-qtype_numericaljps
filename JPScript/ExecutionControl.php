<?php
// This file is part of Moodle - https://moodle.org/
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

namespace qtype_numericaljps\jpscript;

use InvalidArgumentException;
use RuntimeException;

/**
 * Describes the jpscript execution control.
 *
 * Limits one JPScript execution by steps, elapsed wall-clock time, or both.
 */
final class JPScriptExecutionControl {
    /** @var int Executed steps. */
    private int $steps = 0;
    /** @var float|null First-step timestamp. */
    private ?float $startedat = null;

    /**
     * Handles construct.
     */
    private function __construct(
        /** @var int|null Maximum step count. */
        private readonly ?int $maxsteps,
        /** @var float|null Maximum duration in seconds. */
        private readonly ?float $maxseconds,
        /** @var int Maximum generated value size. */
        private readonly int $maxgeneratedsize
    ) {
    }

    /**
     * Handles from limits.
     *
     * Create a control from independent limits. Zero or null disables that limit.
     */
    public static function fromlimits(
        ?int $maxsteps,
        ?float $maxseconds,
        float $timemultiplier = 1.0,
        ?int $maxgeneratedsize = null
    ): self {
        if (!is_finite($timemultiplier) || $timemultiplier <= 0) {
            throw new InvalidArgumentException('El multiplicador de tiempo debe ser positivo.');
        }
        if ($maxsteps !== null && $maxsteps < 0) {
            throw new InvalidArgumentException('El límite de pasos no puede ser negativo.');
        }
        if ($maxseconds !== null && (!is_finite($maxseconds) || $maxseconds < 0)) {
            throw new InvalidArgumentException('El límite de tiempo no puede ser negativo.');
        }
        $maxsteps = $maxsteps ?: null;
        $maxseconds = $maxseconds ? $maxseconds * $timemultiplier : null;
        if ($maxsteps === null && $maxseconds === null) {
            throw new InvalidArgumentException('Debe definirse al menos un límite de ejecución.');
        }
        $maxgeneratedsize ??= self::configuredgeneratedsizelimit();
        if ($maxgeneratedsize < 1) {
            throw new InvalidArgumentException('El límite de datos generados debe ser positivo.');
        }
        return new self($maxsteps, $maxseconds, $maxgeneratedsize);
    }

    /**
     * A bare positive integer means steps; a positive number followed by ms or s means time.
     * The multiplier only applies to time limits, never to step limits.
     */
    public static function fromsetting(string $setting, float $timemultiplier = 1.0): self {
        if (!is_finite($timemultiplier) || $timemultiplier <= 0) {
            throw new InvalidArgumentException('El multiplicador de tiempo debe ser positivo.');
        }
        $setting = trim($setting);
        if (preg_match('/^[1-9][0-9]*$/D', $setting)) {
            $steps = filter_var($setting, FILTER_VALIDATE_INT);
            if ($steps === false) {
                throw new InvalidArgumentException('El límite de pasos no es válido.');
            }
            return self::fromlimits($steps, null, $timemultiplier);
        }
        if (preg_match('/^([0-9]+(?:\.[0-9]+)?)(ms|s)$/D', $setting, $match)) {
            $seconds = (float)$match[1] * ($match[2] === 'ms' ? 0.001 : 1);
            if (is_finite($seconds) && $seconds > 0) {
                return self::fromlimits(null, $seconds, $timemultiplier);
            }
        }
        throw new InvalidArgumentException('Use un número positivo de pasos, o un tiempo como 500ms o 2s.');
    }

    /**
     * Handles step.
     */
    public function step(): void {
        if ($this->startedat === null) {
            $this->startedat = microtime(true);
        }
        $this->steps++;
        if ($this->maxsteps !== null && $this->steps > $this->maxsteps) {
            throw new RuntimeException('Límite de pasos excedido');
        }
        if ($this->maxseconds !== null && microtime(true) - $this->startedat >= $this->maxseconds) {
            throw new RuntimeException('Tiempo máximo de ejecución excedido');
        }
    }

    /**
     * Gets step count.
     */
    public function getstepcount(): int {
        return $this->steps;
    }

    /**
     * Gets max steps.
     */
    public function getmaxsteps(): ?int {
        return $this->maxsteps;
    }

    /**
     * Gets max seconds.
     */
    public function getmaxseconds(): ?float {
        return $this->maxseconds;
    }

    /**
     * Gets max generated size.
     */
    public function getmaxgeneratedsize(): int {
        return $this->maxgeneratedsize;
    }

    /**
     * Handles or.
     *
     * Reject an allocation before a function or operator creates it.
     */
    public function assertgeneratedsize(int $size): void {
        if ($size < 0 || $size > $this->maxgeneratedsize) {
            throw new RuntimeException("Límite de datos generados excedido ({$this->maxgeneratedsize}).");
        }
    }

    /**
     * Handles assert value within limits.
     *
     * Check strings and collection results at the runtime boundary.
     */
    public function assertvaluewithinlimits($value): void {
        if (is_string($value)) {
            $length = function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
            $this->assertgeneratedsize($length);
            return;
        }
        if (is_array($value)) {
            $count = 0;
            $pending = [$value];
            while ($pending) {
                $current = array_pop($pending);
                foreach ($current as $item) {
                    $count++;
                    $this->assertgeneratedsize($count);
                    if (is_array($item)) {
                        $pending[] = $item;
                    } else if (is_string($item)) {
                        $length = function_exists('mb_strlen') ? mb_strlen($item, 'UTF-8') : strlen($item);
                        $this->assertgeneratedsize($length);
                    }
                }
            }
        }
    }

    /**
     * Handles configured generated size limit.
     */
    private static function configuredgeneratedsizelimit(): int {
        if (defined('MOODLE_INTERNAL') && function_exists('get_config')) {
            $configured = get_config('qtype_numericaljps', 'executionmaxgeneratedsize');
            if ($configured !== false && (int)$configured > 0) {
                return (int)$configured;
            }
        }
        return 20000;
    }
}
