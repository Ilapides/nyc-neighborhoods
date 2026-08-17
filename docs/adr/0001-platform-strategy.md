# ADR 0001: Platform strategy — responsive PWA first, native later

Status: Accepted
Date: 2026-08-17

## Context

The product must eventually run on desktop web, mobile web, iOS, and Android,
maintained by a single developer (with AI assistance). We need one codebase
that covers as many targets as possible without the overhead of maintaining
parallel native and web UI layers.

Options considered:

- **Responsive Web / PWA** (Next.js/React) — one codebase, installable,
  works everywhere with a browser, no app-store review cycle for iteration.
- **React Native / Expo** — good native feel, but a *second* UI/map stack to
  build and keep in sync with web; map libraries (MapLibre RN, react-native-maps)
  have different capabilities than MapLibre GL JS; slower to ship v1.
- **Capacitor** (wraps a web build in a native shell) — reuses the web
  codebase almost entirely, gives native APIs (haptics, storage, app icon,
  store distribution) later without a rewrite.
- **Four separate native/web apps** — rejected outright; not viable for one
  developer.

## Decision

Build a **responsive Next.js web app designed as an installable PWA** as the
single source of truth for UI, map rendering, and game logic. When native
app-store distribution becomes a real goal, wrap the same web build with
**Capacitor** to produce iOS/Android binaries rather than rewriting in React
Native. Domain logic (question generation, scoring, learning/progression) is
framework-agnostic TypeScript in its own package so it is reusable regardless
of shell.

## Consequences

- One UI codebase, one map integration, one test suite to maintain.
- Mobile-web performance and touch ergonomics must be first-class from day
  one (not an afterthought), since Capacitor later inherits whatever we
  build now.
- Offline behavior (service worker + cached geo data) is designed in from
  the start, which also benefits the future Capacitor wrapper.
- We give up some native polish (deep OS integration, best-in-class native
  map gesture feel) in exchange for shipping speed and a single maintenance
  surface. This is an acceptable tradeoff for an MVP and matches "one
  developer operates this."
- Revisit if MapLibre GL JS performance in mobile Safari/Chrome proves
  inadequate for target devices — no evidence of that yet, to be validated
  during the vertical slice.
