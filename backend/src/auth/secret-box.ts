import {
    createCipheriv,
    createDecipheriv,
    createHash,
    randomBytes,
} from 'crypto';

const MIN_KEY_LENGTH = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

/** AES-256-GCM. A copy of the database alone does not reveal the authenticator secrets. */
export class SecretBox {
    private readonly key: Buffer;

    constructor(key: string) {
        this.key = createHash('sha256').update(key).digest();
    }

    static isValidKey(key: unknown): key is string {
        return typeof key === 'string' && key.length >= MIN_KEY_LENGTH;
    }

    // The user id is authenticated too, so a secret copied to another user's row does not open.
    seal(secret: Buffer, userId: number) {
        const iv = randomBytes(IV_BYTES);
        const cipher = createCipheriv('aes-256-gcm', this.key, iv);
        cipher.setAAD(Buffer.from(String(userId)));
        const data = Buffer.concat([cipher.update(secret), cipher.final()]);
        return Buffer.concat([iv, cipher.getAuthTag(), data]).toString(
            'base64',
        );
    }

    open(sealed: string, userId: number) {
        const bytes = Buffer.from(sealed, 'base64');
        const decipher = createDecipheriv(
            'aes-256-gcm',
            this.key,
            bytes.subarray(0, IV_BYTES),
            { authTagLength: TAG_BYTES },
        );
        decipher.setAAD(Buffer.from(String(userId)));
        decipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
        return Buffer.concat([
            decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)),
            decipher.final(),
        ]);
    }
}
