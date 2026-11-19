---
name: add-env-var
description: Add a new environment variable (API key, URL, secret) to this project safely. Use when a new service, key or setting needs to go in .env.local, or the user says "add an env var", "add a key", or "configure <service>".
---

# Add an environment variable

1. **Decide if it is public or server-only.**
   - Server-only (the default): API keys, secret keys, tokens. No prefix.
   - Public: only values that are safe for anyone to see (a project URL, a publishable key). Prefix with `NEXT_PUBLIC_`. Next.js copies these into browser code.
   - If unsure, keep it server-only.

2. **Add it to `.env.example`** with an empty value and a one-line comment saying where to get it and whether it is server-only. Never put a real value in this file.

3. **Ask the user to add the real value to `.env.local`.** Do not ask them to paste secrets into the chat. Check it is set without printing it:
   `grep -c "^NAME=." .env.local` (prints 1 if set).

4. **Check git ignores the real file:** `git check-ignore -v .env.local .env.example`. `.env.local` must be ignored and `.env.example` must not be.

5. **Read server-only values only in files that start with `import "server-only";`.** The build then fails if that file ever ends up in browser code.

6. If the hosting platform needs it too (Vercel), remind the user to add it there.
