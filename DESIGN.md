---
name: Woven threads
colors:
  ground: "#e6ebee"
  ink: "#1f2c4d"
  ink-soft: "#46506b"
  rule: "#c3ccd4"
  code-ground: "#dbe2e8"
  thread-1: "#46688c"
  thread-2: "#5d7a68"
  thread-3: "#8c4a5a"
  thread-4: "#8a6420"
  thread-5: "#6b5b8a"
  thread-more: "#636b7c"
typography:
  display: { fontFamily: "Alegreya, serif", fontWeight: 700 }
  body: { fontFamily: "Alegreya, serif", fontSize: "19px", lineHeight: 1.65 }
  ui: { fontFamily: "Alegreya Sans, system-ui, sans-serif", fontSize: "18px", lineHeight: 1.45 }
rounded: { sm: "4px", md: "6px" }
---

# Design System: aravindkunnath.com

Locked by the owner on 2026-12-29. Source of truth for values: `src/site.css`.

## Overview
A weaving draft: tags are vertical warp threads, entries are horizontal weft rows, and a coloured knot marks where an entry belongs to a tag. Calm, soothing, inviting to read.

## Colors
Pale blue-grey ground with indigo ink. Dark mode is a deep indigo ground with pale ink and lighter thread colours; it follows the system until the reader picks one. Dyed thread colours are used for tags only. A tag's colour follows its rank by use, so it is the same on every view.

## Typography
Alegreya for titles and reading; Alegreya Sans for navigation, tags and dates. Reading column 68ch.

## Components
- **Loom** (1024px and wider only): five threads plus a grey "more" thread. Unfiltered, the five most used tags; filtered, the chosen tag then those most often beside it. Short notes get a thin weft, longer posts a thick one.
- **Tag list, entry row, pager:** plain links, enhanced by `src/components.js`.
- **Reading column:** no threads or decoration behind text.
- **Theme and focus buttons:** outlined, text only. Focus (entries only) leaves the title, date and body, centred; Escape or the fixed button exits.

## Do's and Don'ts
- Do keep tags available as text; threads are a second way in, never the only one.
- Don't show the loom below 1024px.
- Don't add decoration to the reading column.
