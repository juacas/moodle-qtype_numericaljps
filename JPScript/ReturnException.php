<?php

/* =======================
 *  EXCEPCIONES DE CONTROL
 * ======================= */

class ReturnException extends Exception {
    public $value;
    public function __construct($value) {
        parent::__construct("return");
        $this->value = $value;
    }
}
