import { describe, expect, it, vi } from 'vitest';
import { Bulkhead } from './Bulkhead';
import { CircuitBreaker } from './CircuitBreaker';
import { Deadline } from './deadline';
import { retry } from './Retry';

describe('resilience primitives', () => {
  it('rejects work beyond a bulkhead queue', async () => {
    let release!: () => void;
    const blocked = new Promise<void>((resolve) => { release = resolve; });
    const bulkhead = new Bulkhead(1, 0);
    const running = bulkhead.run(() => blocked);
    await expect(bulkhead.run(() => Promise.resolve())).rejects.toThrow('BULKHEAD_REJECTED');
    release();
    await running;
  });

  it('opens and recovers a circuit with one half-open probe', async () => {
    let now = 0;
    const circuit = new CircuitBreaker(2, 100, () => now);
    await expect(circuit.run(() => Promise.reject(new Error('failure')))).rejects.toThrow('failure');
    await expect(circuit.run(() => Promise.reject(new Error('failure')))).rejects.toThrow('failure');
    await expect(circuit.run(() => Promise.resolve())).rejects.toThrow('CIRCUIT_OPEN');
    now = 100;
    await expect(circuit.run(() => Promise.resolve('healthy'))).resolves.toBe('healthy');
    expect(circuit.snapshot()).toBe('closed');
  });

  it('does not count an explicitly non-infrastructure failure toward the circuit', async () => {
    const circuit = new CircuitBreaker(1, 100);
    await expect(circuit.run(() => Promise.reject(new Error('invalid request')), () => false)).rejects.toThrow('invalid request');
    expect(circuit.snapshot()).toBe('closed');
    await expect(circuit.run(() => Promise.resolve('healthy'))).resolves.toBe('healthy');
  });

  it('does not let an older in-flight success close a newly opened circuit', async () => {
    let resolveOlder!: (value: string) => void;
    const olderOperation = new Promise<string>((resolve) => { resolveOlder = resolve; });
    const circuit = new CircuitBreaker(1, 100);
    const olderRun = circuit.run(() => olderOperation);

    await expect(circuit.run(() => Promise.reject(new Error('failure')))).rejects.toThrow('failure');
    expect(circuit.snapshot()).toBe('open');

    resolveOlder('healthy');
    await expect(olderRun).resolves.toBe('healthy');
    expect(circuit.snapshot()).toBe('open');
    await expect(circuit.run(() => Promise.resolve('unexpected'))).rejects.toThrow('CIRCUIT_OPEN');
  });

  it('releases a half-open probe when the failure classifier throws', async () => {
    let now = 0;
    const circuit = new CircuitBreaker(1, 100, () => now);
    await expect(circuit.run(() => Promise.reject(new Error('failure')))).rejects.toThrow('failure');

    now = 100;
    await expect(circuit.run(
      () => Promise.reject(new Error('operation failure')),
      () => { throw new Error('classifier failure'); },
    )).rejects.toThrow('classifier failure');
    expect(circuit.snapshot()).toBe('halfopen');

    await expect(circuit.run(() => Promise.resolve('healthy'))).resolves.toBe('healthy');
    expect(circuit.snapshot()).toBe('closed');
  });

  it('retries only within the declared safe mode and total deadline', async () => {
    const work = vi.fn().mockRejectedValueOnce(new Error('temporary')).mockResolvedValue('done');
    const deadline = Deadline.after(1_000);
    await expect(retry(work, { mode: 'read', attempts: 2, minimumDelayMilliseconds: 0, maximumDelayMilliseconds: 0,
      deadline, retryable: () => true, random: () => 0 })).resolves.toBe('done');
    expect(work).toHaveBeenCalledTimes(2);
    deadline.dispose();
  });
});
