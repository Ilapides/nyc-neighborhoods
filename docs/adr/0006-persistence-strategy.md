# ADR 0006: Persistence — local-first behind a storage interface

Status: Accepted
Date: 2026-08-17

## Context

The product brief requires zero-friction play (no account required) with
progress stored locally, but architected so cloud sync/accounts can be
added later without a rewrite.

## Decision

Define a small `ProgressStore` interface in `packages/domain`
(`get()/save(state)/subscribe()`-shaped) and ship one implementation for
MVP: a `localStorage`-backed store in `apps/web`, namespaced and versioned
(`nycng:progress:v1`) so future schema migrations are possible. All game
code depends on the interface, never on `localStorage` directly. No
authentication, accounts, or backend persistence are built in the MVP.

## Consequences

- Playable instantly, no sign-up, no server dependency for progress.
- A future `RemoteProgressStore` (e.g. syncing to a small backend) is a new
  implementation of the same interface, not a refactor of game code.
- Progress is device-local only for now; users switching devices lose
  history until sync exists. Acceptable MVP tradeoff, called out in the
  roadmap.
