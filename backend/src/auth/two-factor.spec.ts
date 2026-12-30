import { AttemptLimit } from './attempt-limit';
import { SecretBox } from './secret-box';
import {
    codeAt,
    createRecoveryCodes,
    hashRecoveryCode,
    matchStep,
    otpauthUri,
    stepAt,
    toBase32,
} from './totp';

const RFC_SECRET = Buffer.from('12345678901234567890');

describe('two-factor codes', () => {
    // RFC 6238, appendix B, last 6 digits.
    it.each([
        [59, '287082'],
        [1111111109, '081804'],
        [1111111111, '050471'],
        [1234567890, '005924'],
        [2000000000, '279037'],
        [20000000000, '353130'],
    ])('matches the standard at %i seconds', (seconds, code) => {
        expect(codeAt(RFC_SECRET, stepAt(seconds * 1000))).toBe(code);
    });

    it('encodes the secret the way authenticator apps read it', () => {
        expect(toBase32(RFC_SECRET)).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
        expect(otpauthUri('admin', RFC_SECRET)).toBe(
            'otpauth://totp/ZR%20Bus:admin?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=ZR%20Bus',
        );
    });

    it('accepts one step either way and nothing else', () => {
        const now = 1_800_000_000_000;
        const step = stepAt(now);
        const at = (offset: number) =>
            matchStep(RFC_SECRET, codeAt(RFC_SECRET, step + offset), now);
        expect(at(0)).toBe(step);
        expect(at(-1)).toBe(step - 1);
        expect(at(1)).toBe(step + 1);
        expect(at(2)).toBeNull();
        expect(matchStep(RFC_SECRET, '12345', now)).toBeNull();
    });

    it('reads a recovery code however it is typed', () => {
        const codes = createRecoveryCodes();
        expect(new Set(codes).size).toBe(8);
        expect(codes[0]).toMatch(/^[A-Z2-7]{4}(-[A-Z2-7]{4}){3}$/);
        const typed = ` ${codes[0].toLowerCase().replace(/-/g, ' ')}`;
        expect(hashRecoveryCode(typed)).toBe(hashRecoveryCode(codes[0]));
    });
});

describe('SecretBox', () => {
    const box = new SecretBox('k'.repeat(32));

    it('opens only for the same user and key', () => {
        const sealed = box.seal(RFC_SECRET, 1);
        expect(box.open(sealed, 1).equals(RFC_SECRET)).toBe(true);
        expect(() => box.open(sealed, 2)).toThrow();
        expect(() => new SecretBox('x'.repeat(32)).open(sealed, 1)).toThrow();
    });

    it('refuses short keys', () => {
        expect(SecretBox.isValidKey('short')).toBe(false);
        expect(SecretBox.isValidKey(undefined)).toBe(false);
    });
});

describe('AttemptLimit', () => {
    it('pauses one account and lets it try again later', () => {
        const onPause = jest.fn();
        const limit = new AttemptLimit(2, onPause);
        expect([1, 2, 3, 4].map(() => limit.allow(1, 1000))).toEqual([
            true,
            true,
            false,
            false,
        ]);
        expect(onPause).toHaveBeenCalledTimes(1);
        expect(limit.allow(2, 1000)).toBe(true);
        expect(limit.allow(1, 1000 + 15 * 60 * 1000)).toBe(true);
    });
});
