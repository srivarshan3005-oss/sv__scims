package com.scims.util;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongSupplier;

/** Thread-safe fixed-window counter. Pure Java so it is trivially unit-testable. */
public class FixedWindowLimiter {
    private static final class Window { long start; int count; }

    private final Map<String, Window> windows = new ConcurrentHashMap<>();
    private final long windowMillis;
    private final LongSupplier clock;

    public FixedWindowLimiter(long windowMillis) { this(windowMillis, System::currentTimeMillis); }
    public FixedWindowLimiter(long windowMillis, LongSupplier clock) { this.windowMillis = windowMillis; this.clock = clock; }

    /** @return true if the request is allowed, false if the limit for this key is exhausted. */
    public boolean tryAcquire(String key, int limit) {
        long now = clock.getAsLong();
        Window w = windows.computeIfAbsent(key, k -> { Window n = new Window(); n.start = now; return n; });
        synchronized (w) {
            if (now - w.start >= windowMillis) { w.start = now; w.count = 0; }
            if (w.count >= limit) return false;
            w.count++;
            return true;
        }
    }

    /** @return true if the limit for this key is already used up (does not count as an attempt). */
    public boolean isBlocked(String key, int limit) {
        Window w = windows.get(key);
        if (w == null) return false;
        synchronized (w) {
            if (clock.getAsLong() - w.start >= windowMillis) return false;
            return w.count >= limit;
        }
    }

    public void reset(String key) { windows.remove(key); }

    public long retryAfterSeconds(String key) {
        Window w = windows.get(key);
        if (w == null) return 0;
        long left = windowMillis - (clock.getAsLong() - w.start);
        return Math.max(1, (left + 999) / 1000);
    }

    /** Drop expired windows; call occasionally to bound memory. */
    public void evictExpired() {
        long now = clock.getAsLong();
        windows.entrySet().removeIf(e -> now - e.getValue().start >= windowMillis * 2);
    }
}
