export interface CartQuantityUpdate {
  cartItemId: string;
  listingId: string;
  quantity: number;
}

export interface CartQuantitySync {
  schedule: (update: CartQuantityUpdate) => void;
  flush: () => Promise<void>;
  cancel: () => void;
}

export function createCartQuantitySync(
  write: (update: CartQuantityUpdate) => Promise<void>,
  onError: (cause: unknown) => void,
  delayMs = 350
): CartQuantitySync {
  const pending = new Map<string, CartQuantityUpdate>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const active = new Map<string, Promise<void>>();

  const commit = (cartItemId: string): Promise<void> => {
    const update = pending.get(cartItemId);
    if (!update) return active.get(cartItemId) ?? Promise.resolve();
    pending.delete(cartItemId);

    const previous = active.get(cartItemId) ?? Promise.resolve();
    const current = previous.catch(() => undefined).then(() => write(update));
    active.set(cartItemId, current);
    current.then(
      () => {
        if (active.get(cartItemId) === current) active.delete(cartItemId);
      },
      (cause) => {
        if (active.get(cartItemId) === current) {
          active.delete(cartItemId);
          if (!pending.has(cartItemId)) pending.set(cartItemId, update);
        }
        onError(cause);
      }
    );
    return current;
  };

  return {
    schedule(update) {
      pending.set(update.cartItemId, update);
      const timer = timers.get(update.cartItemId);
      if (timer) clearTimeout(timer);
      timers.set(update.cartItemId, setTimeout(() => {
        timers.delete(update.cartItemId);
        void commit(update.cartItemId);
      }, delayMs));
    },
    async flush() {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      const ids = new Set([...pending.keys(), ...active.keys()]);
      await Promise.all([...ids].map(commit));
    },
    cancel() {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      pending.clear();
    },
  };
}
