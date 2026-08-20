/**
 * Minimal file-backed "database" for the demo. Swap this module out for a
 * real database (Postgres, Mongo, etc.) in production — the important part
 * is that whatever storage you use, only encrypt() output ever touches it.
 */

const fs = require('fs');
const path = require('path');
const { encrypt, decrypt } = require('./encryption');

const DATA_FILE = path.join(__dirname, '..', 'data', 'checkins.json');

function readAll() {
  if (!fs.existsSync(DATA_FILE)) return [];
  const raw = fs.readFileSync(DATA_FILE, 'utf8').trim();
  if (!raw) return [];
  return JSON.parse(raw);
}

function writeAll(records) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(records, null, 2), 'utf8');
}

/**
 * Saves a check-in. The free-text message is encrypted before it ever
 * reaches disk. Metadata needed for triage (risk level, timestamp) is kept
 * in plaintext since it's not sensitive on its own and counselors need to
 * sort/filter by it without decrypting everything.
 */
function saveCheckin({ studentAlias, message, riskLevel }) {
  const records = readAll();
  const record = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    studentAlias: studentAlias || 'anonymous',
    encryptedMessage: encrypt(message),
    riskLevel,
    createdAt: new Date().toISOString(),
  };
  records.push(record);
  writeAll(records);
  return record;
}

/**
 * Returns check-ins with the message decrypted — only ever called from the
 * authenticated counselor dashboard route, never exposed to students.
 */
function getAllDecrypted() {
  return readAll().map((r) => ({
    id: r.id,
    studentAlias: r.studentAlias,
    message: decrypt(r.encryptedMessage),
    riskLevel: r.riskLevel,
    createdAt: r.createdAt,
  }));
}

module.exports = { saveCheckin, getAllDecrypted };
