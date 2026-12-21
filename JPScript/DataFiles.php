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
 * Text data attachments carried by a JPScript context.
 *
 * @package qtype_numericaljps
 * @copyright  2025 Juan Pablo de Castro <juan.pablo.de.castro@gmail.com>
 * @license    http://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

namespace qtype_numericaljps\jpscript;

use DateTime;
use DateTimeImmutable;
use DateTimeZone;
use InvalidArgumentException;
use RuntimeException;
use Throwable;

/**
 * Validates attached data files and exposes CSV and JSON data to the interpreter.
 */
class JPScriptDataFiles {
    /**
     * Defines the max_files value.
     */
    public const MAX_FILES = 20;
    /**
     * Defines the max_file_bytes value.
     */
    public const MAX_FILE_BYTES = 262144;
    /**
     * Defines the max_total_bytes value.
     */
    public const MAX_TOTAL_BYTES = 1048576;

    /**
     * Handles validate.
     *
     * Validate the serialized files without touching the filesystem.
     */
    public static function validate(array $files): void {
        if (count($files) > self::MAX_FILES) {
            throw new InvalidArgumentException('Demasiados adjuntos de datos (máximo 20).');
        }
        $total = 0;
        foreach ($files as $name => $file) {
            if (
                !is_string($name) || $name === '' || strlen($name) > 120 ||
                    preg_match('~[\\/\x00-\x1f\x7f]~', $name)
            ) {
                throw new InvalidArgumentException('Nombre de adjunto no válido.');
            }
            if (
                !is_array($file) || !isset($file['format'], $file['content']) ||
                    !is_string($file['format']) || !is_string($file['content'])
            ) {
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
                json_decode(self::withoutbom($file['content']), true, 128, JSON_THROW_ON_ERROR);
            } else {
                self::parsecsv($file['content']);
            }
        }
    }

    /**
     * Handles load.
     *
     * Load one attachment as a CSV matrix or a JSON value.
     */
    public static function load(array $files, string $name, bool $header = false) {
        if (!array_key_exists($name, $files)) {
            throw new RuntimeException("Adjunto '$name' no encontrado.");
        }
        $file = $files[$name];
        if ($file['format'] === 'json') {
            if ($header) {
                throw new InvalidArgumentException('La opción de cabecera solo se aplica a CSV.');
            }
            return json_decode(self::withoutbom($file['content']), true, 128, JSON_THROW_ON_ERROR);
        }
        $rows = self::parsecsv($file['content']);
        if ($header && $rows) {
            array_shift($rows);
        }
        return $rows;
    }

    /**
     * Handles column.
     *
     * Extract a zero-based column from every row of a matrix.
     */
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

    /**
     * Handles load number.
     *
     * Read a one-based CSV column ordinal directly and convert its values to numbers.
     */
    public static function loadnumber(array $files, string $name, int $column, bool $header = false): array {
        if (!isset($files[$name]) || $files[$name]['format'] !== 'csv') {
            throw new InvalidArgumentException("data.loadNumber requiere un adjunto CSV: '$name'.");
        }
        if ($column < 1) {
            throw new InvalidArgumentException('data.loadNumber espera un ordinal de columna CSV que empiece en 1.');
        }
        $values = self::column(self::load($files, $name, $header), $column - 1);
        foreach ($values as $row => &$value) {
            if (!is_numeric($value) || !is_finite((float)$value)) {
                throw new InvalidArgumentException("Valor no numérico en la fila $row de '$name'.");
            }
            $value = (float)$value;
        }
        unset($value);
        return $values;
    }

    /**
     * Load and parse date values from a one-based CSV column ordinal.
     *
     * @param array $files Data attachments in the current JPScript context.
     * @param string $name CSV attachment name.
     * @param int $column One-based CSV column ordinal.
     * @param string $format PHP date format, or "timestamp" for integer Unix seconds.
     * @param bool $header Whether to skip the first row.
     * @return string[] Parsed timestamps in ISO 8601 UTC format.
     */
    public static function loadtimes(array $files, string $name, int $column, string $format, bool $header = false): array {
        if (!isset($files[$name]) || $files[$name]['format'] !== 'csv') {
            throw new InvalidArgumentException("data.loadTimes requiere un adjunto CSV: '$name'.");
        }
        if ($column < 1) {
            throw new InvalidArgumentException('data.loadTimes espera un ordinal de columna CSV que empiece en 1.');
        }
        return self::parsetimes(self::column(self::load($files, $name, $header), $column - 1), $format);
    }

