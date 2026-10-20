<?php

/** Limits one JPScript execution by either steps or elapsed wall-clock time. */
final class JPScriptExecutionControl {
    private int $steps = 0;
    private ?float $startedAt = null;

    private function __construct(
        private readonly ?int $maxSteps,
        private readonly ?float $maxSeconds
    ) {
    }

    /** A bare positive integer means steps; a positive number followed by ms or s means time. */
    public static function fromSetting(string $setting): self {
        $setting = trim($setting);
        if (preg_match('/^[1-9][0-9]*$/D', $setting)) {
            $steps = filter_var($setting, FILTER_VALIDATE_INT);
            if ($steps === false) {
                throw new InvalidArgumentException('El límite de pasos no es válido.');
            }
            return new self($steps, null);
        }
        if (preg_match('/^([0-9]+(?:\.[0-9]+)?)(ms|s)$/D', $setting, $match)) {
            $seconds = (float)$match[1] * ($match[2] === 'ms' ? 0.001 : 1);
            if (is_finite($seconds) && $seconds > 0) {
                return new self(null, $seconds);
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
}
