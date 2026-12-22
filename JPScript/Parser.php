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

require_once('Lexer.php');
require_once('Token.php');
require_once('Complex.php');
/* =======================
 *  PARSER
 * ======================= */

/**
 * Provides the handles parser implementation.
 */
class Parser {
    /** @var Lexer Token source. */
    private Lexer $lexer;
    /** @var Token Current token. */
    private Token $current;

    /**
     * Handles construct.
     */
    public function __construct(Lexer $lexer) {
        $this->lexer   = $lexer;
        $this->current = $this->lexer->nexttoken();
    }

    /**
     * Parses program.
     */
    public function parseprogram(): array {
        $statements = [];
        while ($this->current->type !== 'EOF') {
            $statements[] = $this->parsestatement();
        }
        return $statements;
    }

    /**
     * Return current token, useful for error reporting.
     */
    public function getcurrenttoken(): Token {
        return $this->current;
    }

    /**
     * Parses statement.
     */
    private function parsestatement(): array {
        switch ($this->current->type) {
            case 'IF':
                return $this->parseif();
            case 'WHILE':
                return $this->parsewhile();
            case 'FOR':
                return $this->parsefor();
            case 'FOREACH':
                return $this->parseforeach();
            case 'LBRACE':
                return ['type' => 'block', 'body' => $this->parseblock()];
            case 'FUNC':
                return $this->parsefunction();
            case 'RETURN':
                return $this->parsereturn();
            case 'GLOBAL':
                return $this->parseglobalstmt();
            case 'VAR':
                return $this->parsevardecl();
            case 'UNSET':
                return $this->parseunset();
            default:
                $expr = $this->parseexpression();
                $this->consume('SEMI');
                $tok = $this->current;

                // NEW: Handle compound assignment statements.
                if (in_array($expr['type'], ['plusAssign', 'minusAssign', 'increment', 'decrement'], true)) {
                    return [
                        'type' => $expr['type'],
                        'target' => $expr['target'],
                        'expr' => $expr['expr'] ?? null,
                        'line' => $tok->line,
                        'col' => $tok->col,
                    ];
                }

                if ($expr['type'] === 'assignExpr') {
                    return [
                        'type'   => 'assign',
                        'target' => $expr['target'],
                        'expr'   => $expr['expr'],
                        'line' => $tok->line,
                        'col'  => $tok->col,
                    ];
                }
                return [
                    'type' => 'exprStmt',
                    'expr' => $expr,
                    'line' => $tok->line,
                    'col'  => $tok->col,
                ];
        }
    }

    /**
     * Parses block.
     */
    private function parseblock(): array {
        $this->consume('LBRACE');
        $stmts = [];
        while ($this->current->type !== 'RBRACE' && $this->current->type !== 'EOF') {
            $stmts[] = $this->parsestatement();
        }
        $this->consume('RBRACE');
        return $stmts;
    }

    /**
     * Parses if.
     */
    private function parseif(): array {
        $tokif = $this->current;
        $this->consume('IF');
        $this->consume('LPAREN');
        $cond = $this->parseexpression();
        $this->consume('RPAREN');

        $then = $this->parsestatement();
        $else = null;
        if ($this->current->type === 'ELSE') {
            $this->consume('ELSE');
            $else = $this->parsestatement();
        }

        return [
            'type'  => 'if',
            'cond'  => $cond,
            'then'  => $then,
            'else'  => $else,
            'line'  => $tokif->line,
            'col'   => $tokif->col,
        ];
    }

    /**
     * Parses while.
     */
    private function parsewhile(): array {
        $tok = $this->current;
        $this->consume('WHILE');
        $this->consume('LPAREN');
        $cond = $this->parseexpression();
        $this->consume('RPAREN');
        $body = $this->parsestatement();

        return [
            'type' => 'while',
            'cond' => $cond,
            'body' => $body,
            'line' => $tok->line,
            'col'  => $tok->col,
        ];
    }

    /**
     * Parses for.
     */
    private function parsefor(): array {
        $tok = $this->current;
        $this->consume('FOR');
        $this->consume('LPAREN');

        $init = null;
        if ($this->current->type === 'VAR') {
            $init = $this->parsevardecl();
        } else {
            if ($this->current->type !== 'SEMI') {
                $init = $this->parseexpression();
            }
            $this->consume('SEMI');
        }

        $cond = null;
        if ($this->current->type !== 'SEMI') {
            $cond = $this->parseexpression();
        }
        $this->consume('SEMI');

        $post = null;
        if ($this->current->type !== 'RPAREN') {
            $post = $this->parseexpression();
        }
        $this->consume('RPAREN');

        $body = $this->parsestatement();

        return [
            'type' => 'for',
            'init' => $init,
            'cond' => $cond,
            'post' => $post,
            'body' => $body,
            'line' => $tok->line,
            'col'  => $tok->col,
        ];
    }

