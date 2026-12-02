# StudyNest - BSCSIT personal notes

A responsive revision library built with **Next.js, React, TypeScript, Prisma and SQLite**.

## What is included

- Separate notebooks for Mathematics, IIT, C Programming, Digital Logic and Physics.
- Questions and answers organised by subject, topic and category.
- An Important Questions section with subject filters.
- Pasted LaTeX formulas rendered in the answer reader.
- Private email/password accounts and notes saved in a local SQLite database.
- A custom StudyNest browser-tab icon.
- Notes saved in the browser by earlier versions can be imported when you sign in.

## Run locally

The app owns its SQLite database file at `prisma/studynest.db`. It does not need a database server, provider, or `DATABASE_URL`.

1. Copy `.env.example` to `.env`.
2. Set `AUTH_SECRET` to a random secret. In PowerShell, generate one with:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

3. Install dependencies and start the app:

   ```bash
   npm install
   npm run dev
   ```

The development command creates/updates the local database automatically. Open http://localhost:3000 and choose **Sign in -> Create account**. Passwords are hashed before storage; session cookies are HTTP-only.

Keep a backup of `prisma/studynest.db` to preserve your accounts and notes. Notes stored only in an older hosted database are not transferred automatically.

## Hosting

The SQLite file is stored on the machine running the app. If you host StudyNest, use a server with persistent local disk storage and back up the database file; ephemeral/serverless filesystems can lose data. No external database service is used.

## Customising subjects and categories

Update the subject and category lists in `lib/note-validation.ts` and `app/page.tsx`.
