/**
 * Where Lens keeps sessions (D-042, D-045). In memory on one machine; the hosted Lens keeps them in its
 * DynamoDB table, with the same expiry. A record past `expires` is never returned.
 */
export interface Store {
  get<T>(key: string): Promise<T | null>;
  /** `expires`: epoch milliseconds. */
  put<T>(key: string, value: T, expires: number): Promise<void>;
  delete(key: string): Promise<void>;
}

export class MemoryStore implements Store {
  private readonly items = new Map<string, { value: unknown; expires: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  async get<T>(key: string): Promise<T | null> {
    const hit = this.items.get(key);
    if (!hit) return null;
    if (hit.expires <= this.now()) {
      this.items.delete(key);
      return null;
    }
    return structuredClone(hit.value) as T;
  }

  async put<T>(key: string, value: T, expires: number): Promise<void> {
    this.items.set(key, { value: structuredClone(value), expires });
  }

  async delete(key: string): Promise<void> {
    this.items.delete(key);
  }
}
