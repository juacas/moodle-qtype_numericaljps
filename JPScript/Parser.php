<?php
require_once 'Lexer.php';
require_once 'Token.php';
require_once 'Complex.php';
/* =======================
 *  PARSER
 * ======================= */

class Parser {
    private Lexer $lexer;
    private Token $current;

    public function __construct(Lexer $lexer) {
        $this->lexer   = $lexer;
        $this->current = $this->lexer->nextToken();
    }

    public function parseProgram(): array {
        $statements = [];
        while ($this->current->type !== 'EOF') {
            $statements[] = $this->parseStatement();
        }
        return $statements;
    }

    /**
     * Return current token, useful for error reporting.
     */
    public function getCurrentToken(): Token {
        return $this->current;
    }

    private function parseStatement(): array {
        switch ($this->current->type) {
            case 'IF':     return $this->parseIf();
            case 'WHILE':  return $this->parseWhile();
            case 'FOR':    return $this->parseFor();
            case 'FOREACH':return $this->parseForeach();
            case 'LBRACE': return ['type' => 'block', 'body' => $this->parseBlock()];
            case 'FUNC':   return $this->parseFunction();
            case 'RETURN': return $this->parseReturn();
            case 'GLOBAL': return $this->parseGlobalStmt();
            case 'VAR':    return $this->parseVarDecl();
            case 'UNSET':  return $this->parseUnset();
            default:
                $expr = $this->parseExpression();
                $this->consume('SEMI');
                $tok = $this->current;

                // NEW: Handle compound assignment statements
                if (in_array($expr['type'], ['plusAssign', 'minusAssign', 'increment', 'decrement'], true)) {
                    return [
                        'type' => $expr['type'],
                        'target' => $expr['target'],
                        'expr' => $expr['expr'] ?? null,
                        'line' => $tok->line,
                        'col' => $tok->col
                    ];
                }

                if ($expr['type'] === 'assignExpr') {
                    return [
                        'type'   => 'assign',
                        'target' => $expr['target'],
                        'expr'   => $expr['expr'],
                        'line' => $tok->line,
                        'col'  => $tok->col
                    ];
                }
                return [
                    'type' => 'exprStmt',
                    'expr' => $expr,
                    'line' => $tok->line,
                    'col'  => $tok->col
                ];
        }
    }

    private function parseBlock(): array {
        $this->consume('LBRACE');
        $stmts = [];
        while ($this->current->type !== 'RBRACE' && $this->current->type !== 'EOF') {
            $stmts[] = $this->parseStatement();
        }
        $this->consume('RBRACE');
        return $stmts;
    }

    private function parseIf(): array {
        $tokIf = $this->current;
        $this->consume('IF');
        $this->consume('LPAREN');
        $cond = $this->parseExpression();
        $this->consume('RPAREN');

        $then = $this->parseStatement();
        $else = null;
        if ($this->current->type === 'ELSE') {
            $this->consume('ELSE');
            $else = $this->parseStatement();
        }

        return [
            'type'  => 'if',
            'cond'  => $cond,
            'then'  => $then,
            'else'  => $else,
            'line'  => $tokIf->line,
            'col'   => $tokIf->col
        ];
    }

    private function parseWhile(): array {
        $tok = $this->current;
        $this->consume('WHILE');
        $this->consume('LPAREN');
        $cond = $this->parseExpression();
        $this->consume('RPAREN');
        $body = $this->parseStatement();

        return [
            'type' => 'while',
            'cond' => $cond,
            'body' => $body,
            'line' => $tok->line,
            'col'  => $tok->col
        ];
    }

    private function parseFor(): array {
        $tok = $this->current;
        $this->consume('FOR');
        $this->consume('LPAREN');

        $init = null;
        if ($this->current->type === 'VAR') {
            $init = $this->parseVarDecl();
        } else {
            if ($this->current->type !== 'SEMI') {
                $init = $this->parseExpression();
            }
            $this->consume('SEMI');
        }

        $cond = null;
        if ($this->current->type !== 'SEMI') {
            $cond = $this->parseExpression();
        }
        $this->consume('SEMI');

        $post = null;
        if ($this->current->type !== 'RPAREN') {
            $post = $this->parseExpression();
        }
        $this->consume('RPAREN');

        $body = $this->parseStatement();

        return [
            'type' => 'for',
            'init' => $init,
            'cond' => $cond,
            'post' => $post,
            'body' => $body,
            'line' => $tok->line,
            'col'  => $tok->col
        ];
    }