    /**
     * Parses foreach.
     */
    private function parseforeach(): array {
        $tok = $this->current;
        $this->consume('FOREACH');
        $this->consume('LPAREN');
        $listexpr = $this->parseexpression();
        $this->consume('AS');
        if ($this->current->type !== 'IDENT') {
            throw new RuntimeException(
                "Se esperaba identificador después de 'as' en línea {$this->current->line}, " .
                "columna {$this->current->col}"
            );
        }
        $varname = $this->current->value;
        $this->advance();
        $this->consume('RPAREN');
        $body = $this->parsestatement();
        return [
            'type' => 'foreach',
            'list' => $listexpr,
            'var'  => $varname,
            'body' => $body,
            'line' => $tok->line,
            'col'  => $tok->col,
        ];
    }

    /**
     * Parses function.
     */
    private function parsefunction(): array {
        $tokfunc = $this->current;
        $this->consume('FUNC');
        if ($this->current->type !== 'IDENT') {
            throw new RuntimeException(
                "Se esperaba nombre de función en línea {$this->current->line}, columna {$this->current->col}"
            );
        }
        $name = $this->current->value;
        $this->advance();

        $this->consume('LPAREN');
        $params = [];
        if ($this->current->type !== 'RPAREN') {
            while (true) {
                if ($this->current->type !== 'IDENT') {
                    throw new RuntimeException(
                        "Se esperaba nombre de parámetro en línea {$this->current->line}, columna {$this->current->col}"
                    );
                }
                $params[] = $this->current->value;
                $this->advance();
                if ($this->current->type === 'COMMA') {
                    $this->advance();
                    continue;
                }
                break;
            }
        }
        $this->consume('RPAREN');

        $body = [
            'type' => 'block',
            'body' => $this->parseblock(),
        ];

        return [
            'type'   => 'funcDef',
            'name'   => $name,
            'params' => $params,
            'body'   => $body,
            'line'   => $tokfunc->line,
            'col'    => $tokfunc->col,
        ];
    }

    /**
     * Parses return.
     */
    private function parsereturn(): array {
        $tok = $this->current;
        $this->consume('RETURN');
        if ($this->current->type === 'SEMI') {
            $expr = ['type' => 'literal', 'value' => null];
        } else {
            $expr = $this->parseexpression();
        }
        $this->consume('SEMI');
        return [
            'type' => 'return',
            'expr' => $expr,
            'line' => $tok->line,
            'col'  => $tok->col,
        ];
    }

    /**
     * Parses global stmt.
     */
    private function parseglobalstmt(): array {
        $tokglobal = $this->current;
        $this->consume('GLOBAL');
        if ($this->current->type !== 'IDENT') {
            throw new RuntimeException(
                "Se esperaba nombre de variable después de 'global' en línea {$tokglobal->line}, columna {$tokglobal->col}"
            );
        }
        $name = $this->current->value;
        $line = $this->current->line;
        $col  = $this->current->col;
        $this->advance();
        $this->consume('SEMI');
        return [
            'type' => 'globalDecl',
            'name' => $name,
            'line' => $line,
            'col'  => $col,
        ];
    }

    /**
     * Parses unset.
     */
    private function parseunset(): array {
        $tokunset = $this->current;
        $this->consume('UNSET');
        if ($this->current->type !== 'IDENT') {
            throw new RuntimeException(
                "Se esperaba nombre de variable después de 'unset' en línea {$tokunset->line}, columna {$tokunset->col}"
            );
        }
        $name = $this->current->value;
        $line = $this->current->line;
        $col  = $this->current->col;
        $this->advance();
        $this->consume('SEMI');
        return [
            'type' => 'unset',
            'name' => $name,
            'line' => $line,
            'col'  => $col,
        ];
    }

