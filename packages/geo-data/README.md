# @nycng/geo-data

Reproducible ETL pipeline: NYC Open Data → versioned, quiz-ready JSON. See
[docs/geographic-data-strategy.md](../../docs/geographic-data-strategy.md)
for the full methodology (source, boundary-fairness approach, pipeline
stages) and [ADR 0003](../../docs/adr/0003-geographic-data-source.md) /
[ADR 0004](../../docs/adr/0004-boundary-methodology.md) for the reasoning.

```
npm run fetch -w packages/geo-data      # network: re-download raw/nta-2020.geojson + provenance.json
npm run build -w packages/geo-data      # no network: raw/ -> dist/quiz-data.json (+ copies into apps/web/public/data)
npm run validate -w packages/geo-data   # checks dist/quiz-data.json against docs/geographic-data-strategy.md's invariants
npm run test -w packages/geo-data       # unit tests for pipeline stage functions (synthetic fixtures, not full real data)
```

`src/curatedList.ts` is the MVP's curated neighborhood set — expand
coverage by adding more exact `ntaname` values there and re-running
`build`, not by editing generated output.

`raw/nta-2020.geojson` and `raw/provenance.json` are committed so the
pipeline is reproducible without network access; only `fetch` touches the
network.
