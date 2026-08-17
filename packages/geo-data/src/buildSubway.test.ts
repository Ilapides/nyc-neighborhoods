import { describe, expect, it } from "vitest";
import type { FeatureCollection, MultiLineString, Point } from "geojson";
import { normalizeSubwayData } from "./buildSubway";

function fixtureLines(): FeatureCollection<MultiLineString, { service: string; service_name: string }> {
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: {
          type: "MultiLineString",
          coordinates: [
            [
              [-73.9857123456, 40.7575123456],
              [-73.98, 40.75],
              [-73.97, 40.74],
            ],
          ],
        },
        properties: { service: "N", service_name: "Broadway Express" },
      },
    ],
  };
}

function fixtureStations(): FeatureCollection<
  Point,
  { stop_name: string; daytime_routes: string; borough: string; gtfs_longitude: string; gtfs_latitude: string }
> {
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [-73.912034123, 40.775036789] },
        properties: {
          stop_name: "Astoria-Ditmars Blvd",
          daytime_routes: "N W",
          borough: "Q",
          gtfs_longitude: "-73.912034",
          gtfs_latitude: "40.775036",
        },
      },
    ],
  };
}

describe("normalizeSubwayData", () => {
  it("maps line properties to route/name", () => {
    const result = normalizeSubwayData(fixtureLines(), fixtureStations(), {
      attribution: "MTA",
      retrievedAt: "2026-08-17T00:00:00.000Z",
    });
    expect(result.lines.features).toHaveLength(1);
    expect(result.lines.features[0]!.properties).toEqual({ route: "N", name: "Broadway Express" });
  });

  it("rounds line coordinates to 6 decimal places", () => {
    const result = normalizeSubwayData(fixtureLines(), fixtureStations(), {
      attribution: "MTA",
      retrievedAt: "2026-08-17T00:00:00.000Z",
    });
    for (const ring of result.lines.features[0]!.geometry.coordinates) {
      for (const [lon, lat] of ring) {
        expect(lon).toBe(Math.round(lon! * 1e6) / 1e6);
        expect(lat).toBe(Math.round(lat! * 1e6) / 1e6);
      }
    }
  });

  it("splits daytime_routes into an array and rounds station coordinates", () => {
    const result = normalizeSubwayData(fixtureLines(), fixtureStations(), {
      attribution: "MTA",
      retrievedAt: "2026-08-17T00:00:00.000Z",
    });
    const station = result.stations.features[0]!;
    expect(station.properties).toEqual({ name: "Astoria-Ditmars Blvd", routes: ["N", "W"], borough: "Q" });
    expect(station.geometry.coordinates).toEqual([-73.912034, 40.775037]);
  });

  it("derives the version string from the retrieval date", () => {
    const result = normalizeSubwayData(fixtureLines(), fixtureStations(), {
      attribution: "MTA",
      retrievedAt: "2026-08-17T12:34:56.000Z",
    });
    expect(result.version).toBe("subway-v1-2026-08-17");
  });
});
