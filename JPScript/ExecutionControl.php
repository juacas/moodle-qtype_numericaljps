<?php

/** Limits one JPScript execution by steps, elapsed wall-clock time, or both. */
final class JPScriptExecutionControl {
    private int $steps = 0;
    private ?float $startedAt = null;

    private function __construct(
        private readonly ?int $maxSteps,
        private readonly ?float $maxSeconds,
        private readonly int $maxGeneratedSize
    ) {
    }

    /** Create a control from independent limits. Zero or null disables that limit. */
    public static function fromLimits(?int $maxSteps, ?float $maxSeconds, float $timeMultiplier = 1.0,
            ?int $maxGeneratedSize = null): self {
        if (!is_finite($timeMultiplier) || $timeMultiplier <= 0) {
            throw new InvalidArgumentException('El multiplicador de tiempo debe ser positivo.');
        }
        if ($maxSteps !== null && $maxSteps < 0) {
            throw new InvalidArgumentException('El límite de pasos no puede ser negativo.');
        }
        if ($maxSeconds !== null && (!is_finite($maxSeconds) || $maxSeconds < 0)) {
            throw new InvalidArgumentException('El límite de tiempo no puede ser negativo.');
        }
        $maxSteps = $maxSteps ?: null;
        $maxSeconds = $maxSeconds ? $maxSeconds * $timeMultiplier : null;
        if ($maxSteps === null && $maxSeconds === null) {
            throw new InvalidArgumentException('Debe definirse al menos un límite de ejecución.');
        }
        $maxGeneratedSize ??= self::configuredGeneratedSizeLimit();
        if ($maxGeneratedSize < 1) {
            throw new InvalidArgumentException('El límite de datos generados debe ser positivo.');
        }
        return new self($maxSteps, $maxSeconds, $maxGeneratedSize);
    }

    /**
     * A bare positive integer means steps; a positive number followed by ms or s means time.
     * The multiplier only applies to time limits, never to step limits.
     */
    public static function fromSetting(string $setting, float $timeMultiplier = 1.0): self {
        if (!is_finite($timeMultiplier) || $timeMultiplier <= 0) {
            throw new InvalidArgumentException('El multiplicador de tiempo debe ser positivo.');
        }
        $setting = trim($setting);
        if (preg_match('/^[1-9][0-9]*$/D', $setting)) {
            $steps = filter_var($setting, FILTER_VALIDATE_INT);
            if ($steps === false) {
                throw new InvalidArgumentException('El límite de pasos no es válido.');
            }
            return self::fromLimits($steps, null, $timeMultiplier);
        }
        if (preg_match('/^([0-9]+(?:\.[0-9]+)?)(ms|s)$/D', $setting, $match)) {
            $seconds = (float)$match[1] * ($match[2] === 'ms' ? 0.001 : 1);
            if (is_finite($seconds) && $seconds > 0) {
                return self::fromLimits(null, $seconds, $timeMultiplier);
            }
        }
        throw new InvalidArgumentException('Use un número positivo de pasos, o un tiempo como 500ms o 2s.');
    }

    public function step(): void {
        if ($this->startedAt === null) {
            $this->startedAt = microtime(true);
        }
        $this->steps++;
        if ($this->maxSteps !== null && $this->steps > $this->maxSteps) {
            throw new RuntimeException('Límite de pasos excedido');
        }
        if ($this->maxSeconds !== null && microtime(true) - $this->startedAt >= $this->maxSeconds) {
            throw new RuntimeException('Tiempo máximo de ejecución excedido');
        }
    }

    public function getStepCount(): int {
        return $this->steps;
    }

    public function getMaxSteps(): ?int {
        return $this->maxSteps;
    }

    public function getMaxSeconds(): ?float {
        return $this->maxSeconds;
    }

    public function getMaxGeneratedSize(): int {
        return $this->maxGeneratedSize;
    }

    /** Reject an allocation before a function or operator creates it. */
    public function assertGeneratedSize(int $size): void {
        if ($size < 0 || $size > $this->maxGeneratedSize) {
            throw new RuntimeException("Límite de datos generados excedido ({$this->maxGeneratedSize}).");
        }
    }

    /** Check strings and collection results at the runtime boundary. */
    public function assertValueWithinLimits($value): void {
        if (is_string($value)) {
            $length = function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
            $this->assertGeneratedSize($length);
            return;
        }
        if (is_array($value)) {
            $count = 0;
            $pending = [$value];
            while ($pending) {
                $current = array_pop($pending);
                foreach ($current as $item) {
                    $count++;
                    $this->assertGeneratedSize($count);
                    if (is_array($item)) {
                        $pending[] = $item;
                    } else if (is_string($item)) {
                        $length = function_exists('mb_strlen') ? mb_strlen($item, 'UTF-8') : strlen($item);
                        $this->assertGeneratedSize($length);
                    }
                }
            }
        }
    }

    private static function configuredGeneratedSizeLimit(): int {
        if (defined('MOODLE_INTERNAL') && function_exists('get_config')) {
            $configured = get_config('qtype_numericaljps', 'executionmaxgeneratedsize');
            if ($configured !== false && (int)$configured > 0) {
                return (int)$configured;
            }
        }
        return 20000;
    }
}
