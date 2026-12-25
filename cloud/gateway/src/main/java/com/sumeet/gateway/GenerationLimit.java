package com.sumeet.gateway;

import java.util.HashMap;
import java.util.Map;

/** Per authenticated account, per gateway instance. Redis enforces the shared provider budget. */
final class GenerationLimit {
    private static final int MAX_ACCOUNTS = 10000;
    private final Map<Long,Integer> counts = new HashMap<>();
    private long minute = -1;

    static boolean applies(String method,String path) {
        if (!"POST".equals(method) || !path.startsWith("/ai/")) return false;
        // The coach can answer locally. Its provider requests still pass through Budget.reserve.
        return !path.equals("/ai/retrieve") && !path.startsWith("/ai/index/")
            && !path.equals("/ai/stream/coach");
    }

    synchronized int retryAfter(long userId,long seconds) {
        if (minute != seconds / 60) {
            counts.clear();
            minute = seconds / 60;
        }
        int count = counts.getOrDefault(userId,0);
        if (count >= 12 || (count == 0 && counts.size() >= MAX_ACCOUNTS))
            return (int)(60 - seconds % 60);
        counts.put(userId,count+1);
        return 0;
    }
}
