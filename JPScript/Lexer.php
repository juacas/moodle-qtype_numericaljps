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

use RuntimeException;

// Standalone JPScript entry point; it is also loaded by CLI tools before Moodle bootstrap.
// phpcs:disable moodle.Files.MoodleInternal

require_once('Token.php');

/* =======================
 *  LEXER
 * ======================= */

/**
 * Provides the handles lexer implementation.
 */
class Lexer {
    /** @var string Source code. */
    private string $source;
    /** @var int Source length. */
    private int $sourcelength;
    /** @var int Current source offset. */
    private int $pos = 0;
    /** @var int Current source line. */
    private int $line = 1;
    /** @var int Current source column. */
    private int $col = 1;

    /**
     * Handles construct.
     */
    public function __construct(string $source) {
        $this->source = $source;
        $this->sourcelength = mb_strlen($source);
    }

    /**
     * Handles next token.
     */
    public function nexttoken(): Token {
        $this->skipwhitespaceandcomments();
        if ($this->pos >= $this->sourcelength) {
            return new Token('EOF', null, $this->line, $this->col);
        }
        // Get current unicode character.
        $ch = $this->peekchar($this->pos);

        // Numbers (incluye complejos).
        $startsdecimal = $ch === '.' && $this->pos + 1 < $this->sourcelength
            && ctype_digit($this->peekchar($this->pos + 1));
        if (ctype_digit($ch) || $startsdecimal) {
            return $this->readnumberorcomplex();
        }

        // Strings.
        if ($ch === '"' || $ch === "'") {
            return $this->readstring($ch);
        }

        // Identifiers and keywords (incluye constantes 'π' e 'i').
        if (ctype_alpha($ch) || $ch === '_' || $ch === 'π') {
            return $this->readidentorkeyword();
        }

        // Operators and punctuation.
        $startline = $this->line;
        $startcol = $this->col;

        // Two-char operators.
        if ($this->pos + 1 < $this->sourcelength) {
            $two = mb_substr($this->source, $this->pos, 2);
            $type = match ($two) {
                '==' => 'EQ',
                '!=' => 'NEQ',
                '<=' => 'LE',
                '>=' => 'GE',
                '&&' => 'AND',
                '||' => 'OR',
                '++' => 'INCR', // NEW.
                '--' => 'DECR', // NEW.
                '+=' => 'PLUS_EQ', // NEW.
                '-=' => 'MINUS_EQ', // NEW.
                default => null
            };
            if ($type !== null) {
                $this->pos += 2;
                $this->col += 2;
                return new Token($type, $two, $startline, $startcol);
            }
        }

        // Single-char operators.
        $type = match ($ch) {
            '+' => 'PLUS',
            '-' => 'MINUS',
            '*' => 'STAR',
            '/' => 'SLASH',
            '%' => 'MOD',
            '^' => 'POWER',
            '=' => 'ASSIGN',
            '<' => 'LT',
            '>' => 'GT',
            '!' => 'NOT',
            '(' => 'LPAREN',
            ')' => 'RPAREN',
            '{' => 'LBRACE',
            '}' => 'RBRACE',
            '[' => 'LBRACKET',
            ']' => 'RBRACKET',
            ',' => 'COMMA',
            ';' => 'SEMI',
            ':' => 'COLON',
            '.' => 'DOT',
            default => null
        };

        if ($type !== null) {
            $this->pos++;
            $this->col++;
            return new Token($type, $ch, $startline, $startcol);
        }

        throw new RuntimeException("Carácter inesperado '$ch' en línea $startline, columna $startcol");
    }

    /**
     * Handles skip whitespace and comments.
     */
    private function skipwhitespaceandcomments(): void {
        while ($this->pos < $this->sourcelength) {
            $ch = $this->peekchar($this->pos);
            // Whitespace.
            if (ctype_space($ch)) {
                if ($ch === "\n") {
                    $this->line++;
                    $this->col = 1;
                } else {
                    $this->col++;
                }
                $this->pos++;
                continue;
            }

            // Single-line comment.
            if ($ch === '/' && $this->pos + 1 < $this->sourcelength && mb_substr($this->source, $this->pos + 1, 1) === '/') {
                while ($this->pos < $this->sourcelength && $this->peekchar($this->pos) !== "\n") {
                    $this->pos++;
                }
                continue;
            }

            // Hash comment.
            if ($ch === '#') {
                while ($this->pos < $this->sourcelength && $this->peekchar($this->pos) !== "\n") {
                    $this->pos++;
                }
                continue;
            }

            break;
        }
    }