    /**
     * Parses var decl.
     */
    private function parsevardecl(): array {
        $tok = $this->current;
        $this->consume('VAR');
        if ($this->current->type !== 'IDENT') {
            throw new RuntimeException(
                "Se esperaba nombre de variable después de 'var' en línea {$tok->line}, columna {$tok->col}"
            );
        }
        $name = $this->current->value;
        $this->advance();
        $expr = null;
        if ($this->current->type === 'ASSIGN') {
            $this->advance();
            $expr = $this->parseexpression();
        }
        $this->consume('SEMI');
        return [
            'type' => 'varDecl',
            'name' => $name,
            'expr' => $expr,
            'line' => $tok->line,
            'col' => $tok->col,
        ];
    }

    /* ------- EXPRESIONES (precedencia) --------
       assignment : orExpr ( '=' assignment )?
       orExpr    : andExpr ( '||' andExpr )*
       andExpr   : equality ( '&&' equality )*
       equality  : comparison ( ( '==' | '!=' ) comparison )*
       comp      : term ( ( '<' | '<=' | '>' | '>=' ) term )*
       term      : factor ( ('+' | '-') factor )*
       factor    : unary ( ('*' | '/') unary )*
       unary     : ('!' | '-') unary | postfix
       postfix   : primary ( '(' args? ')' | '[' expr ']' )*
       primary   : NUMBER | STRING | IDENT | arrayLiteral | '(' expr ')'
    */

    /**
     * Parses expression.
     */
    private function parseexpression(): array {
        return $this->parseassignment();
    }

    /**
     * Parses assignment.
     */
    private function parseassignment(): array {
        $left = $this->parseor();

        // Handle +=, -=.
        if ($this->current->type === 'PLUS_EQ') {
            if (!in_array($left['type'], ['var', 'index', 'prop'], true)) {
                throw new RuntimeException(
                    "Lado izquierdo de asignación inválido en línea {$this->current->line}, columna {$this->current->col}"
                );
            }
            $this->advance();
            $right = $this->parseassignment();
            return [
                'type'   => 'plusAssign',
                'target' => $left,
                'expr'   => $right,
            ];
        }

        if ($this->current->type === 'MINUS_EQ') {
            if (!in_array($left['type'], ['var', 'index', 'prop'], true)) {
                throw new RuntimeException(
                    "Lado izquierdo de asignación inválido en línea {$this->current->line}, columna {$this->current->col}"
                );
            }
            $this->advance();
            $right = $this->parseassignment();
            return [
                'type'   => 'minusAssign',
                'target' => $left,
                'expr'   => $right,
            ];
        }

        if ($this->current->type === 'ASSIGN') {
            if (!in_array($left['type'], ['var', 'index', 'prop'], true)) {
                throw new RuntimeException(
                    "Lado izquierdo de asignación inválido en línea {$this->current->line}, columna {$this->current->col}"
                );
            }
            $this->advance();
            $right = $this->parseassignment();
            return [
                'type'   => 'assignExpr',
                'target' => $left,
                'expr'   => $right,
            ];
        }
        return $left;
    }

    /**
     * Parses or.
     */
    private function parseor(): array {
        $node = $this->parseand();
        while ($this->current->type === 'OR') {
            $this->advance();
            $right = $this->parseand();
            $node = [
                'type'  => 'binary',
                'op'    => '||',
                'left'  => $node,
                'right' => $right,
            ];
        }
        return $node;
    }

    /**
     * Parses and.
     */
    private function parseand(): array {
        $node = $this->parseequality();
        while ($this->current->type === 'AND') {
            $this->advance();
            $right = $this->parseequality();
            $node = [
                'type'  => 'binary',
                'op'    => '&&',
                'left'  => $node,
                'right' => $right,
            ];
        }
        return $node;
    }

    /**
     * Parses equality.
     */
    private function parseequality(): array {
        $node = $this->parsecomparison();
        while (in_array($this->current->type, ['EQ', 'NEQ'], true)) {
            $type = $this->current->type;
            $this->advance();
            $right = $this->parsecomparison();
            $op = $type === 'EQ' ? '==' : '!=';
            $node = [
                'type'  => 'binary',
                'op'    => $op,
                'left'  => $node,
                'right' => $right,
            ];
        }
        return $node;
    }

    /**
     * Parses comparison.
     */
    private function parsecomparison(): array {
        $node = $this->parseterm();
        while (in_array($this->current->type, ['LT', 'LE', 'GT', 'GE'], true)) {
            $type = $this->current->type;
            $this->advance();
            $right = $this->parseterm();
            $op = match ($type) {
                'LT' => '<',
                'LE' => '<=',
                'GT' => '>',
                'GE' => '>='
            };
            $node = [
                'type'  => 'binary',
                'op'    => $op,
                'left'  => $node,
                'right' => $right,
            ];
        }
        return $node;
    }

