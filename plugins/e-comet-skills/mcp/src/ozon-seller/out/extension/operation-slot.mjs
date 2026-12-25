/**
 * Coordinates exclusive Ozon operation ownership synchronously across authorization and dispatch.
 * Stale `release()` calls from an earlier attempt cannot clear a newer owner.
 */
export const createOzonSlot = (reservation) => ({
    tryAcquire() {
        if (reservation.current !== null)
            return null;
        const attempt = {};
        reservation.current = { kind: 'authorizing', pending: attempt };
        return {
            bind(scopeId) {
                if (reservation.current?.pending !== attempt || attempt.scopeId !== undefined || !scopeId) {
                    throw new Error('Invalid Ozon slot owner');
                }
                attempt.scopeId = scopeId;
            },
            release() {
                if (reservation.current?.pending === attempt) {
                    reservation.current = null;
                }
            },
        };
    },
    owns(scopeId) {
        const current = reservation.current;
        if (!current || current.kind !== 'authorizing')
            return false;
        return current.pending.scopeId === scopeId;
    },
    adopt(scopeId, kind, pending) {
        const current = reservation.current;
        if (!current || current.kind !== 'authorizing')
            return false;
        if (current.pending.scopeId !== scopeId)
            return false;
        reservation.current = { kind, pending };
        return true;
    },
});