    /**
     * Reads number.
     */
    private function readnumber(): Token {
        $startline = $this->line;
        $startcol = $this->col;
        $num = '';
        while ($this->pos < $this->sourcelength) {
            $ch = $this->peekchar($this->pos);
            if (ctype_digit($ch) || $ch === '.') {
                $num .= $ch;
                $this->pos++;
                $this->col++;
            } else {
                break;
            }
        }
        return new Token('NUMBER', (float)$num, $startline, $startcol);
    }

    /**
     * Reads string.
     */
    private function readstring(string $quote): Token {
        $startline = $this->line;
        $startcol = $this->col;
        $this->pos++; // Skip opening quote.
        $this->col++;
        $str = '';
        while ($this->pos < $this->sourcelength) {
            $ch = $this->peekchar($this->pos);
            if ($ch === $quote) {
                $this->pos++;
                $this->col++;
                break;
            }
            if ($ch === '\\' && $this->pos + 1 < $this->sourcelength) {
                $this->pos++;
                $this->col++;
                $next = $this->peekchar($this->pos);
                $str .= match ($next) {
                    'n' => "\n",
                    't' => "\t",
                    'r' => "\r",
                    '\\' => '\\',
                    '"' => '"',
                    "'" => "'",
                    default => $next
                };
                $this->pos++;
                $this->col++;
                continue;
            }
            if ($ch === "\n") {
                $this->line++;
                $this->col = 1;
            } else {
                $this->col++;
            }
            $str .= $ch;
            $this->pos++;
        }
        return new Token('STRING', $str, $startline, $startcol);
    }

    // Nueva función: leer números reales o complejos.
    /**
     * Reads number or complex.
     */
    private function readnumberorcomplex(): Token {
        $startline = $this->line;
        $startcol = $this->col;

        // Parse float a.
        [$a, $alen] = $this->readfloatfrom($this->pos);
        $this->pos += $alen;
        $this->col += $alen;

        // Caso "bi" sin espacios: realmente es [0, a] si sigue 'i' inmediatamente.
        if ($this->pos < $this->sourcelength && $this->peekchar($this->pos) === 'i') {
            // Forma "bi".
            $this->pos += 1;
            $this->col += 1;
            return new Token('NUMBER', [0.0, (float)$a], $startline, $startcol);
        }

        $afterrealpos = $this->pos;
        $afterrealcol = $this->col;
        // Saltar espacios opcionales.
        $this->skipinlinespaces();

        // Intentar parsear "+ bi" o "- bi".
        $sign = $this->peekchar($this->pos);
        if ($this->pos < $this->sourcelength && ($sign === '+' || $sign === '-')) {
            $this->pos += 1;
            $this->col += 1;

            $this->skipinlinespaces();

            // Leer coeficiente b.
            if ($this->pos < $this->sourcelength) {
                [$b, $blen] = $this->readfloatfrom($this->pos);
                if ($blen > 0) {
                    $this->pos += $blen;
                    $this->col += $blen;

                    // Saltar espacios opcionales.
                    $this->skipinlinespaces();

                    // Debe seguir 'i'.
                    if ($this->pos < $this->sourcelength && $this->peekchar($this->pos) === 'i') {
                        $this->pos += 1;
                        $this->col += 1;
                        $imag = ($sign === '-') ? - (float)$b : (float)$b;
                        return new Token('NUMBER', [(float)$a, $imag], $startline, $startcol);
                    }
                }
            }
        }

        // No era un complejo: dejar espacios y signo para el siguiente token.
        $this->pos = $afterrealpos;
        $this->col = $afterrealcol;
        return new Token('NUMBER', [(float)$a, 0.0], $startline, $startcol);
    }

