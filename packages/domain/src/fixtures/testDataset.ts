import type { Borough, Neighborhood, QuizDataset } from "../geo/types";
import { bboxCenter, bboxOf } from "../geo/geometry";

/**
 * A small synthetic dataset (simple square polygons, not real NYC geometry)
 * used across domain unit tests so question-generation / scoring / learning
 * logic can be tested without depending on the real geo-data pipeline
 * output.
 */

function square(cx: number, cy: number, half: number) {
  return {
    type: "Polygon" as const,
    coordinates: [
      [
        [cx - half, cy - half],
        [cx + half, cy - half],
        [cx + half, cy + half],
        [cx - half, cy + half],
        [cx - half, cy - half],
      ] satisfies [number, number][],
    ],
  };
}

function neighborhood(
  id: string,
  name: string,
  boroughId: Neighborhood["boroughId"],
  cx: number,
  cy: number,
  neighborIds: string[],
  opts: { lowConfidenceArea?: boolean; category?: Neighborhood["category"]; quizzable?: boolean } = {},
): Neighborhood {
  const polygon = square(cx, cy, 0.01);
  const bbox = bboxOf(polygon);
  return {
    id,
    name,
    boroughId,
    category: opts.category ?? "residential",
    quizzable: opts.quizzable ?? true,
    polygon,
    safeInteriorPolygon: opts.lowConfidenceArea ? null : square(cx, cy, 0.006),
    centroid: bboxCenter(bbox),
    representativePoint: bboxCenter(bbox),
    bbox,
    neighborIds,
    lowConfidenceArea: Boolean(opts.lowConfidenceArea),
    sourceCode: id,
  };
}

const brooklynNeighborhoods: Neighborhood[] = [
  neighborhood("test:williamsburg", "Williamsburg", "brooklyn", -73.957, 40.714, [
    "test:greenpoint",
    "test:bushwick",
    "test:mccarren-park",
  ]),
  neighborhood("test:greenpoint", "Greenpoint", "brooklyn", -73.951, 40.73, [
    "test:williamsburg",
  ]),
  neighborhood("test:bushwick", "Bushwick", "brooklyn", -73.917, 40.699, [
    "test:williamsburg",
    "test:ridgewood",
  ]),
  // Non-quizzable: exists for full-map coverage only (product feedback:
  // "no big gaps ... even if that neighborhood is only a park"), must
  // never appear as a question target or distractor.
  neighborhood("test:mccarren-park", "McCarren Park", "brooklyn", -73.9505, 40.7195, ["test:williamsburg"], {
    category: "park",
    quizzable: false,
  }),
];

const queensNeighborhoods: Neighborhood[] = [
  neighborhood("test:ridgewood", "Ridgewood", "queens", -73.9, 40.7, [
    "test:bushwick",
    "test:astoria",
  ]),
  neighborhood("test:astoria", "Astoria", "queens", -73.924, 40.771, [
    "test:ridgewood",
    "test:jackson-heights",
  ]),
  neighborhood(
    "test:jackson-heights",
    "Jackson Heights",
    "queens",
    -73.883,
    40.751,
    ["test:astoria"],
    { lowConfidenceArea: true },
  ),
];

const manhattanNeighborhoods: Neighborhood[] = [
  neighborhood("test:harlem", "Harlem", "manhattan", -73.9465, 40.8116, [
    "test:washington-heights",
  ]),
  neighborhood(
    "test:washington-heights",
    "Washington Heights",
    "manhattan",
    -73.9387,
    40.8417,
    ["test:harlem"],
  ),
];

const staffedIslandNeighborhoods: Neighborhood[] = [
  neighborhood("test:st-george", "St. George", "staten-island", -74.0776, 40.6437, []),
  neighborhood("test:tottenville", "Tottenville", "staten-island", -74.2418, 40.5057, []),
];

const bronxNeighborhoods: Neighborhood[] = [
  neighborhood("test:mott-haven", "Mott Haven", "bronx", -73.9229, 40.8091, ["test:fordham"]),
  neighborhood("test:fordham", "Fordham", "bronx", -73.8945, 40.8611, ["test:mott-haven"]),
];

const allNeighborhoods = [
  ...brooklynNeighborhoods,
  ...queensNeighborhoods,
  ...manhattanNeighborhoods,
  ...staffedIslandNeighborhoods,
  ...bronxNeighborhoods,
];

function boroughFrom(
  id: Borough["id"],
  name: string,
  members: Neighborhood[],
): Borough {
  const bboxes = members.map((m) => m.bbox);
  const bbox = {
    minLon: Math.min(...bboxes.map((b) => b.minLon)),
    minLat: Math.min(...bboxes.map((b) => b.minLat)),
    maxLon: Math.max(...bboxes.map((b) => b.maxLon)),
    maxLat: Math.max(...bboxes.map((b) => b.maxLat)),
  };
  return {
    id,
    name,
    polygon: square(bboxCenter(bbox).lon, bboxCenter(bbox).lat, 0.05),
    centroid: bboxCenter(bbox),
    bbox,
  };
}

export const testDataset: QuizDataset = {
  version: "test-0",
  generatedAt: "2026-01-01T00:00:00.000Z",
  pipelineVersion: "test",
  sourceProvenance: {
    datasetName: "synthetic test fixture",
    datasetUrl: "n/a",
    attribution: "n/a",
    retrievedAt: "2026-01-01T00:00:00.000Z",
  },
  boroughs: [
    boroughFrom("brooklyn", "Brooklyn", brooklynNeighborhoods),
    boroughFrom("queens", "Queens", queensNeighborhoods),
    boroughFrom("manhattan", "Manhattan", manhattanNeighborhoods),
    boroughFrom("staten-island", "Staten Island", staffedIslandNeighborhoods),
    boroughFrom("bronx", "Bronx", bronxNeighborhoods),
  ],
  neighborhoods: allNeighborhoods,
};
