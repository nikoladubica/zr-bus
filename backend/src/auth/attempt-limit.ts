const WINDOW_MS = 15 * 60 * 1000;

/**
 * Failed attempts per account. Not per IP address: nginx does not pass it on, and a header the
 * visitor sends could be used to get around the limit.
 */
export class AttemptLimit {
    private readonly attempts = new Map<
        number,
        { since: number; count: number }
    >();

    /** `onPause` runs once per pause, so a flood of attempts does not flood the log. */
    constructor(
        private readonly max: number,
        private readonly onPause: () => void = () => {},
    ) {}

    /** Counts the attempt before it is checked, so parallel requests cannot slip through. */
    allow(accountId: number, now = Date.now()) {
        const entry = this.attempts.get(accountId);
        if (!entry || now - entry.since >= WINDOW_MS) {
            this.attempts.set(accountId, { since: now, count: 1 });
            return true;
        }
        entry.count += 1;
        if (entry.count === this.max + 1) this.onPause();
        return entry.count <= this.max;
    }

    /** After a success. */
    reset(accountId: number) {
        this.attempts.delete(accountId);
    }
}
