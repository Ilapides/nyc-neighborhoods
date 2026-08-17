import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
import type { BoroughId, NeighborhoodCategory } from "@nycng/domain";
import { CURATED_NTA_NAMES } from "./curatedList";

export interface NtaProperties {
  id: string;
  code: string;
  name: string;
  boroughId: BoroughId;
  category: NeighborhoodCategory;
  quizzable: boolean;
}

export type NtaFeature = Feature<Polygon | MultiPolygon, NtaProperties>;

const BORO_MAP: Record<string, BoroughId> = {
  Manhattan: "manhattan",
  Brooklyn: "brooklyn",
  Queens: "queens",
  Bronx: "bronx",
  "Staten Island": "staten-island",
};

const RESIDENTIAL_NTATYPE = "0";

/**
 * Maps the source dataset's `ntatype` code to our category. Residential
 * ("0") is the only category eligible to be curated as quizzable; every
 * other code exists purely so the map has no unlabeled gaps (product
 * feedback: "every area should be labeled, even if it's only a park") and
 * is reserved for a future "harder level" (docs/roadmap.md).
 */
const NTATYPE_CATEGORY: Record<string, NeighborhoodCategory> = {
  "0": "residential",
  "9": "park",
  "7": "cemetery",
  "8": "airport",
  "5": "other", // Rikers Island
  "6": "other", // railyards, UN HQ, military installations, etc.
};

interface RawProperties {
  nta2020: string;
  ntaname: string;
  boroname: string;
  ntatype: string;
}

/**
 * Stage 2: normalize every NTA in the source dataset to our internal
 * schema (full city, no gaps), and mark which ones are quizzable — the
 * curated, well-known, residential set in curatedList.ts. Non-quizzable
 * areas (parks, cemeteries, airports, railyards, islands, ...) still get
 * geometry/ids/labels, just never become a question target or answer
 * choice (see packages/domain's Neighborhood.quizzable).
 *
 * Throws if a curated name has no match, or matches a non-residential
 * row — a typo or miscategorization in curatedList.ts is a build
 * failure, not a silently-wrong neighborhood.
 */
export function normalize(
  raw: FeatureCollection<Polygon | MultiPolygon, RawProperties>,
  curatedNames: readonly string[] = CURATED_NTA_NAMES,
): NtaFeature[] {
  const byName = new Map<string, Feature<Polygon | MultiPolygon, RawProperties>>();
  for (const f of raw.features) {
    byName.set(f.properties.ntaname, f as Feature<Polygon | MultiPolygon, RawProperties>);
  }

  const missing = curatedNames.filter((name) => !byName.has(name));
  if (missing.length > 0) {
    throw new Error(
      `curatedList.ts contains ${missing.length} name(s) not found in the source dataset: ${missing.join(", ")}`,
    );
  }

  const notResidential = curatedNames.filter((name) => byName.get(name)!.properties.ntatype !== RESIDENTIAL_NTATYPE);
  if (notResidential.length > 0) {
    throw new Error(
      `curatedList.ts contains non-residential (parks/cemeteries/etc.) NTA(s): ${notResidential.join(", ")}`,
    );
  }

  const curatedNameSet = new Set(curatedNames);
  const seenCodes = new Set<string>();
  return raw.features.map((feature) => {
    const { nta2020: code, ntaname: name, boroname, ntatype } = feature.properties;

    if (seenCodes.has(code)) {
      throw new Error(`Duplicate NTA code encountered: ${code} (${name})`);
    }
    seenCodes.add(code);

    const boroughId = BORO_MAP[boroname];
    if (!boroughId) {
      throw new Error(`Unknown borough name "${boroname}" for ${name}`);
    }

    const normalized: NtaFeature = {
      type: "Feature",
      geometry: feature.geometry,
      properties: {
        id: `nta:${code}`,
        code,
        name,
        boroughId,
        category: NTATYPE_CATEGORY[ntatype] ?? "other",
        quizzable: curatedNameSet.has(name),
      },
    };
    return normalized;
  });
}
