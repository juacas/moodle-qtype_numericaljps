<?php

/** Limits one JPScript execution by steps, elapsed wall-clock time, or both. */
final class JPScriptExecutionControl {
    private int $steps = 0;
    private ?float $startedAt = null;

    private function __construct(
        private readonly ?int $maxSteps,
        private readonly ?float $maxSeconds
    ) {
    }

    /** Create a control from independent limits. Zero or null disables that limit. */
    public static function fromLimits(?int $maxSteps, ?float $maxSeconds, float $timeMultiplier = 1.0): self {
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
        return new self($maxSteps, $maxSeconds);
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
}
