---
name: Replit Analytics and the CSP
description: Where the platform-injected Umami tracker loads from and how this site's click events are wired.
---
Replit Analytics is Umami, injected into published HTML by the hosting platform. The script and its beacon both use `https://i.replit.com` (script.js posts to `/api/send` on its own origin). That origin must be in both script-src and connect-src or a strict CSP silently blocks all Replit analytics.

**Why:** the docs do not name the origin; it was confirmed by fetching the tracker script. The tracker only exists on the published site, so dev never shows a CSP error.

**How to apply:** new click events use `data-track` / `data-track-*` attributes picked up by one document-level listener, not onClick handlers, so SSR markup and hydration stay identical. Lifecycle events (form result, 404, theme) call `trackEvent` directly.
