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

/* =======================
 *  ENVIRONMENT (scopes)
 * ======================= */
/**
 * Provides the handles environment implementation.
 */
class Environment {
    /** @var array<int,array<string,mixed>> */
    private array $scopes = [];

    /**
     * Handles construct.
     */
    public function __construct(array $globals = []) {
        $this->scopes[] = $globals; // Scope 0 = global.
    }

    /**
     * Handles push scope.
     */
    public function pushscope(array $initial = []): void {
        $this->scopes[] = $initial;
    }

    /**
     * Handles pop scope.
     */
    public function popscope(): void {
        array_pop($this->scopes);
    }

    /**
     * Handles get.
     */
    public function get(string $name) {
        for ($i = count($this->scopes) - 1; $i >= 0; $i--) {
            if (array_key_exists($name, $this->scopes[$i])) {
                return $this->scopes[$i][$name];
            }
        }
        return null;
    }

    /**
     * Sets local.
     */
    public function setlocal(string $name, $value): void {
        $idx = count($this->scopes) - 1;
        $this->scopes[$idx][$name] = $value;
    }

    /**
     * Sets in current.
     */
    public function setincurrent(string $name, $value): void {
        $this->setlocal($name, $value);
    }

    /**
     * Sets global.
     */
    public function setglobal(string $name, $value): void {
        $this->scopes[0][$name] = $value;
    }

    /**
     * Handles unset global.
     */
    public function unsetglobal(string $name): void {
        unset($this->scopes[0][$name]);
    }

    /**
     * Gets global.
     */
    public function getglobal(string $name) {
        return $this->scopes[0][$name] ?? null;
    }

    /**
     * Handles all globals.
     */
    public function allglobals(): array {
        return $this->scopes[0];
    }

    /**
     * Handles dump.
     */
    public function dump(): array {
        return ['scopes' => $this->scopes];
    }
}
