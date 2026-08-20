live url" https://safeline.onrender.com"

#SafeLine — Campus Crisis Check-In

A check-in web app for first-year students. It reads a free-text daily
check-in, screens it for crisis-risk language, and — instead of handing a
distressed student a chatbot script or a breathing exercise — routes
high-risk check-ins straight to a real human: a counselor contact, a
crisis line, a same-day booking link.

## The idea

- **Student flow** (`index.html`): type how you're doing. The server scores
  the message for risk (`src/crisisDetection.js`) and responds with either
  normal wellness resources, a "let's get you booked in today" nudge, or —
  for high-risk language — an immediate escalation screen with a crisis
  line and an on-call counselor contact, no dead ends.
- **Counselor dashboard** (`dashboard.html`): authenticated view where
  staff can see the check-in queue, sorted newest-first, tagged by risk
  level.

## The security technique: encryption at rest (AES-256-GCM)

The one thing worth being paranoid about here is the data itself — this
app stores raw statements from students in crisis. So the check-in text is
never written to disk in plaintext.

`src/encryption.js` encrypts every message with **AES-256-GCM** before
`src/storage.js` saves it:

- A random key (256-bit, kept only in an environment variable —
  `ENCRYPTION_KEY`, never in source control) encrypts the message.
- A **fresh random IV per record** means two identical messages produce
  different ciphertext, so patterns can't be inferred from stored data.
- GCM is *authenticated* encryption — it also produces an auth tag, so if
  anyone tampers with the stored ciphertext, decryption fails loudly
  instead of silently returning corrupted data.
- Decryption only ever happens inside the authenticated
  `GET /api/counselor/checkins` route — plaintext messages never touch
  disk and are only reconstructed in memory, on demand, for a signed-in
  counselor.

Supporting measures in the same codebase (not the main focus, but part of
doing this responsibly): bcrypt-hashed counselor password, short-lived
in-memory session tokens instead of persistent cookies, rate limiting on
both the check-in and login endpoints, and input validation/length limits
on every request body.

## Running it

```bash
npm install
cp .env.example .env
```

Fill in `.env`:

```bash
# 256-bit key, base64
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"

# bcrypt hash of whatever counselor password you want to use
node -e "console.log(require('bcryptjs').hashSync('your-password', 12))"

# any random string
node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"
```

Then:

```bash
npm start
```

Visit `http://localhost:3000` for the student check-in, and
`http://localhost:3000/dashboard.html` for the counselor view (sign in
with the plaintext password you hashed above).

## Project layout

```
safeline/
├── server.js                 Express app, routes, auth, rate limiting
├── src/
│   ├── encryption.js         AES-256-GCM encrypt/decrypt
│   ├── crisisDetection.js    Risk scoring (high / moderate / low)
│   └── storage.js            Encrypted JSON-file storage
├── public/
│   ├── index.html / app.js   Student check-in
│   └── dashboard.html/.js    Counselor login + decrypted list
├── data/checkins.json        Encrypted records live here
└── .env.example
```

## Extending this for a real deployment

- Swap `data/checkins.json` for a real database (still storing only
  `encrypt()` output in the message column).
- Put `ENCRYPTION_KEY` in a secrets manager (AWS Secrets Manager, GCP
  Secret Manager, Vault) instead of a `.env` file, and rotate it
  periodically with re-encryption.
- Serve everything over HTTPS/TLS — encryption at rest protects stored
  data, but the connection itself also needs TLS to protect data in
  transit.
- Replace the keyword-based triage with a properly validated clinical
  screening tool if this were ever used for real students.
