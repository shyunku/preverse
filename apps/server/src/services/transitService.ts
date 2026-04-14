import { distanceBetween } from "../lib/geo.js";
import type { Place, TransitRoute, TransitRouteSegment, TransitRouteStep } from "../types.js";

type OdsayRouteResponse = {
  result?: {
    path?: OdsayPath[];
  };
  error?: {
    code?: string | number;
    message?: string;
  };
  code?: string | number;
  message?: string;
};

type OdsayPath = {
  pathType?: number;
  info?: {
    totalTime?: number;
    payment?: number;
    totalWalk?: number;
    busTransitCount?: number;
    subwayTransitCount?: number;
    mapObj?: string;
    firstStartStation?: string;
    lastEndStation?: string;
    totalIntervalTime?: number;
    checkIntervalTime?: number;
    checkIntervalTimeOverYn?: string;
  };
  subPath?: OdsaySubPath[];
};

type OdsaySubPath = {
  trafficType?: number;
  distance?: number;
  sectionTime?: number;
  stationCount?: number;
  lane?: OdsayLane[] | OdsayLane;
  intervalTime?: number;
  startName?: string;
  startX?: number | string;
  startY?: number | string;
  endName?: string;
  endX?: number | string;
  endY?: number | string;
};

type OdsayLane = {
  name?: string;
  busNo?: string;
};

type OdsayLaneGraphicResponse = {
  result?: {
    lane?: Array<{
      section?: Array<{
        graphPos?: Array<{
          x?: number | string;
          y?: number | string;
        }>;
      }>;
    }>;
  };
};

function toNumber(value: number | string | undefined) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

function dedupePoints(points: Array<{ lat: number; lng: number }>) {
  return points.filter((point, index, array) => {
    if (index === 0) {
      return true;
    }

    const previous = array[index - 1];
    return Math.abs(previous.lat - point.lat) > 0.00001 || Math.abs(previous.lng - point.lng) > 0.00001;
  });
}

function normalizeLaneArray(lane: OdsaySubPath["lane"]): OdsayLane[] {
  if (!lane) {
    return [];
  }

  return Array.isArray(lane) ? lane : [lane];
}

function buildMockSteps(summary: string, durationMinutes: number, lineName: string): TransitRouteStep[] {
  const walkIn = Math.max(4, Math.round(durationMinutes * 0.12));
  const transit = Math.max(12, Math.round(durationMinutes * 0.63));
  const transfer = Math.max(3, Math.round(durationMinutes * 0.08));
  const walkOut = Math.max(4, durationMinutes - walkIn - transit - transfer);

  return [
    {
      id: `${summary}-walk-in`,
      type: "walk",
      title: "Walk to stop",
      durationMinutes: walkIn,
      detail: "First-mile walking segment",
    },
    {
      id: `${summary}-transit`,
      type: "subway",
      title: lineName,
      durationMinutes: transit,
      detail: `Ride ${lineName}`,
    },
    {
      id: `${summary}-transfer`,
      type: "transfer",
      title: "Transfer",
      durationMinutes: transfer,
      detail: "Transfer and wait time included",
    },
    {
      id: `${summary}-walk-out`,
      type: "walk",
      title: "Walk to destination",
      durationMinutes: walkOut,
      detail: "Last-mile walking segment",
    },
  ];
}

