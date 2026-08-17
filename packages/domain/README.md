# @nycng/domain

Framework-agnostic game engine: geo types, geometry utilities, seeded RNG,
question generation, distractor selection, scoring, and the
learning/progression model. No DOM/React dependency — runs and tests under
plain Node + vitest. See [docs/architecture.md](../../docs/architecture.md)
and [docs/question-generation.md](../../docs/question-generation.md).

```
npm run test -w packages/domain
npm run typecheck -w packages/domain
```

`src/fixtures/testDataset.ts` is a small synthetic dataset (not real NYC
geometry) used by this package's own tests, decoupled from
`packages/geo-data`'s output.
