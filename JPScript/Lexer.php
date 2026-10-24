<?php
require_once 'Token.php';

/* =======================
 *  LEXER
 * ======================= */

class Lexer {
    private string $source;
    private int $source_length;
    private int $pos = 0;
    private int $line = 1;
    private int $col = 1;

    public function __construct(string $source) {
        $this->source = $source;
        $this->source_length = mb_strlen($source);
    }

    public function nextToken(): Token {
        $this->skipWhitespaceAndComments();
        if ($this->pos >= $this->source_length) {
            return new Token('EOF', null, $this->line, $this->col);
        }
        // Get current unicode character
        $ch = $this->peekChar($this->pos);

        // Numbers (incluye complejos)
        if (ctype_digit($ch) || ($ch === '.' && $this->pos + 1 < $this->source_length && ctype_digit($this->peekChar($this->pos + 1)))) {
            return $this->readNumberOrComplex();
        }

        // Strings
        if ($ch === '"' || $ch === "'") {
            return $this->readString($ch);
        }

        // Identifiers and keywords (incluye constantes 'π' e 'i')
        if (ctype_alpha($ch) || $ch === '_' || $ch === 'π') {
            return $this->readIdentOrKeyword();
        }

        // Operators and punctuation
        $startLine = $this->line;
        $startCol = $this->col;

        // Two-char operators
        if ($this->pos + 1 < $this->source_length) {
            $two = mb_substr($this->source, $this->pos, 2);
            $type = match ($two) {
                '==' => 'EQ',
                '!=' => 'NEQ',
                '<=' => 'LE',
                '>=' => 'GE',
                '&&' => 'AND',
                '||' => 'OR',
                '++' => 'INCR',      // NEW
                '--' => 'DECR',      // NEW
                '+=' => 'PLUS_EQ',   // NEW
                '-=' => 'MINUS_EQ',  // NEW
                default => null
            };
            if ($type !== null) {
                $this->pos += 2;
                $this->col += 2;
                return new Token($type, $two, $startLine, $startCol);
            }
        }

        // Single-char operators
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
            return new Token($type, $ch, $startLine, $startCol);
        }

