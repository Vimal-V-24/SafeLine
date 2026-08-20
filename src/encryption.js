/**
 * Encryption at rest — AES-256-GCM
 * -------------------------------------------------
 * Every student check-in contains free-text about a person's mental state.
 * If the storage layer (a DB, a backup, a leaked file) is ever exposed,
 * plaintext crisis messages would be one of the worst possible things to
 * lose. So nothing is ever written to disk unencrypted.
 *
 * AES-256-GCM is used because it is authenticated encryption: it gives us
 * confidentiality (the data is unreadable without the key) AND integrity
 * (any tampering with the ciphertext is detected on decrypt, via the auth
 * tag). A fresh random IV is generated per record so identical messages
 * never produce identical ciphertext.
 *
 * The key itself lives only in an environment variable (never in source
 * control, never in the database next to the data it protects).
 */

const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // recommended IV length for GCM

function getKey() {
  const keyB64 = process.env.ENCRYPTION_KEY;
  if (!keyB64) {
    throw new Error(
      'ENCRYPTION_KEY is not set. Generate one and add it to your .env file (see .env.example).'
    );
  }
  const key = Buffer.from(keyB64, 'base64');
  if (key.length !== 32) {
    throw new Error('ENCRYPTION_KEY must decode to exactly 32 bytes (AES-256).');
  }
  return key;
}

/**
 * Encrypts a plaintext string.
 * Returns a single string combining iv, authTag, and ciphertext so it can
 * be stored as one field: base64(iv):base64(authTag):base64(ciphertext)
 */
function encrypt(plaintext) {
  const key = getKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const ciphertext = Buffer.concat([
    cipher.update(String(plaintext), 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    iv.toString('base64'),
    authTag.toString('base64'),
    ciphertext.toString('base64'),
  ].join(':');
}

/**
 * Decrypts a string produced by encrypt(). Throws if the auth tag doesn't
 * match, which means the ciphertext was tampered with or the key is wrong.
 */
function decrypt(payload) {
  const key = getKey();
  const [ivB64, authTagB64, ciphertextB64] = String(payload).split(':');
  if (!ivB64 || !authTagB64 || !ciphertextB64) {
    throw new Error('Malformed encrypted payload.');
  }

  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(authTagB64, 'base64');
  const ciphertext = Buffer.from(ciphertextB64, 'base64');

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return plaintext.toString('utf8');
}

module.exports = { encrypt, decrypt };