function makeMockRoute(
  id: string,
  summary: string,
  durationMinutes: number,
  walkingMinutes: number,
  transferCount: number,
  fare: number,
  origin: Place,
  destination: Place,
  lineName: string,
  realtimeAdjusted: boolean,
): TransitRoute {
  const midpoint = {
    lat: (origin.lat + destination.lat) / 2 + 0.008,
    lng: (origin.lng + destination.lng) / 2 - 0.01,
  };

  const segments: TransitRouteSegment[] = [
    {
      id: `${id}-walk-in`,
      type: "walk",
      title: "Walk",
      path: [
        { lat: origin.lat, lng: origin.lng },
        { lat: midpoint.lat, lng: midpoint.lng },
      ],
    },
    {
      id: `${id}-transit`,
      type: lineName.includes("bus") ? "bus" : "subway",
      title: lineName,
      path: [
        { lat: midpoint.lat, lng: midpoint.lng },
        { lat: destination.lat, lng: destination.lng },
      ],
    },
  ];

  return {
    id,
    summary,
    durationMinutes,
    walkingMinutes,
    transferCount,
    fare,
    path: dedupePoints(segments.flatMap((segment) => segment.path)),
    segments,
    steps: buildMockSteps(summary, durationMinutes, lineName),
    provider: "mock",
    realtimeAdjusted,
  };
}

function buildSummary(path: OdsayPath): string {
  const labels = (path.subPath ?? [])
    .filter((subPath) => subPath.trafficType === 1 || subPath.trafficType === 2)
    .map((subPath) => {
      const lane = normalizeLaneArray(subPath.lane)[0];
      if (subPath.trafficType === 1) {
        return lane?.name ?? "Subway";
      }

      return lane?.busNo ?? lane?.name ?? "Bus";
    })
    .filter(Boolean)
    .slice(0, 3);

  if (labels.length > 0) {
    return labels.join(" / ");
  }

  const firstStartStation = path.info?.firstStartStation ?? "Origin";
  const lastEndStation = path.info?.lastEndStation ?? "Destination";
  return `${firstStartStation} -> ${lastEndStation}`;
}

function buildSteps(pathId: string, subPaths: OdsaySubPath[]): TransitRouteStep[] {
  return subPaths.map((subPath, index) => {
    const laneLabels = normalizeLaneArray(subPath.lane)
      .map((lane) => lane.busNo ?? lane.name)
      .filter((value): value is string => Boolean(value));
    const startName = subPath.startName ?? "Origin";
    const endName = subPath.endName ?? "Destination";
    const stationCount = subPath.stationCount ?? 0;
    const intervalText =
      typeof subPath.intervalTime === "number" && subPath.intervalTime > 0
        ? `, avg interval ${subPath.intervalTime}m`
        : "";

    if (subPath.trafficType === 1) {
      return {
        id: `${pathId}-step-${index}`,
        type: "subway",
        title: laneLabels[0] ?? "Subway",
        durationMinutes: subPath.sectionTime ?? 0,
        detail: `${startName} -> ${endName}, ${stationCount} stops${intervalText}`,
      };
    }

    if (subPath.trafficType === 2) {
      return {
        id: `${pathId}-step-${index}`,
        type: "bus",
        title: laneLabels.join(", ") || "Bus",
        durationMinutes: subPath.sectionTime ?? 0,
        detail: `${startName} -> ${endName}, ${stationCount} stops${intervalText}`,
      };
    }

    return {
      id: `${pathId}-step-${index}`,
      type: "walk",
      title: "Walk",
      durationMinutes: subPath.sectionTime ?? 0,
      detail: `${startName} -> ${endName}`,
    };
  });
}

function getPointFromSubPath(
  subPath: OdsaySubPath,
  kind: "start" | "end",
  fallback: { lat: number; lng: number },
) {
  const lat = toNumber(kind === "start" ? subPath.startY : subPath.endY);
  const lng = toNumber(kind === "start" ? subPath.startX : subPath.endX);

  if (lat === null || lng === null) {
    return fallback;
  }

  return { lat, lng };
}

