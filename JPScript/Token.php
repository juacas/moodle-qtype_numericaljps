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
 *  TOKEN
 * ======================= */
/**
 * Provides the handles token implementation.
 */
class Token {
    /** @var string Token type. */
    public string $type;
    /** @var mixed Token value. */
    public $value;
    /** @var int Source line. */
    public int $line;
    /** @var int Source column. */
    public int $col;

    /**
     * Handles construct.
     */
    public function __construct(string $type, $value = null, int $line = 1, int $col = 1) {
        $this->type  = $type;
        $this->value = $value;
        $this->line  = $line;
        $this->col   = $col;
    }
}