    /**
     * Parse a vector of date strings into ISO 8601 UTC strings.
     *
     * The format uses PHP DateTime format tokens. Unspecified fields are reset
     * to their epoch defaults, and malformed or normalized dates are rejected.
     *
     * @param array $values Date strings, or integer Unix timestamps when format is "timestamp".
     * @param string $format PHP DateTime format string, or the special value "timestamp".
     * @param string|null $timezone Optional PHP timezone name; defaults to Moodle's timezone.
     * @return string[] Parsed values as ISO 8601 UTC strings.
     */
    public static function parsetimes(array $values, string $format, ?string $timezone = null): array {
        if ($format === '') {
            throw new InvalidArgumentException('data.parseTimes requiere un formato de fecha.');
        }
        if (strtolower($format) === 'timestamp') {
            $parsed = [];
            foreach ($values as $index => $value) {
                if ($value instanceof Complex) {
                    $number = $value->getreal();
                    $valid = $value->getim() == 0.0 && is_finite($number) && floor($number) == $number;
                } else if (is_int($value)) {
                    $number = $value;
                    $valid = true;
                } else if (is_string($value) && preg_match('/^-?\d+$/D', $value)) {
                    $number = filter_var($value, FILTER_VALIDATE_INT);
                    $valid = $number !== false;
                } else {
                    $valid = false;
                }
                if (!$valid) {
                    throw new InvalidArgumentException("Timestamp entero no válido en el elemento $index de data.parseTimes.");
                }
                try {
                    $date = new DateTimeImmutable('@' . sprintf('%.0f', $number));
                } catch (Throwable $error) {
                    throw new InvalidArgumentException(
                        "Timestamp fuera de rango en el elemento $index de data.parseTimes.",
                        0,
                        $error
                    );
                }
                $parsed[] = self::toiso8601($date);
            }
            return $parsed;
        }
        try {
            $zone = new DateTimeZone($timezone ?? date_default_timezone_get());
        } catch (Throwable $error) {
            throw new InvalidArgumentException('Zona horaria no válida para data.parseTimes.', 0, $error);
        }
        $format = str_starts_with($format, '!') ? $format : '!' . $format;
        $parsed = [];
        foreach ($values as $index => $value) {
            if (!is_string($value)) {
                throw new InvalidArgumentException("data.parseTimes espera texto; elemento $index no válido.");
            }
            $date = DateTimeImmutable::createFromFormat($format, $value, $zone);
            $errors = DateTimeImmutable::getLastErrors();
            if ($date === false || ($errors !== false && ($errors['warning_count'] || $errors['error_count']))) {
                throw new InvalidArgumentException("Fecha no válida en el elemento $index de data.parseTimes.");
            }
            $parsed[] = self::toiso8601($date);
        }
        return $parsed;
    }

    /**
     * Handles to iso8601.
     *
     * Format a date as an ISO 8601 instant in UTC with millisecond precision.
     */
    private static function toiso8601(DateTimeImmutable $date): string {
        return $date->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\\TH:i:s.v\\Z');
    }

    /**
     * Handles attribute.
     *
     * Extract an attribute, including a dotted nested path, from every object.
     */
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

    /**
     * Handles load attribute.
     *
     * Read an attribute directly from a JSON array of objects.
     */
    public static function loadattribute(array $files, string $name, string $path): array {
        if (!isset($files[$name]) || $files[$name]['format'] !== 'json') {
            throw new InvalidArgumentException("data.loadAttribute requiere un adjunto JSON: '$name'.");
        }
        return self::attribute(self::load($files, $name), $path);
    }

    /**
     * Handles parse csv.
     *
     * Parse RFC-style CSV with quoted delimiters and newlines.
     */
    private static function parsecsv(string $content): array {
        $content = self::withoutbom($content);
        if ($content === '') {
            return [];
        }
        $delimiter = self::csvdelimiter($content);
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

    /**
     * Handles without bom.
     */
    private static function withoutbom(string $content): string {
        return str_starts_with($content, "\xEF\xBB\xBF") ? substr($content, 3) : $content;
    }

    /**
     * Handles csv delimiter.
     *
     * Select comma or semicolon from the first CSV record, ignoring quoted separators.
     */
    private static function csvdelimiter(string $content): string {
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
