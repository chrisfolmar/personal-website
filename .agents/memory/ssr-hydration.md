---
name: SSR hydration constraints
description: Non-obvious development-tool and accessibility pitfalls when hydrating public content.
---

Keep source-location instrumentation ahead of React's client-only refresh transform.

**Why:** the development editor derives attributes from source line numbers. React's refresh preamble shifts client line numbers but not server line numbers, causing hydration warnings even when the actual page content agrees.

**How to apply:** preserve transform order when changing Vite plugins; do not hide these warnings with hydration suppression.

Reduced-motion preferences must not change initial markup or initial inline styles.

**Why:** the server cannot know the visitor's motion preference. Omitting animation props only in reduced-motion browsers creates mismatched styles during hydration.

**How to apply:** keep visible initial animation targets identical and vary transition duration instead. Verify both reduced-motion and normal-motion browsers, plus JavaScript-disabled visibility.