    /**
     * Parses term.
     */
    private function parseterm(): array {
        $node = $this->parsefactor();
        while (in_array($this->current->type, ['PLUS', 'MINUS'], true)) {
            $type = $this->current->type;
            $this->advance();
            $right = $this->parsefactor();
            $op = $type === 'PLUS' ? '+' : '-';
            $node = [
                'type'  => 'binary',
                'op'    => $op,
                'left'  => $node,
                'right' => $right,
            ];
        }
        return $node;
    }

    /**
     * Parses factor.
     */
    private function parsefactor(): array {
        $node = $this->parseunary();
        while (in_array($this->current->type, ['STAR', 'SLASH'], true)) {
            $type = $this->current->type;
            $this->advance();
            $right = $this->parseunary();
            $op = $type === 'STAR' ? '*' : '/';
            $node = [
                'type'  => 'binary',
                'op'    => $op,
                'left'  => $node,
                'right' => $right,
            ];
        }
        return $node;
    }

    /**
     * Parses unary.
     */
    private function parseunary(): array {
        if ($this->current->type === 'NOT') {
            $this->advance();
            $expr = $this->parseunary();
            return [
                'type' => 'unary',
                'op'   => '!',
                'expr' => $expr,
            ];
        }
        if ($this->current->type === 'MINUS') {
            $this->advance();
            $expr = $this->parseunary();
            return [
                'type' => 'unary',
                'op'   => '-',
                'expr' => $expr,
            ];
        }

        // NEW: Prefix increment/decrement.
        if ($this->current->type === 'INCR') {
            $this->advance();
            $target = $this->parsepostfix();
            if (!in_array($target['type'], ['var', 'index', 'prop'], true)) {
                throw new RuntimeException(
                    "Operador ++ requiere una variable, propiedad o índice en línea {$this->current->line}, " .
                    "columna {$this->current->col}"
                );
            }
            return [
                'type' => 'increment',
                'target' => $target,
                'prefix' => true,
            ];
        }

        if ($this->current->type === 'DECR') {
            $this->advance();
            $target = $this->parsepostfix();
            if (!in_array($target['type'], ['var', 'index', 'prop'], true)) {
                throw new RuntimeException(
                    "Operador -- requiere una variable, propiedad o índice en línea {$this->current->line}, " .
                    "columna {$this->current->col}"
                );
            }
            return [
                'type' => 'decrement',
                'target' => $target,
                'prefix' => true,
            ];
        }

        return $this->parsepower();
    }

    /**
     * Handles parse power.
     *
     * Parse exponentiation as right-associative and tighter than unary signs.
     */
    private function parsepower(): array {
        $node = $this->parsepostfix();
        if ($this->current->type === 'POWER') {
            $this->advance();
            // Parse the right operand as unary so both 2^3^2 and 2^-2 work.
            $right = $this->parseunary();
            return [
                'type' => 'binary',
                'op' => '^',
                'left' => $node,
                'right' => $right,
            ];
        }
        return $node;
    }

    /**
     * Parses postfix.
     */
    private function parsepostfix(): array {
        $node = $this->parseprimary();
        while (true) {
            if ($this->current->type === 'LPAREN') {
                if ($node['type'] !== 'var') {
                    throw new RuntimeException(
                        "Sólo se pueden llamar funciones por nombre simple en línea {$this->current->line}, " .
                        "columna {$this->current->col}"
                    );
                }
                $fnname = $node['name'];
                $this->advance();
                $args = [];
                if ($this->current->type !== 'RPAREN') {
                    while (true) {
                        $args[] = $this->parseexpression();
                        if ($this->current->type === 'COMMA') {
                            $this->advance();
                            continue;
                        }
                        break;
                    }
                }
                $this->consume('RPAREN');
                $node = [
                    'type' => 'call',
                    'name' => $fnname,
                    'args' => $args,
                ];
                continue;
            }

            if ($this->current->type === 'LBRACKET') {
                $this->advance();
                $idx = $this->parseexpression();
                $this->consume('RBRACKET');
                $node = [
                    'type'  => 'index',
                    'array' => $node,
                    'index' => $idx,
                ];
                continue;
            }

            if ($this->current->type === 'DOT') {
                $this->advance();
                if ($this->current->type !== 'IDENT') {
                    throw new RuntimeException("Se esperaba nombre de propiedad tras '.'");
                }
                $propname = $this->current->value;
                $this->advance();
                $node = [
                    'type' => 'prop',
                    'object' => $node,
                    'name' => $propname,
                ];
                continue;
            }

            // NEW: Postfix increment/decrement.
            if ($this->current->type === 'INCR') {
                if (!in_array($node['type'], ['var', 'index', 'prop'], true)) {
                    throw new RuntimeException(
                        "Operador ++ requiere una variable, propiedad o índice"
                    );
                }
                $this->advance();
                return [
                    'type' => 'increment',
                    'target' => $node,
                    'prefix' => false,
                ];
            }

            if ($this->current->type === 'DECR') {
                if (!in_array($node['type'], ['var', 'index', 'prop'], true)) {
                    throw new RuntimeException(
                        "Operador -- requiere una variable, propiedad o índice"
                    );
                }
                $this->advance();
                return [
                    'type' => 'decrement',
                    'target' => $node,
                    'prefix' => false,
                ];
            }

            break;
        }
        $node['line'] = $this->current->line;
        $node['col']  = $this->current->col;
        return $node;
    }