async function loadLaneSections(mapObject: string) {
  const apiKey = process.env.ODSAY_API_KEY;
  if (!apiKey) {
    return [] as Array<Array<{ lat: number; lng: number }>>;
  }

  const url = new URL("https://api.odsay.com/api/loadLane");
  url.searchParams.set("apiKey", apiKey);
  url.searchParams.set("mapObject", mapObject);
  url.searchParams.set("lang", "0");

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`ODsay loadLane request failed: ${response.status}`);
  }

  const payload = (await response.json()) as OdsayLaneGraphicResponse;

  return (
    payload.result?.lane?.flatMap((lane) =>
      (lane.section ?? [])
        .map((section) =>
          (section.graphPos ?? [])
            .map((point) => {
              const lat = toNumber(point.y);
              const lng = toNumber(point.x);
              if (lat === null || lng === null) {
                return null;
              }
              return { lat, lng };
            })
            .filter((point): point is { lat: number; lng: number } => point !== null),
        )
        .filter((section) => section.length >= 2),
    ) ?? []
  );
}

function buildFallbackSegmentPath(
  subPath: OdsaySubPath,
  previousPoint: { lat: number; lng: number },
  nextPoint: { lat: number; lng: number },
) {
  const start = getPointFromSubPath(subPath, "start", previousPoint);
  const end = getPointFromSubPath(subPath, "end", nextPoint);
  return dedupePoints([previousPoint, start, end, nextPoint]);
}

function buildRouteSegments(
  pathId: string,
  subPaths: OdsaySubPath[],
  laneSections: Array<Array<{ lat: number; lng: number }>>,
  origin: Place,
  destination: Place,
) {
  let laneSectionIndex = 0;
  const segments: TransitRouteSegment[] = [];

  subPaths.forEach((subPath, index) => {
    const previousPoint =
      index === 0
        ? { lat: origin.lat, lng: origin.lng }
        : getPointFromSubPath(subPaths[index - 1], "end", { lat: origin.lat, lng: origin.lng });
    const nextPoint =
      index === subPaths.length - 1
        ? { lat: destination.lat, lng: destination.lng }
        : getPointFromSubPath(subPaths[index + 1], "start", { lat: destination.lat, lng: destination.lng });

    if (subPath.trafficType === 1 || subPath.trafficType === 2) {
      const sectionPath = laneSections[laneSectionIndex] ?? [];
      laneSectionIndex += 1;
      const fallbackStart = getPointFromSubPath(subPath, "start", previousPoint);
      const fallbackEnd = getPointFromSubPath(subPath, "end", nextPoint);
      const path =
        sectionPath.length >= 2
          ? dedupePoints([previousPoint, fallbackStart, ...sectionPath, fallbackEnd, nextPoint])
          : buildFallbackSegmentPath(subPath, previousPoint, nextPoint);

      segments.push({
        id: `${pathId}-segment-${index}`,
        type: subPath.trafficType === 1 ? "subway" : "bus",
        title:
          normalizeLaneArray(subPath.lane)
            .map((lane) => lane.busNo ?? lane.name)
            .filter((value): value is string => Boolean(value))
            .join(", ") || (subPath.trafficType === 1 ? "Subway" : "Bus"),
        path,
      });
      return;
    }

    segments.push({
      id: `${pathId}-segment-${index}`,
      type: "walk",
      title: "Walk",
      path: buildFallbackSegmentPath(subPath, previousPoint, nextPoint),
    });
  });

  return segments;
}

