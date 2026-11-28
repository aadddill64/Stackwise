# Stackwise

A four-page, responsive, interactive and accessible learning website (Home, Courses, Roadmap, About).
Built with plain HTML, CSS and JavaScript. No frameworks, no images, no third-party requests.

## Open it
Open `index.html` in a browser. Nothing else is needed.

## Files
| Path | Purpose |
| --- | --- |
| `index.html`, `courses.html`, `roadmap.html`, `about.html` | The four pages (readable source) |
| `critical.css` | Fonts, design tokens, base, header, hero, buttons |
| `site.css` | Components: cards, forms, tabs, dialog, FAQ, footer |
| `script.js` | All behaviour; each feature checks that its elements exist |
| `fonts/` | Self-hosted WOFF2 fonts (open licences included) |
| `build.js`, `package.json` | Build script for the production version |
| `dist/` | Production build: minified, CSS inlined. **Deploy this folder.** |

## Features
- Responsive layout (mobile-first, fluid type, auto-fit grids)
- Course search, track chips, level filter, sorting, empty state
- Enroll dialog (native modal) with validation, saved "My courses"
- Roadmap tabs (arrow-key navigation) with saved progress
- FAQ expand all, contact form with live character counter, newsletter form
- Light and dark theme (remembered), mobile menu, back-to-top, animated counters

## Build
```
npm install
npm run build
```

## Performance and accessibility
- Self-hosted subset fonts with matched fallback metrics (no layout shift)
- Minified and inlined CSS, deferred minified JavaScript, 7 requests per page
- WCAG 2.2 AA target: landmarks, headings, skip link, visible focus, keyboard patterns,
  live announcements, contrast checked, reduced-motion and forced-colours support
- Works without JavaScript (JavaScript-only controls are hidden)
