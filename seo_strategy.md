# SEO Strategy

## In scope
- All public pages on Chris Folmar's portfolio: home, about, contact, resume, now, writing/blog, beliefs, case studies, services, legacy projects, and sitemap.
- Search discoverability, social sharing, AI citation visibility, and source-detectable WCAG 2.2 A/AA accessibility.

## Target audience and topics
- Engineering leaders, potential employers/collaborators: engineering management, AI transformation, business systems, Team GSD, operating-model design.
- Local small businesses seeking freelance web design: restaurants and therapists in Seacoast NH, Southern Maine, North Shore MA; based in Durham NH.

## Rendering and crawler assumptions
- Express + Vite React/Wouter app; server injects route-specific head metadata/JSON-LD and renders the shared public route tree with React renderToString via client/src/entry-server.tsx. Browser hydrates that HTML.
- Canonical domain emitted by source is https://chrisfolmar.com. External writing belongs to its original publication and direct article requests permanently redirect there.
- Assume public content should be indexable and available to social and AI retrieval crawlers. No intentional AI blocking identified.
- Placeholder personal content should remain hidden in production until completed.

## Out of scope
- API operations, unmounted legacy UI, internal tools, live audits and authenticated content.

## Dismissed categories
- None recorded.
