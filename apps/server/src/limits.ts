export type RequestLimiter = {
  take(key: string): number | null;
};

export function requestLimiter(perWindow: number, windowMs = 60_000, now: () => number = Date.now): RequestLimiter {
  const windows = new Map<string, { start: number; count: number }>();
  return {
    take(key) {
      const time = now();
      const current = windows.get(key);
      if (!current || time - current.start >= windowMs) {
        for (const [name, window] of windows) if (time - window.start >= windowMs) windows.delete(name);
        windows.set(key, { start: time, count: 1 });
        return null;
      }
      if (current.count < perWindow) {
        current.count += 1;
        return null;
      }
      return Math.max(1, Math.ceil((current.start + windowMs - time) / 1000));
    },
  };
}