        throw new RuntimeException("Carácter inesperado '$ch' en línea $startLine, columna $startCol");
    }

    private function skipWhitespaceAndComments(): void {
        while ($this->pos < $this->source_length) {
            $ch = $this->peekChar($this->pos);
            // Whitespace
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

            // Single-line comment
            if ($ch === '/' && $this->pos + 1 < $this->source_length && mb_substr($this->source, $this->pos + 1, 1) === '/') {
                while ($this->pos < $this->source_length && $this->peekChar($this->pos) !== "\n") {
                    $this->pos++;
                }
                continue;
            }

            // Hash comment
            if ($ch === '#') {
                while ($this->pos < $this->source_length && $this->peekChar($this->pos) !== "\n") {
                    $this->pos++;
                }
                continue;
            }

            break;
        }
    }

    private function readNumber(): Token {
        $startLine = $this->line;
        $startCol = $this->col;
        $num = '';
        while ($this->pos < $this->source_length) {
            $ch = $this->peekChar($this->pos);
            if (ctype_digit($ch) || $ch === '.') {
                $num .= $ch;
                $this->pos++;
                $this->col++;
            } else {
                break;
            }
        }
        return new Token('NUMBER', (float)$num, $startLine, $startCol);
    }

    private function readString(string $quote): Token {
        $startLine = $this->line;
        $startCol = $this->col;
        $this->pos++; // skip opening quote
        $this->col++;
        $str = '';
        while ($this->pos < $this->source_length) {
            $ch = $this->peekChar($this->pos);
            if ($ch === $quote) {
                $this->pos++;
                $this->col++;
                break;
            }
            if ($ch === '\\' && $this->pos + 1 < $this->source_length) {
                $this->pos++;
                $this->col++;
                $next = $this->peekChar($this->pos);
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
        return new Token('STRING', $str, $startLine, $startCol);
    }

    // Nueva función: leer números reales o complejos
    private function readNumberOrComplex(): Token {
        $startLine = $this->line;
        $startCol = $this->col;

        // Parse float a
        [$a, $aLen] = $this->readFloatFrom($this->pos);
        $this->pos += $aLen;
        $this->col += $aLen;

        // Caso "bi" sin espacios: realmente es [0, a] si sigue 'i' inmediatamente
        if ($this->pos < $this->source_length && $this->peekChar($this->pos) === 'i') {
            // Forma "bi"
            $this->pos += 1;
            $this->col += 1;
            return new Token('NUMBER', [0.0, (float)$a], $startLine, $startCol);
        }

        $afterRealPos = $this->pos;
        $afterRealCol = $this->col;
        // Saltar espacios opcionales
        $this->skipInlineSpaces();

        // Intentar parsear "+ bi" o "- bi"
        $sign = $this->peekChar($this->pos);
        if ($this->pos < $this->source_length && ($sign === '+' || $sign === '-')) {
            $this->pos += 1;
            $this->col += 1;

            $this->skipInlineSpaces();

            // Leer coeficiente b
            if ($this->pos < $this->source_length) {
                [$b, $bLen] = $this->readFloatFrom($this->pos);
                if ($bLen > 0) {
                    $this->pos += $bLen;
                    $this->col += $bLen;

                    // Saltar espacios opcionales
                    $this->skipInlineSpaces();

                    // Debe seguir 'i'
                    if ($this->pos < $this->source_length && $this->peekChar($this->pos) === 'i') {
                        $this->pos += 1;
                        $this->col += 1;
                        $imag = ($sign === '-') ? - (float)$b : (float)$b;
                        return new Token('NUMBER', [(float)$a, $imag], $startLine, $startCol);
                    }
                }
            }
        }

        // No era un complejo: dejar espacios y signo para el siguiente token.
        $this->pos = $afterRealPos;
        $this->col = $afterRealCol;
        return new Token('NUMBER', [(float)$a, 0.0], $startLine, $startCol);
    }

    // Helper: lee float desde una posición
    private function readFloatFrom(int $startPos): array {
        $i = $startPos;
        $len = $this->source_length;
        $num = '';
        $hasDigits = false;

        // Optional leading digits/decimal
        while ($i < $len) {
            $ch = $this->peekChar($i);
            if (ctype_digit($ch)) {
                $num .= $ch;
                $hasDigits = true;
                $i++;
                continue;
            }
            if ($ch === '.' && ($i + 1 < $len) && ctype_digit($this->peekChar($i + 1))) {
                $num .= $ch;
                $i++;
                // read following digits
                while ($i < $len && ctype_digit($this->peekChar($i))) {
                    $num .= $this->peekChar($i++);
                    $hasDigits = true;
                }
                break;
            }
            break;
        }

        // Optional exponent part
        if ($i < $len && ($this->peekChar($i) === 'e' || $this->peekChar($i) === 'E')) {
            $expStart = $i;
            $exp = $this->peekChar($i++);
            if ($i < $len && ($this->peekChar($i) === '+' || $this->peekChar($i) === '-')) {
                $exp .= $this->peekChar($i++);
            }
            $expDigits = '';
            while ($i < $len && ctype_digit($this->peekChar($i))) {
                $expDigits .= $this->peekChar($i++);
            }
            if ($expDigits !== '') {
                $num .= $exp . $expDigits;
                $hasDigits = true;
            } else {
                // rollback if malformed exponent
                $i = $expStart;
            }
        }

        if (!$hasDigits) {
            return [0.0, 0];
        }

        return [floatval($num), $i - $startPos];
    }

    private function skipInlineSpaces(): void {
        while ($this->pos < $this->source_length) {
            $ch = $this->peekChar($this->pos);
            if ($ch === ' ' || $ch === "\t") {
                $this->pos++;
                $this->col++;
            } else {
                break;
            }
        }
    }

    private function readIdentOrKeyword(): Token {
        $startLine = $this->line;
        $startCol = $this->col;
        $ident = '';

        while ($this->pos < $this->source_length) {
            $ch = $this->peekChar($this->pos);
            if (ctype_alnum($ch) || $ch === '_' || $ch === 'π') {
                $ident .= $ch;
                $this->pos++;
                $this->col++;
            } else {
                break;
            }
        }

        // Constantes matemáticas y unidad imaginaria
        if (strtolower($ident) === 'e') {
            return new Token('NUMBER', [M_E, 0.0], $startLine, $startCol);
        }
        if (strtolower($ident) === 'pi' || $ident === 'π') {
            return new Token('NUMBER', [M_PI, 0.0], $startLine, $startCol);
        }
        if ($ident === 'i') {
            return new Token('NUMBER', [0.0, 1.0], $startLine, $startCol);
        }

        // Palabras clave y booleanos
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
            return new Token('TRUE', true, $startLine, $startCol);
        }
        if ($type === 'FALSE') {
            return new Token('FALSE', false, $startLine, $startCol);
        }

        return new Token($type, $ident, $startLine, $startCol);
    }
    /**
     * Get current character without advancing position.
     */
    private function peekChar(int $pos): ?string {
        if ($pos >= $this->source_length) {
            return null;
        }
        return mb_substr($this->source, $pos, 1);
    }
}