    private function parseForeach(): array {
        $tok = $this->current;
        $this->consume('FOREACH');
        $this->consume('LPAREN');
        $listExpr = $this->parseExpression();
        $this->consume('AS');
        if ($this->current->type !== 'IDENT') {
            throw new RuntimeException("Se esperaba identificador después de 'as' en línea {$this->current->line}, columna {$this->current->col}");
        }
        $varName = $this->current->value;
        $this->advance();
        $this->consume('RPAREN');
        $body = $this->parseStatement();
        return [
            'type' => 'foreach',
            'list' => $listExpr,
            'var'  => $varName,
            'body' => $body,
            'line' => $tok->line,
            'col'  => $tok->col
        ];
    }

    private function parseFunction(): array {
        $tokFunc = $this->current;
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
            'body' => $this->parseBlock()
        ];

        return [
            'type'   => 'funcDef',
            'name'   => $name,
            'params' => $params,
            'body'   => $body,
            'line'   => $tokFunc->line,
            'col'    => $tokFunc->col
        ];
    }

    private function parseReturn(): array {
        $tok = $this->current;
        $this->consume('RETURN');
        if ($this->current->type === 'SEMI') {
            $expr = ['type' => 'literal', 'value' => null];
        } else {
            $expr = $this->parseExpression();
        }
        $this->consume('SEMI');
        return [
            'type' => 'return',
            'expr' => $expr,
            'line' => $tok->line,
            'col'  => $tok->col
        ];
    }

    private function parseGlobalStmt(): array {
        $tokGlobal = $this->current;
        $this->consume('GLOBAL');
        if ($this->current->type !== 'IDENT') {
            throw new RuntimeException(
                "Se esperaba nombre de variable después de 'global' en línea {$tokGlobal->line}, columna {$tokGlobal->col}"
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
            'col'  => $col
        ];
    }

    private function parseUnset(): array {
        $tokUnset = $this->current;
        $this->consume('UNSET');
        if ($this->current->type !== 'IDENT') {
            throw new RuntimeException(
                "Se esperaba nombre de variable después de 'unset' en línea {$tokUnset->line}, columna {$tokUnset->col}"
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
            'col'  => $col
        ];
    }

    private function parseVarDecl(): array {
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
            $expr = $this->parseExpression();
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

    private function parseExpression(): array {
        return $this->parseAssignment();
    }

    private function parseAssignment(): array {
        $left = $this->parseOr();

        // Handle +=, -=
        if ($this->current->type === 'PLUS_EQ') {
            if (!in_array($left['type'], ['var','index','prop'], true)) {
                throw new RuntimeException(
                    "Lado izquierdo de asignación inválido en línea {$this->current->line}, columna {$this->current->col}"
                );
            }
            $this->advance();
            $right = $this->parseAssignment();
            return [
                'type'   => 'plusAssign',
                'target' => $left,
                'expr'   => $right
            ];
        }

        if ($this->current->type === 'MINUS_EQ') {
            if (!in_array($left['type'], ['var','index','prop'], true)) {
                throw new RuntimeException(
                    "Lado izquierdo de asignación inválido en línea {$this->current->line}, columna {$this->current->col}"
                );
            }
            $this->advance();
            $right = $this->parseAssignment();
            return [
                'type'   => 'minusAssign',
                'target' => $left,
                'expr'   => $right
            ];
        }

        if ($this->current->type === 'ASSIGN') {
            if (!in_array($left['type'], ['var','index','prop'], true)) {
                throw new RuntimeException(
                    "Lado izquierdo de asignación inválido en línea {$this->current->line}, columna {$this->current->col}"
                );
            }
            $this->advance();
            $right = $this->parseAssignment();
            return [
                'type'   => 'assignExpr',
                'target' => $left,
                'expr'   => $right
            ];
        }
        return $left;
    }

    private function parseOr(): array {
        $node = $this->parseAnd();
        while ($this->current->type === 'OR') {
            $this->advance();
            $right = $this->parseAnd();
            $node = [
                'type'  => 'binary',
                'op'    => '||',
                'left'  => $node,
                'right' => $right
            ];
        }
        return $node;
    }

    private function parseAnd(): array {
        $node = $this->parseEquality();
        while ($this->current->type === 'AND') {
            $this->advance();
            $right = $this->parseEquality();
            $node = [
                'type'  => 'binary',
                'op'    => '&&',
                'left'  => $node,
                'right' => $right
            ];
        }
        return $node;
    }

    private function parseEquality(): array {
        $node = $this->parseComparison();
        while (in_array($this->current->type, ['EQ','NEQ'], true)) {
            $type = $this->current->type;
            $this->advance();
            $right = $this->parseComparison();
            $op = $type === 'EQ' ? '==' : '!=';
            $node = [
                'type'  => 'binary',
                'op'    => $op,
                'left'  => $node,
                'right' => $right
            ];
        }
        return $node;
    }

    private function parseComparison(): array {
        $node = $this->parseTerm();
        while (in_array($this->current->type, ['LT','LE','GT','GE'], true)) {
            $type = $this->current->type;
            $this->advance();
            $right = $this->parseTerm();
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
                'right' => $right
            ];
        }
        return $node;
    }

    private function parseTerm(): array {
        $node = $this->parseFactor();
        while (in_array($this->current->type, ['PLUS','MINUS'], true)) {
            $type = $this->current->type;
            $this->advance();
            $right = $this->parseFactor();
            $op = $type === 'PLUS' ? '+' : '-';
            $node = [
                'type'  => 'binary',
                'op'    => $op,
                'left'  => $node,
                'right' => $right
            ];
        }
        return $node;
    }

    private function parseFactor(): array {
        $node = $this->parseUnary();
        while (in_array($this->current->type, ['STAR','SLASH'], true)) {
            $type = $this->current->type;
            $this->advance();
            $right = $this->parseUnary();
            $op = $type === 'STAR' ? '*' : '/';
            $node = [
                'type'  => 'binary',
                'op'    => $op,
                'left'  => $node,
                'right' => $right
            ];
        }
        return $node;
    }

    private function parseUnary(): array {
        if ($this->current->type === 'NOT') {
            $this->advance();
            $expr = $this->parseUnary();
            return [
                'type' => 'unary',
                'op'   => '!',
                'expr' => $expr
            ];
        }
        if ($this->current->type === 'MINUS') {
            $this->advance();
            $expr = $this->parseUnary();
            return [
                'type' => 'unary',
                'op'   => '-',
                'expr' => $expr
            ];
        }

        // NEW: Prefix increment/decrement
        if ($this->current->type === 'INCR') {
            $this->advance();
            $target = $this->parsePostfix();
            if (!in_array($target['type'], ['var','index','prop'], true)) {
                throw new RuntimeException(
                    "Operador ++ requiere una variable, propiedad o índice en línea {$this->current->line}, columna {$this->current->col}"
                );
            }
            return [
                'type' => 'increment',
                'target' => $target,
                'prefix' => true
            ];
        }

        if ($this->current->type === 'DECR') {
            $this->advance();
            $target = $this->parsePostfix();
            if (!in_array($target['type'], ['var','index','prop'], true)) {
                throw new RuntimeException(
                    "Operador -- requiere una variable, propiedad o índice en línea {$this->current->line}, columna {$this->current->col}"
                );
            }
            return [
                'type' => 'decrement',
                'target' => $target,
                'prefix' => true
            ];
        }

        return $this->parsePower();
    }

    /** Parse exponentiation as right-associative and tighter than unary signs. */
    private function parsePower(): array {
        $node = $this->parsePostfix();
        if ($this->current->type === 'POWER') {
            $this->advance();
            // Parse the right operand as unary so both 2^3^2 and 2^-2 work.
            $right = $this->parseUnary();
            return [
                'type' => 'binary',
                'op' => '^',
                'left' => $node,
                'right' => $right
            ];
        }
        return $node;
    }

    private function parsePostfix(): array {
        $node = $this->parsePrimary();
        while (true) {
            if ($this->current->type === 'LPAREN') {
                if ($node['type'] !== 'var') {
                    throw new RuntimeException(
                        "Sólo se pueden llamar funciones por nombre simple en línea {$this->current->line}, columna {$this->current->col}"
                    );
                }
                $fnName = $node['name'];
                $this->advance();
                $args = [];
                if ($this->current->type !== 'RPAREN') {
                    while (true) {
                        $args[] = $this->parseExpression();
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
                    'name' => $fnName,
                    'args' => $args,
                ];
                continue;
            }

            if ($this->current->type === 'LBRACKET') {
                $this->advance();
                $idx = $this->parseExpression();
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
                $propName = $this->current->value;
                $this->advance();
                $node = [
                    'type' => 'prop',
                    'object' => $node,
                    'name' => $propName,
                ];
                continue;
            }

            // NEW: Postfix increment/decrement
            if ($this->current->type === 'INCR') {
                if (!in_array($node['type'], ['var','index','prop'], true)) {
                    throw new RuntimeException(
                        "Operador ++ requiere una variable, propiedad o índice"
                    );
                }
                $this->advance();
                return [
                    'type' => 'increment',
                    'target' => $node,
                    'prefix' => false
                ];
            }

            if ($this->current->type === 'DECR') {
                if (!in_array($node['type'], ['var','index','prop'], true)) {
                    throw new RuntimeException(
                        "Operador -- requiere una variable, propiedad o índice"
                    );
                }
                $this->advance();
                return [
                    'type' => 'decrement',
                    'target' => $node,
                    'prefix' => false
                ];
            }

            break;
        }
        $node['line'] = $this->current->line;
        $node['col']  = $this->current->col;
        return $node;
    }

    private function parseQualifiedIdentifier(): array {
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

    private function parsePrimary() {
        $token = $this->current;
        switch ($token->type) {
            case 'IDENT':
                $segments = [];
                $currentToken = $this->current;

                $this->advance();
                $node = [
                    'type' => 'var',
                    'name' => $currentToken->value,
                    'line' => $currentToken->line,
                    'col'  => $currentToken->col
                ];
                $segments[] = $currentToken->value;

                while ($this->current->type === 'DOT') {
                    $this->advance();
                    if ($this->current->type !== 'IDENT') {
                        throw new RuntimeException("Se esperaba identificador tras '.'");
                    }
                    $propToken = $this->current;
                    $this->advance();

                    $segments[] = $propToken->value;
                    $node = [
                        'type' => 'prop',
                        'object' => $node,
                        'name' => $propToken->value,
                        'line' => $propToken->line,
                        'col'  => $propToken->col
                    ];
                }

                if ($this->current->type === 'LPAREN') {
                    $this->advance();
                    $args = $this->parseArgumentList();
                    $this->consume('RPAREN');
                    return [
                        'type' => 'call',
                        'name' => implode('.', $segments),
                        'args' => $args,
                        'line' => $node['line'],
                        'col'  => $node['col']
                    ];
                }

                return $this->continuePostfixFrom($node);

            case 'NUMBER':
                $this->advance();
                // Espera array [a,b] del Lexer y construye Complex desde array
                return [
                    'type' => 'literal',
                    'value' => Complex::createFromArray(is_array($token->value) ? $token->value : [ (float)$token->value, 0.0 ])
                ];
            case 'STRING':
                $this->advance();
                return ['type'=>'literal', 'value'=>$token->value];
            case 'TRUE':
                $this->advance();
                return ['type'=>'literal', 'value'=>true];
            case 'FALSE':
                $this->advance();
                return ['type'=>'literal', 'value'=>false];
            case 'IDENT':
                $this->advance();
                return ['type'=>'var', 'name'=>$token->value];
            case 'LPAREN':
                $this->advance();
                $expr = $this->parseExpression();
                $this->consume('RPAREN');
                return $expr;
            case 'LBRACE':
                $this->advance();
                $members = [];
                if ($this->current->type !== 'RBRACE') {
                    while (true) {
                        if (!in_array($this->current->type,['IDENT','STRING'],true)) {
                            throw new RuntimeException("Se esperaba clave de objeto en línea {$this->current->line}, col {$this->current->col}");
                        }
                        $keyTok = $this->current;
                        $this->advance();
                        $this->consume('COLON');
                        $valueNode = $this->parseExpression();
                        $members[] = [
                            'key' => $keyTok->value,
                            'value' => $valueNode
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
                    'type'=>'objectLiteral',
                    'members'=>$members,
                    'line' => $token->line,
                    'col'  => $token->col
                ];

            case 'LBRACKET':
                $this->advance();
                $elements = [];
                if ($this->current->type !== 'RBRACKET') {
                    while (true) {
                        $elements[] = $this->parseExpression();
                        if ($this->current->type === 'COMMA') {
                            $this->advance();
                            continue;
                        }
                        break;
                    }
                }
                $this->consume('RBRACKET');
                return [
                    'type'=>'arrayLiteral',
                    'elements'=>$elements,
                    'line' => $token->line,
                    'col'  => $token->col
                ];
        }
        throw new RuntimeException("Token inesperado en expresión: {$token->type} (línea {$token->line}, col {$token->col})");
    }

    private function literalKey(Token $tok): array {
        return match ($tok->type) {
            'IDENT'  => ['type'=>'literal','value'=>$tok->value, 'line'=>$tok->line, 'col'=>$tok->col],
            'STRING' => ['type'=>'literal','value'=>$tok->value, 'line'=>$tok->line, 'col'=>$tok->col],
            'NUMBER' => ['type'=>'literal','value'=>$tok->value, 'line'=>$tok->line, 'col'=>$tok->col],
            default  => throw new RuntimeException("Tipo de token no válido como clave: {$tok->type}")
        };
    }

    private function continuePostfixFrom(array $node): array {
        while (true) {
            if ($this->current->type === 'LPAREN') {
                if ($node['type'] !== 'var') {
                    throw new RuntimeException("Sólo se pueden llamar funciones por nombre simple");
                }
                $fnName = $node['name'];
                $this->advance();
                $args = [];
                if ($this->current->type !== 'RPAREN') {
                    while (true) {
                        $args[] = $this->parseExpression();
                        if ($this->current->type === 'COMMA') {
                            $this->advance();
                            continue;
                        }
                        break;
                    }
                }
                $this->consume('RPAREN');
                $node = [
                    'type'=>'call',
                    'name'=>$fnName,
                    'args'=>$args,
                    'line' => $this->current->line,
                    'col'  => $this->current->col
                ];
                continue;
            }
            if ($this->current->type === 'LBRACKET') {
                $this->advance();
                $idx = $this->parseExpression();
                $this->consume('RBRACKET');
                $node = [
                    'type'=>'index',
                    'array'=>$node,
                    'index'=>$idx,
                    'line' => $this->current->line,
                    'col'  => $this->current->col
                ];
                continue;
            }
            if ($this->current->type === 'DOT') {
                $this->advance();
                if ($this->current->type !== 'IDENT') {
                    throw new RuntimeException("Se esperaba nombre de propiedad tras '.'");
                }
                $propName = $this->current->value;
                $this->advance();
                $node = [
                    'type'=>'prop',
                    'object'=>$node,
                    'name'=>$propName,
                    'line' => $this->current->line,
                    'col'  => $this->current->col
                ];
                continue;
            }
            break;
        }
        return $node;
    }

    private function consume(string $type): void {
        if ($this->current->type !== $type) {
            throw new RuntimeException(
                "Esperaba token {$type} en línea {$this->current->line}, columna {$this->current->col}, encontrado {$this->current->type}"
            );
        }
        $this->advance();
    }

    private function advance(): void {
        $this->current = $this->lexer->nextToken();
    }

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

    private function match(string $type): bool {
        if ($this->current->type === $type) {
            $this->advance();
            return true;
        }
        return false;
    }

    private function parseArgumentList(): array {
        $args = [];
        if ($this->current->type === 'RPAREN') {
            return $args;
        }

        while (true) {
            $args[] = $this->parseExpression();
            if ($this->current->type !== 'COMMA') {
                break;
            }
            $this->advance();
        }

        return $args;
    }
}
