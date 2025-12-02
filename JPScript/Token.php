<?php
/* =======================
 *  TOKEN
 * ======================= */

class Token {
    public string $type;
    public $value;
    public int $line;
    public int $col;

    public function __construct(string $type, $value = null, int $line = 1, int $col = 1) {
        $this->type  = $type;
        $this->value = $value;
        $this->line  = $line;
        $this->col   = $col;
    }
}