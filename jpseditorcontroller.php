<?php
declare(strict_types=1);
header('Content-Type: application/json');

//$jpscriptid = required_param('jpscriptid', PARAM_INT);


//require_capability('qtype/numericaljps:execjpscripts');
require_once('./JPScript/JPScripterAPI.php'); // Carga la clase como librería

/**
 * Runner for JPScript scripts via POST.
 */

try {
    $raw = file_get_contents('php://input');
    if ($raw === false) {
        throw new RuntimeException('No input');
    }
    // Convert to UNICODE.
    $json = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);

    if (!isset($json['script']) && !isset($json['scriptFile'])) {
        throw new InvalidArgumentException('script o scriptFile requerido');
    }
    // Timer start.
    $startTime = microtime(true);
    $script = $json['script'];
    $interp = new JPScripterInterpreter($script);
    $result = $interp->runScript((object)($json['context'] ?? new stdClass()));
    // Timer end.
    $endTime = microtime(true);
    $result->executionTimeMs = ($endTime - $startTime) * 1000;
    echo json_encode($result, JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(400);
    echo json_encode([
        'terminated' => true,
        'reason' => 'Exception',
        'error' => $e->getMessage(),
        'type' => get_class($e),
    ], JSON_UNESCAPED_UNICODE);
}