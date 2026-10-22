<?php
// This entry point accepts scripts and local file paths from standard input.
// It must never be exposed through a web server, including PHP's built-in one.
if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit;
}

require_once __DIR__ . '/JPScripter.php';
/* =======================
 *  MAIN: JSON in/out
 * ======================= */

$input = file_get_contents('php://stdin');
$data  = json_decode($input, true);

if (!is_array($data)) {
    fwrite(STDERR, "Entrada JSON inválida.\n");
    exit(1);
}

// Determinar origen del script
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
} elseif (isset($data['script'])) {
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
    $ast = $parser->parseProgram();

    $output = [];
    $env    = new Environment($globals);
    $limit = isset($data['executionLimit']) ? (string)$data['executionLimit'] : '10000';
    $language = isset($data['language']) ? (string)$data['language'] : null;
    $interp = new JPScripter($env, $output, JPScriptExecutionControl::fromSetting($limit), $files, null, $language);
    $interp->execProgram($ast);

    $result = [
        'terminated' => false,
        'vars'       => $env->allGlobals(),
        'output'     => $output,
        'steps'      => $interp->getStepCount()
    ];

    echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n";

} catch (HaltExecution $e) {
    // terminación explícita por halt()
    $result = [
        'terminated' => true,
        'reason'     => $e->getMessage(),
        'vars'       => isset($env) ? $env->allGlobals() : [],
        'output'     => $output ?? [],
        'steps'      => isset($interp) ? $interp->getStepCount() : 0
    ];
    echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n";
    exit(0);

} catch (Throwable $e) {
    $err = [
        'error' => $e->getMessage()
    ];
    echo json_encode($err, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n";
    exit(1);
}
