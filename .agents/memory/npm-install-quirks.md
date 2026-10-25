---
name: npm install quirks (peer deps, package firewall)
description: Why .npmrc sets legacy-peer-deps, why peers are declared by hand, and how the package firewall interacts with audit fixes
---
The project `.npmrc` sets `legacy-peer-deps=true`. Without it npm 10.8.2 crashes (`Cannot read properties of null (reading 'edgesOut')` in `#loadPeerSet`) on `npm install`, `npm ci` and `npm audit fix`, because of the optional-peer graph around vitest/drizzle.

**Why:** the crash reproduced from a fully fresh resolve, so it is the graph and not a stale lockfile. The flag is required for CI (`npm ci`) too.

**How to apply:**
- With legacy peers, required peers are NOT auto-installed. Declare them explicitly (e.g. `@testing-library/dom` is a devDependency for that reason).
- The Replit package firewall (403 "Blocked by Security Policy") blocks known-vulnerable versions. A lockfile that pins a blocked version cannot install; regenerate it instead of bypassing the firewall.
- Transitive findings with no upstream fix are handled via `overrides` in package.json (`postcss-selector-parser` ^7, `@esbuild-kit/core-utils` esbuild ^0.25). After changing overrides, delete `node_modules` and `package-lock.json` and reinstall, or npm keeps the old nested copy. Verify built CSS hash is unchanged when touching Tailwind's parser.
- `openai` was removed (unused); v7 needs Node 22 and the project runs Node 20.
- Playwright browsers live in the git-ignored `.cache`; if smoke tests say "Executable doesn't exist", run `npx playwright install chromium`.
