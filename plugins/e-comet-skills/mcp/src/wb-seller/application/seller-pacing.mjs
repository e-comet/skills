export const delay = (milliseconds) => milliseconds > 0 ? new Promise((resolve) => setTimeout(resolve, milliseconds)) : Promise.resolve();
/**
 * Send-to-send pacing of one seller job: each request waits until `minIntervalMs` has passed since the previous one was
 * sent, whatever stage either was, so a job never bursts at the cabinet between stages or items.
 */
export const createPacedSellerRequest = (request, minIntervalMs, now, delayFn) => {
    let lastSentAt;
    return async (...args) => {
        if (lastSentAt !== undefined) {
            // Date.now is not monotonic: an NTP correction or a VM resume can step it backwards, and an
            // unclamped remainder would then sleep past the signed token instead of pacing by it.
            const elapsedMs = Math.max(0, now() - lastSentAt);
            const waitMs = minIntervalMs - elapsedMs;
            if (waitMs > 0)
                await delayFn(waitMs);
        }
        lastSentAt = now();
        return request(...args);
    };
};
