import type { Feature, FeatureCollection, MultiPolygon, Polygon } from "geojson";
import type { BoroughId } from "@nycng/domain";
import { CURATED_NTA_NAMES } from "./curatedList";

export interface NtaProperties {
  id: string;
  code: string;
  name: string;
  boroughId: BoroughId;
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

interface RawProperties {
  nta2020: string;
  ntaname: string;
  boroname: string;
  ntatype: string;
}

/**
 * Stage 2: filter the raw dataset down to the curated MVP set (only
 * residential NTAs whose name is in CURATED_NTA_NAMES), and normalize
 * fields to our internal schema with stable ids.
 *
 * Throws if a curated name has no match — a typo in curatedList.ts is a
 * build failure, not a silently-empty neighborhood.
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

  const seenCodes = new Set<string>();
  return curatedNames.map((name) => {
    const feature = byName.get(name)!;
    const code = feature.properties.nta2020;
    if (seenCodes.has(code)) {
      throw new Error(`Duplicate NTA code encountered: ${code} (${name})`);
    }
    seenCodes.add(code);

    const boroughId = BORO_MAP[feature.properties.boroname];
    if (!boroughId) {
      throw new Error(`Unknown borough name "${feature.properties.boroname}" for ${name}`);
    }

    const normalized: NtaFeature = {
      type: "Feature",
      geometry: feature.geometry,
      properties: {
        id: `nta:${code}`,
        code,
        name,
        boroughId,
      },
    };
    return normalized;
  });
}
