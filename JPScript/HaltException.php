<?php

/* =======================
 *  EXCEPCIONES DE CONTROL
 * ======================= */

class HaltExecution extends Exception {
    public function __construct(?string $message = null) {
        parent::__construct($message ?? 'halt');
    }
}
