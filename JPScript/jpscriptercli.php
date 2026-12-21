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

use Throwable;

// This entry point accepts scripts and local file paths from standard input.
// It must never be exposed through a web server, including PHP's built-in one.

// Standalone JPScript entry point; it is also loaded by CLI tools before Moodle bootstrap.
// phpcs:disable moodle.Files.MoodleInternal

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit;
}

require_once(__DIR__ . '/JPScripter.php');
/* =======================
 *  MAIN: JSON in/out
 * ======================= */

$input = file_get_contents('php://stdin');
$data  = json_decode($input, true);

if (!is_array($data)) {
    fwrite(STDERR, "Entrada JSON inválida.\n");
    exit(1);
}

// Determinar origen del script.
$script = null;
if (isset($data['scriptFile'])) {
    $path = $data['scriptFile'];
    if (!is_string($path)) {
        fwrite(STDERR, "'scriptFile' debe ser una cadena.\n");
        exit(1);
    }
    if (!is_readable($path)) {
        fwrite(STDERR, "No se puede leer el fichero de script: {$path}\n");
        exit(1);
    }
    $script = file_get_contents($path);
} else if (isset($data['script'])) {
    $script = (string)$data['script'];
} else {
    fwrite(STDERR, "Falta 'script' o 'scriptFile' en la entrada JSON.\n");
    exit(1);
}

$globals = $data['context']['vars'] ?? [];
$files = $data['context']['files'] ?? [];

$lexer  = new Lexer($script);
$parser = new Parser($lexer);

try {
    $ast = $parser->parseprogram();

    $output = [];
    $env    = new Environment($globals);
    $limit = isset($data['executionLimit']) ? (string)$data['executionLimit'] : '10000';
    $language = isset($data['language']) ? (string)$data['language'] : null;
    $interp = new JPScripter($env, $output, JPScriptExecutionControl::fromsetting($limit), $files, null, $language);
    $interp->execprogram($ast);

    $result = [
        'terminated' => false,
        'vars'       => $env->allglobals(),
        'output'     => $output,
        'steps'      => $interp->getstepcount(),
    ];

    echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n";
} catch (HaltExecution $e) {
    // Terminación explícita por halt().
    $result = [
        'terminated' => true,
        'reason'     => $e->getMessage(),
        'vars'       => isset($env) ? $env->allglobals() : [],
        'output'     => $output ?? [],
        'steps'      => isset($interp) ? $interp->getstepcount() : 0,
    ];
    echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n";
    exit(0);
} catch (Throwable $e) {
    $err = [
        'error' => $e->getMessage(),
    ];
    echo json_encode($err, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n";
    exit(1);
}
