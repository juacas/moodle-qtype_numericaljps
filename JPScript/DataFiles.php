<?php
/**
 * Text data attachments carried by a JPScript context.
 *
 * @package qtype_numericaljps
 */
class JPScriptDataFiles {
    public const MAX_FILES = 20;
    public const MAX_FILE_BYTES = 262144;
    public const MAX_TOTAL_BYTES = 1048576;

    /** Validate the serialized files without touching the filesystem. */
    public static function validate(array $files): void {
        if (count($files) > self::MAX_FILES) {
            throw new InvalidArgumentException('Demasiados adjuntos de datos (máximo 20).');
        }
        $total = 0;
        foreach ($files as $name => $file) {
            if (!is_string($name) || $name === '' || strlen($name) > 120 ||
                    preg_match('~[\\/\x00-\x1f\x7f]~', $name)) {
                throw new InvalidArgumentException('Nombre de adjunto no válido.');
            }
            if (!is_array($file) || !isset($file['format'], $file['content']) ||
                    !is_string($file['format']) || !is_string($file['content'])) {
                throw new InvalidArgumentException("Adjunto '$name' no válido.");
            }
            $format = strtolower(pathinfo($name, PATHINFO_EXTENSION));
            if (!in_array($format, ['csv', 'json'], true) || $file['format'] !== $format) {
                throw new InvalidArgumentException("El formato de '$name' debe ser CSV o JSON y coincidir con su extensión.");
            }
            $size = strlen($file['content']);
            $total += $size;
            if ($size > self::MAX_FILE_BYTES || $total > self::MAX_TOTAL_BYTES) {
                throw new InvalidArgumentException('Los adjuntos superan el límite de tamaño.');
            }
            if (!mb_check_encoding($file['content'], 'UTF-8')) {
                throw new InvalidArgumentException("El adjunto '$name' debe estar codificado en UTF-8.");
            }
            if ($format === 'json') {
                json_decode(self::withoutBom($file['content']), true, 128, JSON_THROW_ON_ERROR);
            } else {
                self::parseCsv($file['content']);
            }
        }
    }

    /** Load one attachment as a CSV matrix or a JSON value. */
    public static function load(array $files, string $name, bool $header = false) {
        if (!array_key_exists($name, $files)) {
            throw new RuntimeException("Adjunto '$name' no encontrado.");
        }
        $file = $files[$name];
        if ($file['format'] === 'json') {
            if ($header) {
                throw new InvalidArgumentException('La opción de cabecera solo se aplica a CSV.');
            }
            return json_decode(self::withoutBom($file['content']), true, 128, JSON_THROW_ON_ERROR);
        }
        $rows = self::parseCsv($file['content']);
        if ($header && $rows) {
            array_shift($rows);
        }
        return $rows;
    }

    /** Extract a zero-based column from every row of a matrix. */
    public static function column($matrix, int $index): array {
        if (!is_array($matrix) || $index < 0) {
            throw new InvalidArgumentException('data.column espera una matriz y un índice de columna no negativo.');
        }
        $result = [];
        foreach ($matrix as $rownum => $row) {
            if (!is_array($row) || !array_key_exists($index, $row)) {
                throw new InvalidArgumentException("No existe la columna $index en la fila $rownum.");
            }
            $result[] = $row[$index];
        }
        return $result;
    }

    /** Read a CSV column directly and convert its values to numbers. */
    public static function loadNumber(array $files, string $name, int $index, bool $header = false): array {
        if (!isset($files[$name]) || $files[$name]['format'] !== 'csv') {
            throw new InvalidArgumentException("data.loadNumber requiere un adjunto CSV: '$name'.");
        }
        $values = self::column(self::load($files, $name, $header), $index);
        foreach ($values as $row => &$value) {
            if (!is_numeric($value) || !is_finite((float)$value)) {
                throw new InvalidArgumentException("Valor no numérico en la fila $row de '$name'.");
            }
            $value = (float)$value;
        }
        unset($value);
        return $values;
    }

    /** Extract an attribute, including a dotted nested path, from every object. */
    public static function attribute($objects, string $path): array {
        if (!is_array($objects) || $path === '') {
            throw new InvalidArgumentException('data.attribute espera un array de objetos y un atributo.');
        }
        $result = [];
        foreach ($objects as $index => $object) {
            $value = $object;
            foreach (explode('.', $path) as $part) {
                if ($part === '' || !is_array($value) || !array_key_exists($part, $value)) {
                    throw new InvalidArgumentException("Falta el atributo '$path' en el elemento $index.");
                }
                $value = $value[$part];
            }
            $result[] = $value;
        }
        return $result;
    }

    /** Read an attribute directly from a JSON array of objects. */
    public static function loadAttribute(array $files, string $name, string $path): array {
        if (!isset($files[$name]) || $files[$name]['format'] !== 'json') {
            throw new InvalidArgumentException("data.loadAttribute requiere un adjunto JSON: '$name'.");
        }
        return self::attribute(self::load($files, $name), $path);
    }

    /** Parse RFC-style CSV with quoted delimiters and newlines. */
    private static function parseCsv(string $content): array {
        $content = self::withoutBom($content);
        if ($content === '') {
            return [];
        }
        $delimiter = self::csvDelimiter($content);
        $stream = fopen('php://temp', 'w+');
        fwrite($stream, $content);
        rewind($stream);
        $rows = [];
        $width = null;
        while (($row = fgetcsv($stream, 0, $delimiter, '"', '')) !== false) {
            if ($row === [null]) {
                continue;
            }
            if ($width === null) {
                $width = count($row);
            } else if (count($row) !== $width) {
                fclose($stream);
                throw new InvalidArgumentException('El CSV contiene filas con diferente número de columnas.');
            }
            $rows[] = $row;
            if (count($rows) > 10000 || $width > 256) {
                fclose($stream);
                throw new InvalidArgumentException('El CSV supera el límite de filas o columnas.');
            }
        }
        fclose($stream);
        return $rows;
    }

    private static function withoutBom(string $content): string {
        return str_starts_with($content, "\xEF\xBB\xBF") ? substr($content, 3) : $content;
    }

    /** Select comma or semicolon from the first CSV record, ignoring quoted separators. */
    private static function csvDelimiter(string $content): string {
        $quoted = false;
        $commas = 0;
        $semicolons = 0;
        $length = strlen($content);
        for ($i = 0; $i < $length; $i++) {
            $char = $content[$i];
            if ($char === '"') {
                if ($quoted && $i + 1 < $length && $content[$i + 1] === '"') {
                    $i++;
                } else {
                    $quoted = !$quoted;
                }
            } else if (!$quoted) {
                if ($char === "\r" || $char === "\n") {
                    break;
                }
                if ($char === ',') {
                    $commas++;
                } else if ($char === ';') {
                    $semicolons++;
                }
            }
        }
        return $semicolons > $commas ? ';' : ',';
    }
}