    /**
     * Parses qualified identifier.
     */
    private function parsequalifiedidentifier(): array {
        $token = $this->expect('IDENT', "Se esperaba un identificador");
        $segments = [$token['value']];
        $line = $token['line'] ?? null;
        $col = $token['col'] ?? null;

        while ($this->match('DOT')) {
            $next = $this->expect('IDENT', "Se esperaba un identificador tras '.'");
            $segments[] = $next['value'];
        }

        return [
            'segments' => $segments,
            'line' => $line,
            'col' => $col,
        ];
    }

    /**
     * Parses primary.
     */
    private function parseprimary() {
        $token = $this->current;
        switch ($token->type) {
            case 'IDENT':
                $segments = [];
                $currenttoken = $this->current;

                $this->advance();
                $node = [
                    'type' => 'var',
                    'name' => $currenttoken->value,
                    'line' => $currenttoken->line,
                    'col'  => $currenttoken->col,
                ];
                $segments[] = $currenttoken->value;

                while ($this->current->type === 'DOT') {
                    $this->advance();
                    if ($this->current->type !== 'IDENT') {
                        throw new RuntimeException("Se esperaba identificador tras '.'");
                    }
                    $proptoken = $this->current;
                    $this->advance();

                    $segments[] = $proptoken->value;
                    $node = [
                        'type' => 'prop',
                        'object' => $node,
                        'name' => $proptoken->value,
                        'line' => $proptoken->line,
                        'col'  => $proptoken->col,
                    ];
                }

                if ($this->current->type === 'LPAREN') {
                    $this->advance();
                    $args = $this->parseargumentlist();
                    $this->consume('RPAREN');
                    return [
                        'type' => 'call',
                        'name' => implode('.', $segments),
                        'args' => $args,
                        'line' => $node['line'],
                        'col'  => $node['col'],
                    ];
                }

                return $this->continuepostfixfrom($node);

            case 'NUMBER':
                $this->advance();
                // Espera array [a,b] del Lexer y construye Complex desde array.
                return [
                    'type' => 'literal',
                    'value' => Complex::createfromarray(is_array($token->value) ? $token->value : [ (float)$token->value, 0.0 ]),
                ];
            case 'STRING':
                $this->advance();
                return ['type' => 'literal', 'value' => $token->value];
            case 'TRUE':
                $this->advance();
                return ['type' => 'literal', 'value' => true];
            case 'FALSE':
                $this->advance();
                return ['type' => 'literal', 'value' => false];
            case 'IDENT':
                $this->advance();
                return ['type' => 'var', 'name' => $token->value];
            case 'LPAREN':
                $this->advance();
                $expr = $this->parseexpression();
                $this->consume('RPAREN');
                return $expr;
            case 'LBRACE':
                $this->advance();
                $members = [];
                if ($this->current->type !== 'RBRACE') {
                    while (true) {
                        if (!in_array($this->current->type, ['IDENT', 'STRING'], true)) {
                            throw new RuntimeException(
                                "Se esperaba clave de objeto en línea {$this->current->line}, " .
                                "col {$this->current->col}"
                            );
                        }
                        $keytok = $this->current;
                        $this->advance();
                        $this->consume('COLON');
                        $valuenode = $this->parseexpression();
                        $members[] = [
                            'key' => $keytok->value,
                            'value' => $valuenode,
                        ];
                        if ($this->current->type === 'COMMA') {
                            $this->advance();
                            continue;
                        }
                        break;
                    }
                }
                $this->consume('RBRACE');
                return [
                    'type' => 'objectLiteral',
                    'members' => $members,
                    'line' => $token->line,
                    'col'  => $token->col,
                ];

            case 'LBRACKET':
                $this->advance();
                $elements = [];
                if ($this->current->type !== 'RBRACKET') {
                    while (true) {
                        $elements[] = $this->parseexpression();
                        if ($this->current->type === 'COMMA') {
                            $this->advance();
                            continue;
                        }
                        break;
                    }
                }
                $this->consume('RBRACKET');
                return [
                    'type' => 'arrayLiteral',
                    'elements' => $elements,
                    'line' => $token->line,
                    'col'  => $token->col,
                ];
        }
        throw new RuntimeException("Token inesperado en expresión: {$token->type} (línea {$token->line}, col {$token->col})");
    }

