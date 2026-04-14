import { distanceBetween } from "../lib/geo.js";
import type { Place, TransitRoute, TransitRouteStep } from "../types.js";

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
  startX?: number;
  startY?: number;
  endName?: string;
  endX?: number;
  endY?: number;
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
          x?: number;
          y?: number;
        }>;
      }>;
    }>;
  };
};

function buildMockSteps(summary: string, durationMinutes: number, lineName: string): TransitRouteStep[] {
  const walkIn = Math.max(4, Math.round(durationMinutes * 0.12));
  const transit = Math.max(12, Math.round(durationMinutes * 0.63));
  const transfer = Math.max(3, Math.round(durationMinutes * 0.08));
  const walkOut = Math.max(4, durationMinutes - walkIn - transit - transfer);

  return [
    {
      id: `${summary}-walk-in`,
      type: "walk",
      title: "출발지에서 정류장/역까지 이동",
      durationMinutes: walkIn,
      detail: "출발지 주변 진입 도보 구간",
    },
    {
      id: `${summary}-transit`,
      type: "subway",
      title: lineName,
      durationMinutes: transit,
      detail: `${lineName} 탑승`,
    },
    {
      id: `${summary}-transfer`,
      type: "transfer",
      title: "환승",
      durationMinutes: transfer,
      detail: "환승 동선 및 대기 시간 포함",
    },
    {
      id: `${summary}-walk-out`,
      type: "walk",
      title: "도착지까지 도보",
      durationMinutes: walkOut,
      detail: "하차 후 최종 도보 이동",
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
  return {
    id,
    summary,
    durationMinutes,
    walkingMinutes,
    transferCount,
    fare,
    path: [
      { lat: origin.lat, lng: origin.lng },
      {
        lat: (origin.lat + destination.lat) / 2 + 0.008,
        lng: (origin.lng + destination.lng) / 2 - 0.01,
      },
      { lat: destination.lat, lng: destination.lng },
    ],
    steps: buildMockSteps(summary, durationMinutes, lineName),
    provider: "mock",
    realtimeAdjusted,
  };
}

function normalizeLaneArray(lane: OdsaySubPath["lane"]): OdsayLane[] {
  if (!lane) {
    return [];
  }

  return Array.isArray(lane) ? lane : [lane];
}

function buildSummary(path: OdsayPath): string {
  const labels = (path.subPath ?? [])
    .filter((subPath) => subPath.trafficType === 1 || subPath.trafficType === 2)
    .map((subPath) => {
      const lane = normalizeLaneArray(subPath.lane)[0];
      if (subPath.trafficType === 1) {
        return lane?.name ?? "지하철";
      }

      return lane?.busNo ?? lane?.name ?? "버스";
    })
    .filter(Boolean)
    .slice(0, 3);

  if (labels.length > 0) {
    return labels.join(" · ");
  }

  const firstStartStation = path.info?.firstStartStation ?? "출발";
  const lastEndStation = path.info?.lastEndStation ?? "도착";
  return `${firstStartStation} → ${lastEndStation}`;
}

function buildSteps(pathId: string, subPaths: OdsaySubPath[]): TransitRouteStep[] {
  return subPaths.map((subPath, index) => {
    const laneLabels = normalizeLaneArray(subPath.lane)
      .map((lane) => lane.busNo ?? lane.name)
      .filter((value): value is string => Boolean(value));
    const startName = subPath.startName ?? "출발";
    const endName = subPath.endName ?? "도착";
    const stationCount = subPath.stationCount ?? 0;
    const intervalText =
      typeof subPath.intervalTime === "number" && subPath.intervalTime > 0
        ? ` · 평균 배차 ${subPath.intervalTime}분`
        : "";

    if (subPath.trafficType === 1) {
      return {
        id: `${pathId}-step-${index}`,
        type: "subway",
        title: laneLabels[0] ?? "지하철",
        durationMinutes: subPath.sectionTime ?? 0,
        detail: `${startName} → ${endName} · ${stationCount}개 역${intervalText}`,
      };
    }

    if (subPath.trafficType === 2) {
      return {
        id: `${pathId}-step-${index}`,
        type: "bus",
        title: laneLabels.join(", ") || "버스",
        durationMinutes: subPath.sectionTime ?? 0,
        detail: `${startName} → ${endName} · ${stationCount}개 정류장${intervalText}`,
      };
    }

    return {
      id: `${pathId}-step-${index}`,
      type: "walk",
      title: "도보 이동",
      durationMinutes: subPath.sectionTime ?? 0,
      detail: `${startName} → ${endName}`,
    };
  });
}

function buildFallbackPath(origin: Place, destination: Place, subPaths: OdsaySubPath[]) {
  const points = subPaths.flatMap((subPath) => {
    const segment: Array<{ lat: number; lng: number }> = [];

    if (typeof subPath.startY === "number" && typeof subPath.startX === "number") {
      segment.push({ lat: subPath.startY, lng: subPath.startX });
    }

    if (typeof subPath.endY === "number" && typeof subPath.endX === "number") {
      segment.push({ lat: subPath.endY, lng: subPath.endX });
    }

    return segment;
  });

  if (points.length >= 2) {
    return [{ lat: origin.lat, lng: origin.lng }, ...points, { lat: destination.lat, lng: destination.lng }];
  }

  return [
    { lat: origin.lat, lng: origin.lng },
    {
      lat: (origin.lat + destination.lat) / 2,
      lng: (origin.lng + destination.lng) / 2,
    },
    { lat: destination.lat, lng: destination.lng },
  ];
}

async function loadLanePath(mapObject: string) {
  const apiKey = process.env.ODSAY_API_KEY;
  if (!apiKey) {
    return [];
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
      (lane.section ?? []).flatMap((section) =>
        (section.graphPos ?? [])
          .filter((point) => typeof point.x === "number" && typeof point.y === "number")
          .map((point) => ({
            lat: Number(point.y),
            lng: Number(point.x),
          })),
      ),
    ) ?? []
  );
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

  let pathPoints = buildFallbackPath(origin, destination, subPaths);

  if (info.mapObj) {
    try {
      const lanePoints = await loadLanePath(info.mapObj);
      if (lanePoints.length >= 2) {
        pathPoints = [
          { lat: origin.lat, lng: origin.lng },
          ...lanePoints,
          { lat: destination.lat, lng: destination.lng },
        ];
      }
    } catch (error) {
      console.error("[odsay-load-lane]", error);
    }
  }

  return {
    id: `route-${index}`,
    summary: buildSummary(path),
    durationMinutes: info.totalTime ?? 0,
    walkingMinutes,
    transferCount: (info.busTransitCount ?? 0) + (info.subwayTransitCount ?? 0),
    fare: info.payment ?? 0,
    path: pathPoints,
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
    paths.slice(0, 3).map((path, index) => mapOdsayPathToTransitRoute(path, origin, destination, index)),
  );
}

function buildMockRoutes(origin: Place, destination: Place): TransitRoute[] {
  const distanceKm = distanceBetween(origin.lat, origin.lng, destination.lat, destination.lng);
  const baseMinutes = Math.max(18, Math.round(distanceKm * 6.8));

  return [
    makeMockRoute(
      "route-fastest",
      "지하철 우선",
      baseMinutes,
      Math.max(8, Math.round(baseMinutes * 0.2)),
      1,
      1450,
      origin,
      destination,
      "2호선 급행 연계",
      true,
    ),
    makeMockRoute(
      "route-balanced",
      "환승 적은 경로",
      baseMinutes + 7,
      Math.max(10, Math.round(baseMinutes * 0.28)),
      0,
      1450,
      origin,
      destination,
      "간선버스 + 지하철",
      false,
    ),
    makeMockRoute(
      "route-cheap",
      "도보 적은 경로",
      baseMinutes + 12,
      Math.max(6, Math.round(baseMinutes * 0.14)),
      2,
      1550,
      origin,
      destination,
      "버스 환승 중심",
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
