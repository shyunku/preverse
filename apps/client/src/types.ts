export type TransportMode = "transit" | "car" | "walk" | "bike";
export type ModeAvailability = "active" | "unsupported";
export type SearchField = "origin" | "destination";
export type SearchState = "idle" | "loading" | "empty" | "error" | "ready";

export type Place = {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  source?: "server" | "kakao" | "geolocation" | "map-click";
};

export type DeadlineInput = {
  date: string;
  time: string;
  timezone: string;
};

export type TransitRouteStep = {
  id: string;
  type: "walk" | "subway" | "bus" | "transfer";
  title: string;
  durationMinutes: number;
  detail: string;
};

export type TransitRouteSegment = {
  id: string;
  type: "walk" | "subway" | "bus";
  title: string;
  path: Array<{ lat: number; lng: number }>;
};

export type TransitRoute = {
  id: string;
  summary: string;
  durationMinutes: number;
  walkingMinutes: number;
  transferCount: number;
  fare: number;
  path: Array<{ lat: number; lng: number }>;
  segments: TransitRouteSegment[];
  steps: TransitRouteStep[];
  provider: "mock" | "api";
  realtimeAdjusted: boolean;
};

export type DepartureVariant = {
  id: string;
  label: "여유" | "보통" | "빠듯";
  bufferMinutes: number;
  departAt: string;
  arriveAt: string;
  deadlineAt: string;
  remainingMinutesBeforeDeadline: number;
  status: "ok" | "tight" | "impossible";
  route: TransitRoute;
};

export type ReversePlanResponse = {
  variants: DepartureVariant[];
  cacheHit: boolean;
};

export type AppNotice =
  | {
      type: "info" | "warning" | "error";
      message: string;
    }
  | null;