    /**
     * Handles literal key.
     */
    private function literalkey(Token $tok): array {
        return match ($tok->type) {
            'IDENT'  => ['type' => 'literal', 'value' => $tok->value, 'line' => $tok->line, 'col' => $tok->col],
            'STRING' => ['type' => 'literal', 'value' => $tok->value, 'line' => $tok->line, 'col' => $tok->col],
            'NUMBER' => ['type' => 'literal', 'value' => $tok->value, 'line' => $tok->line, 'col' => $tok->col],
            default  => throw new RuntimeException("Tipo de token no válido como clave: {$tok->type}")
        };
    }

    /**
     * Handles continue postfix from.
     */
    private function continuepostfixfrom(array $node): array {
        while (true) {
            if ($this->current->type === 'LPAREN') {
                if ($node['type'] !== 'var') {
                    throw new RuntimeException("Sólo se pueden llamar funciones por nombre simple");
                }
                $fnname = $node['name'];
                $this->advance();
                $args = [];
                if ($this->current->type !== 'RPAREN') {
                    while (true) {
                        $args[] = $this->parseexpression();
                        if ($this->current->type === 'COMMA') {
                            $this->advance();
                            continue;
                        }
                        break;
                    }
                }
                $this->consume('RPAREN');
                $node = [
                    'type' => 'call',
                    'name' => $fnname,
                    'args' => $args,
                    'line' => $this->current->line,
                    'col'  => $this->current->col,
                ];
                continue;
            }
            if ($this->current->type === 'LBRACKET') {
                $this->advance();
                $idx = $this->parseexpression();
                $this->consume('RBRACKET');
                $node = [
                    'type' => 'index',
                    'array' => $node,
                    'index' => $idx,
                    'line' => $this->current->line,
                    'col'  => $this->current->col,
                ];
                continue;
            }
            if ($this->current->type === 'DOT') {
                $this->advance();
                if ($this->current->type !== 'IDENT') {
                    throw new RuntimeException("Se esperaba nombre de propiedad tras '.'");
                }
                $propname = $this->current->value;
                $this->advance();
                $node = [
                    'type' => 'prop',
                    'object' => $node,
                    'name' => $propname,
                    'line' => $this->current->line,
                    'col'  => $this->current->col,
                ];
                continue;
            }
            break;
        }
        return $node;
    }

    /**
     * Handles consume.
     */
    private function consume(string $type): void {
        if ($this->current->type !== $type) {
            throw new RuntimeException(
                "Esperaba token {$type} en línea {$this->current->line}, columna {$this->current->col}, " .
                "encontrado {$this->current->type}"
            );
        }
        $this->advance();
    }

    /**
     * Handles advance.
     */
    private function advance(): void {
        $this->current = $this->lexer->nexttoken();
    }

    /**
     * Handles expect.
     */
    private function expect(string $type, string $message): Token {
        if ($this->current->type !== $type) {
            throw new RuntimeException(sprintf(
                '%s (línea %d, col %d, encontrado %s)',
                $message,
                $this->current->line,
                $this->current->col,
                $this->current->type
            ));
        }
        $token = $this->current;
        $this->advance();
        return $token;
    }

    /**
     * Handles match.
     */
    private function match(string $type): bool {
        if ($this->current->type === $type) {
            $this->advance();
            return true;
        }
        return false;
    }

    /**
     * Parses argument list.
     */
    private function parseargumentlist(): array {
        $args = [];
        if ($this->current->type === 'RPAREN') {
            return $args;
        }

        while (true) {
            $args[] = $this->parseexpression();
            if ($this->current->type !== 'COMMA') {
                break;
            }
            $this->advance();
        }

        return $args;
    }
}