    // Helper: lee float desde una posición.
    /**
     * Reads float from.
     */
    private function readfloatfrom(int $startpos): array {
        $i = $startpos;
        $len = $this->sourcelength;
        $num = '';
        $hasdigits = false;

        // Optional leading digits/decimal.
        while ($i < $len) {
            $ch = $this->peekchar($i);
            if (ctype_digit($ch)) {
                $num .= $ch;
                $hasdigits = true;
                $i++;
                continue;
            }
            if ($ch === '.' && ($i + 1 < $len) && ctype_digit($this->peekchar($i + 1))) {
                $num .= $ch;
                $i++;
                // Read following digits.
                while ($i < $len && ctype_digit($this->peekchar($i))) {
                    $num .= $this->peekchar($i++);
                    $hasdigits = true;
                }
                break;
            }
            break;
        }

        // Optional exponent part.
        if ($i < $len && ($this->peekchar($i) === 'e' || $this->peekchar($i) === 'E')) {
            $expstart = $i;
            $exp = $this->peekchar($i++);
            if ($i < $len && ($this->peekchar($i) === '+' || $this->peekchar($i) === '-')) {
                $exp .= $this->peekchar($i++);
            }
            $expdigits = '';
            while ($i < $len && ctype_digit($this->peekchar($i))) {
                $expdigits .= $this->peekchar($i++);
            }
            if ($expdigits !== '') {
                $num .= $exp . $expdigits;
                $hasdigits = true;
            } else {
                // Rollback if malformed exponent.
                $i = $expstart;
            }
        }

        if (!$hasdigits) {
            return [0.0, 0];
        }

        return [floatval($num), $i - $startpos];
    }

    /**
     * Handles skip inline spaces.
     */
    private function skipinlinespaces(): void {
        while ($this->pos < $this->sourcelength) {
            $ch = $this->peekchar($this->pos);
            if ($ch === ' ' || $ch === "\t") {
                $this->pos++;
                $this->col++;
            } else {
                break;
            }
        }
    }

    /**
     * Reads ident or keyword.
     */
    private function readidentorkeyword(): Token {
        $startline = $this->line;
        $startcol = $this->col;
        $ident = '';

        while ($this->pos < $this->sourcelength) {
            $ch = $this->peekchar($this->pos);
            if (ctype_alnum($ch) || $ch === '_' || $ch === 'π') {
                $ident .= $ch;
                $this->pos++;
                $this->col++;
            } else {
                break;
            }
        }

        // Constantes matemáticas y unidad imaginaria.
        if (strtolower($ident) === 'e') {
            return new Token('NUMBER', [M_E, 0.0], $startline, $startcol);
        }
        if (strtolower($ident) === 'pi' || $ident === 'π') {
            return new Token('NUMBER', [M_PI, 0.0], $startline, $startcol);
        }
        if ($ident === 'i') {
            return new Token('NUMBER', [0.0, 1.0], $startline, $startcol);
        }

        // Palabras clave y booleanos.
        $type = match ($ident) {
            'if' => 'IF',
            'else' => 'ELSE',
            'while' => 'WHILE',
            'for' => 'FOR',
            'foreach' => 'FOREACH',
            'as' => 'AS',
            'func', 'function' => 'FUNC',
            'return' => 'RETURN',
            'global' => 'GLOBAL',
            'var' => 'VAR',
            'unset' => 'UNSET',
            'print' => 'IDENT',
            'halt' => 'IDENT',
            'true' => 'TRUE',
            'false' => 'FALSE',
            default => 'IDENT'
        };

        if ($type === 'TRUE') {
            return new Token('TRUE', true, $startline, $startcol);
        }
        if ($type === 'FALSE') {
            return new Token('FALSE', false, $startline, $startcol);
        }

        return new Token($type, $ident, $startline, $startcol);
    }
    /**
     * Get current character without advancing position.
     */
    private function peekchar(int $pos): ?string {
        if ($pos >= $this->sourcelength) {
            return null;
        }
        return mb_substr($this->source, $pos, 1);
    }
}
