import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';

// Google Authenticator ignores any other algorithm, length or period.
const STEP_SECONDS = 30;
const DIGITS = 6;
const ISSUER = 'ZR Bus';

const RECOVERY_CODES = 8;
const RECOVERY_BYTES = 10;

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export const toBase32 = (bytes: Buffer) => {
    let bits = '';
    for (const byte of bytes) bits += byte.toString(2).padStart(8, '0');
    const groups = bits.match(/.{1,5}/g) ?? [];
    return groups
        .map((group) => BASE32[parseInt(group.padEnd(5, '0'), 2)])
        .join('');
};

export const createSecret = () => randomBytes(20);

export const stepAt = (now = Date.now()) =>
    Math.floor(now / 1000 / STEP_SECONDS);

/** RFC 6238 with SHA-1. */
export const codeAt = (secret: Buffer, step: number) => {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(step));
    const hash = createHmac('sha1', secret).update(counter).digest();
    const offset = hash[hash.length - 1] & 0x0f;
    const number = hash.readUInt32BE(offset) & 0x7fffffff;
    return String(number % 10 ** DIGITS).padStart(DIGITS, '0');
};

/** The step whose code this is, or null. One step either way, for phones with a slightly wrong clock. */
export const matchStep = (secret: Buffer, code: string, now = Date.now()) => {
    if (!/^\d{6}$/.test(code)) return null;
    const current = stepAt(now);
    const match = [current, current - 1, current + 1].find((step) =>
        timingSafeEqual(Buffer.from(codeAt(secret, step)), Buffer.from(code)),
    );
    return match ?? null;
};

export const otpauthUri = (username: string, secret: Buffer) => {
    const label = `${encodeURIComponent(ISSUER)}:${encodeURIComponent(username)}`;
    return `otpauth://totp/${label}?secret=${toBase32(secret)}&issuer=${encodeURIComponent(ISSUER)}`;
};

/** People type codes with spaces, dashes and small letters. */
export const cleanCode = (code: string) =>
    code.replace(/[\s-]/g, '').toUpperCase();

export const createRecoveryCodes = () =>
    Array.from({ length: RECOVERY_CODES }, () =>
        toBase32(randomBytes(RECOVERY_BYTES)).match(/.{4}/g).join('-'),
    );

// 80 random bits cannot be guessed from the hash, so a fast hash is enough.
export const hashRecoveryCode = (code: string) =>
    createHash('sha256').update(cleanCode(code)).digest('hex');