async function mapOdsayPathToTransitRoute(
  path: OdsayPath,
  origin: Place,
  destination: Place,
  index: number,
): Promise<TransitRoute> {
  const info = path.info ?? {};
  const subPaths = path.subPath ?? [];
  const walkingMinutes = subPaths
    .filter((subPath) => subPath.trafficType === 3)
    .reduce((total, subPath) => total + (subPath.sectionTime ?? 0), 0);

  let laneSections: Array<Array<{ lat: number; lng: number }>> = [];

  if (info.mapObj) {
    try {
      laneSections = await loadLaneSections(info.mapObj);
    } catch (error) {
      console.error("[odsay-load-lane]", error);
    }
  }

  const segments = buildRouteSegments(`route-${index}`, subPaths, laneSections, origin, destination);
  const pathPoints =
    segments.length > 0
      ? dedupePoints(segments.flatMap((segment) => segment.path))
      : dedupePoints([
          { lat: origin.lat, lng: origin.lng },
          { lat: (origin.lat + destination.lat) / 2, lng: (origin.lng + destination.lng) / 2 },
          { lat: destination.lat, lng: destination.lng },
        ]);

  return {
    id: `route-${index}`,
    summary: buildSummary(path),
    durationMinutes: info.totalTime ?? 0,
    walkingMinutes,
    transferCount: (info.busTransitCount ?? 0) + (info.subwayTransitCount ?? 0),
    fare: info.payment ?? 0,
    path: pathPoints,
    segments,
    steps: buildSteps(`route-${index}`, subPaths),
    provider: "api",
    realtimeAdjusted:
      typeof info.totalIntervalTime === "number" ||
      typeof info.checkIntervalTime === "number" ||
      info.checkIntervalTimeOverYn === "Y",
  };
}

async function fetchOdsayRoutes(origin: Place, destination: Place): Promise<TransitRoute[]> {
  const apiKey = process.env.ODSAY_API_KEY;
  if (!apiKey) {
    return [];
  }

  const url = new URL("https://api.odsay.com/v1/api/searchPubTransPathT");
  url.searchParams.set("apiKey", apiKey);
  url.searchParams.set("lang", "0");
  url.searchParams.set("SX", String(origin.lng));
  url.searchParams.set("SY", String(origin.lat));
  url.searchParams.set("EX", String(destination.lng));
  url.searchParams.set("EY", String(destination.lat));
  url.searchParams.set("OPT", "0");
  url.searchParams.set("SearchType", "0");
  url.searchParams.set("SearchPathType", "0");

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`ODsay route request failed: ${response.status}`);
  }

  const payload = (await response.json()) as OdsayRouteResponse;
  const errorCode = String(payload.error?.code ?? payload.code ?? "");
  const errorMessage = payload.error?.message ?? payload.message ?? "";

  if (errorCode === "-98" || errorCode === "-99" || errorCode === "3" || errorCode === "4" || errorCode === "5") {
    return [];
  }

  if (errorCode) {
    throw new Error(`ODsay API error ${errorCode}: ${errorMessage}`);
  }

  const paths = payload.result?.path ?? [];
  return Promise.all(
    paths.slice(0, 3).map((routePath, index) => mapOdsayPathToTransitRoute(routePath, origin, destination, index)),
  );
}

function buildMockRoutes(origin: Place, destination: Place): TransitRoute[] {
  const distanceKm = distanceBetween(origin.lat, origin.lng, destination.lat, destination.lng);
  const baseMinutes = Math.max(18, Math.round(distanceKm * 6.8));

  return [
    makeMockRoute(
      "route-fastest",
      "Subway-first route",
      baseMinutes,
      Math.max(8, Math.round(baseMinutes * 0.2)),
      1,
      1450,
      origin,
      destination,
      "Subway express",
      true,
    ),
    makeMockRoute(
      "route-balanced",
      "Low-transfer route",
      baseMinutes + 7,
      Math.max(10, Math.round(baseMinutes * 0.28)),
      0,
      1450,
      origin,
      destination,
      "Bus + subway",
      false,
    ),
    makeMockRoute(
      "route-cheap",
      "Walking-heavy route",
      baseMinutes + 12,
      Math.max(6, Math.round(baseMinutes * 0.14)),
      2,
      1550,
      origin,
      destination,
      "Multi-bus transfer",
      true,
    ),
  ];
}

export async function searchTransitRoutes(origin: Place, destination: Place): Promise<TransitRoute[]> {
  if (origin.id === destination.id) {
    return [];
  }

  try {
    const liveRoutes = await fetchOdsayRoutes(origin, destination);
    if (liveRoutes.length > 0) {
      return liveRoutes;
    }
  } catch (error) {
    console.error("[odsay-route]", error);
  }

  return buildMockRoutes(origin, destination);
}
