# Niner Path - API Key Rule

Niner Path uses API keys for Adzuna (Find Jobs) and O*NET (Explore Careers). Anyone who has one of our keys can use up our free limits or get the key banned, so everyone on the team follows these rules.

## The rule

1. **Keys live only in `.env`.** `.env` is in `.gitignore`, so git never picks it up. Each teammate has their own `.env` on their own computer.
2. **Never put a key anywhere else.** That means not in:
   - code (not even "just for a quick test")
   - commits, branches, pull requests, or issues
   - screenshots or screen recordings (close `.env` before you share your screen)
   - chat (Discord, Slack, text, email) or AI tools
3. **Never start a server key's name with `VITE_`.** Vite copies every `VITE_` value into the JavaScript it sends to the browser, where anyone can read it. Our server reads the keys (`ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, `ONET_API_KEY`) and the browser never sees them. Only harmless switches like `VITE_ENABLE_AI_ASSISTANT` may use `VITE_`.
4. **`.env.example` has placeholders only.** It shows which settings exist (for example `ADZUNA_APP_KEY=your-adzuna-app-key`) but never a real value. When you add a new setting, add a placeholder there too.
5. **If a key ever leaks, act right away:**
   1. Reset (regenerate) the key on the provider's website:
      - Adzuna: https://developer.adzuna.com (your account's API keys page)
      - O*NET: https://services.onetcenter.org/developer (your account page)
   2. Put the new key in your `.env`.
   3. Tell the team in our group chat that the old key was reset. Don't post the new key.
   4. Deleting the commit or message is **not** enough. Copies stay in git history, forks, and notifications, so the old key must be treated as public.

## How to get keys

Each teammate signs up for their own free keys. See "Set up `.env`, the database, and API keys" in the [README](../README.md).

## How we check

- GitHub **secret scanning** and **push protection** are turned on for the repository, so GitHub blocks a push that contains a known key format.
- Before committing, run `git status` and make sure `.env` is not listed.
- The server tests in `server/app.test.ts` check that error replies and `/api/health` never include a key.
