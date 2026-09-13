export type CircuitState = 'closed' | 'open' | 'halfopen';

export class CircuitBreaker {
  private failures = 0;
  private openedAt = 0;
  private state: CircuitState = 'closed';
  private probing = false;
  private generation = 0;

  constructor(private readonly threshold: number, private readonly recoveryMilliseconds: number, private readonly now: () => number = Date.now) {
    if (!Number.isSafeInteger(threshold) || threshold < 1 || !Number.isSafeInteger(recoveryMilliseconds) || recoveryMilliseconds < 1) {
      throw new Error('CIRCUIT_BREAKER_INVALID');
    }
  }

  async run<T>(operation: () => Promise<T>, countsAsFailure: (cause: unknown) => boolean = () => true): Promise<T> {
    const generation = this.before();
    try {
      const result = await operation();
      this.succeed(generation);
      return result;
    } catch (cause) {
      let failure: boolean;
      try {
        failure = countsAsFailure(cause);
      } catch (classificationCause) {
        this.releaseProbe(generation);
        throw classificationCause;
      }
      if (failure) this.fail(generation);
      else this.succeed(generation);
      throw cause;
    }
  }

  snapshot(): CircuitState {
    if (this.state === 'open' && this.now() - this.openedAt >= this.recoveryMilliseconds) return 'halfopen';
    return this.state;
  }

  private before(): number {
    if (this.state === 'open' && this.now() - this.openedAt >= this.recoveryMilliseconds) {
      this.state = 'halfopen';
      this.generation += 1;
    }
    if (this.state === 'open' || (this.state === 'halfopen' && this.probing)) throw new Error('CIRCUIT_OPEN');
    if (this.state === 'halfopen') this.probing = true;
    return this.generation;
  }

  private succeed(generation: number): void {
    if (generation !== this.generation) return;
    this.failures = 0;
    this.probing = false;
    if (this.state !== 'closed') {
      this.state = 'closed';
      this.generation += 1;
    }
  }

  private fail(generation: number): void {
    if (generation !== this.generation) return;
    this.probing = false;
    this.failures += 1;
    if (this.state === 'halfopen' || this.failures >= this.threshold) {
      this.state = 'open';
      this.openedAt = this.now();
      this.generation += 1;
    }
  }

  private releaseProbe(generation: number): void {
    if (generation === this.generation && this.state === 'halfopen') this.probing = false;
  }
}
