import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEventHandler,
  type TouchEventHandler,
  type WheelEventHandler,
} from "react";
import type { DepartureVariant, Place, TransitRouteSegment } from "../types";

type MapMenuRequest = {
  place: Place;
  x: number;
  y: number;
};

type Props = {
  origin: Place | null;
  destination: Place | null;
  selectedVariant: DepartureVariant | null;
  scriptStatus: "idle" | "loading" | "ready" | "error";
  onMapMenuRequest: (request: MapMenuRequest) => void;
};

type Viewport = {
  centerLat: number;
  centerLng: number;
  zoom: number;
};

type KakaoMapInstance = {
  setCenter?: (latLng: unknown) => void;
  setBounds?: (bounds: unknown, paddingTop?: number, paddingRight?: number, paddingBottom?: number, paddingLeft?: number) => void;
  getProjection?: () => {
    coordsFromContainerPoint?: (point: unknown) => { getLat: () => number; getLng: () => number };
  };
};

type KakaoMarkerInstance = {
  setMap?: (map: unknown | null) => void;
};

type KakaoPolylineInstance = {
  setMap?: (map: unknown | null) => void;
};

type KakaoMapsNamespace = {
  Map: new (
    containerElement: HTMLElement,
    options: { center: unknown; level: number; draggable?: boolean; scrollwheel?: boolean },
  ) => KakaoMapInstance;
  LatLng: new (lat: number, lng: number) => { getLat: () => number; getLng: () => number };
  LatLngBounds: new () => { extend: (latLng: unknown) => void };
  Marker: new (options: { map: unknown; position: unknown }) => KakaoMarkerInstance;
  Polyline: new (options: {
    map: unknown;
    path: unknown[];
    strokeWeight: number;
    strokeColor: string;
    strokeOpacity: number;
    strokeStyle: string;
  }) => KakaoPolylineInstance;
  Point: new (x: number, y: number) => unknown;
  event: {
    addListener: (target: unknown, eventName: string, handler: () => void) => void;
  };
};

const HOLD_MS = 550;
const HOLD_MOVE_TOLERANCE_PX = 10;
const BASE_LAT_SPAN = 0.26;
const BASE_LNG_SPAN = 0.42;
const MIN_ZOOM = 1;
const MAX_ZOOM = 8;
const DEFAULT_CENTER = { lat: 37.5665, lng: 126.978 };

function getSegmentStyle(segment: TransitRouteSegment) {
  if (segment.type === "walk") {
    return {
      strokeColor: "#ff7a00",
      strokeOpacity: 0.9,
      strokeWeight: 4,
      strokeStyle: "shortdash",
    } as const;
  }

  if (segment.type === "bus") {
    return {
      strokeColor: "#1f8f5f",
      strokeOpacity: 0.95,
      strokeWeight: 5,
      strokeStyle: "solid",
    } as const;
  }

  return {
    strokeColor: "#0d5bd7",
    strokeOpacity: 0.95,
    strokeWeight: 5,
    strokeStyle: "solid",
  } as const;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function midpoint(a: { x: number; y: number }, b: { x: number; y: number }) {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  };
}

function getMapCenter(origin: Place | null, destination: Place | null) {
  if (origin && destination) {
    return {
      lat: (origin.lat + destination.lat) / 2,
      lng: (origin.lng + destination.lng) / 2,
    };
  }

  if (destination) {
    return { lat: destination.lat, lng: destination.lng };
  }

  if (origin) {
    return { lat: origin.lat, lng: origin.lng };
  }

  return DEFAULT_CENTER;
}

function makeCoordinatePlace(lat: number, lng: number): Place {
  return {
    id: `coord-${lat.toFixed(5)}-${lng.toFixed(5)}`,
    name: `Selected point (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
    address: "Picked on map",
    lat,
    lng,
    source: "map-click",
  };
}

function getViewportSpans(zoom: number) {
  return {
    latSpan: BASE_LAT_SPAN / zoom,
    lngSpan: BASE_LNG_SPAN / zoom,
  };
}

function toMockRelativePosition(place: Place, viewport: Viewport) {
  const { latSpan, lngSpan } = getViewportSpans(viewport.zoom);
  const left = ((place.lng - (viewport.centerLng - lngSpan / 2)) / lngSpan) * 100;
  const top = (((viewport.centerLat + latSpan / 2) - place.lat) / latSpan) * 100;

  return { left, top };
}

function mockPointToCoords(x: number, y: number, rect: DOMRect, viewport: Viewport) {
  const { latSpan, lngSpan } = getViewportSpans(viewport.zoom);
  const lng = viewport.centerLng - lngSpan / 2 + (x / rect.width) * lngSpan;
  const lat = viewport.centerLat + latSpan / 2 - (y / rect.height) * latSpan;

  return { lat, lng };
}

function zoomAroundPoint(viewport: Viewport, rect: DOMRect, x: number, y: number, nextZoom: number): Viewport {
  const before = mockPointToCoords(x, y, rect, viewport);
  const nextViewport = {
    ...viewport,
    zoom: clamp(nextZoom, MIN_ZOOM, MAX_ZOOM),
  };
  const after = mockPointToCoords(x, y, rect, nextViewport);

  return {
    ...nextViewport,
    centerLat: nextViewport.centerLat + (before.lat - after.lat),
    centerLng: nextViewport.centerLng + (before.lng - after.lng),
  };
}

export function MapSurface({
  origin,
  destination,
  selectedVariant,
  scriptStatus,
  onMapMenuRequest,
}: Props) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdPointRef = useRef<{ x: number; y: number } | null>(null);
  const mouseDragRef = useRef<{
    startX: number;
    startY: number;
    startViewport: Viewport;
  } | null>(null);
  const touchPanRef = useRef<{
    startX: number;
    startY: number;
    startViewport: Viewport;
  } | null>(null);
  const touchPinchRef = useRef<{
    startDistance: number;
    startMidpoint: { x: number; y: number };
    startViewport: Viewport;
  } | null>(null);
  const mockViewportRef = useRef<Viewport>({
    centerLat: DEFAULT_CENTER.lat,
    centerLng: DEFAULT_CENTER.lng,
    zoom: 1,
  });
  const [mockViewport, setMockViewport] = useState<Viewport>(() => {
    const center = getMapCenter(origin, destination);
    return {
      centerLat: center.lat,
      centerLng: center.lng,
      zoom: 1,
    };
  });
  const [forceMockMap, setForceMockMap] = useState(false);
  const [isMobileInteraction, setIsMobileInteraction] = useState(false);
  const kakaoMapsRef = useRef<KakaoMapsNamespace | null>(null);
  const realMapRef = useRef<KakaoMapInstance | null>(null);
  const realMarkersRef = useRef<KakaoMarkerInstance[]>([]);
  const realPolylinesRef = useRef<KakaoPolylineInstance[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }

    const mediaQuery = window.matchMedia("(max-width: 820px), (pointer: coarse)");
    const syncMode = () => setIsMobileInteraction(mediaQuery.matches);

    syncMode();
    mediaQuery.addEventListener?.("change", syncMode);

    return () => {
      mediaQuery.removeEventListener?.("change", syncMode);
    };
  }, []);

  useEffect(() => {
    mockViewportRef.current = mockViewport;
  }, [mockViewport]);

  useEffect(() => {
    const center = getMapCenter(origin, destination);
    setMockViewport((current) => ({
      ...current,
      centerLat: center.lat,
      centerLng: center.lng,
    }));
  }, [destination?.id, origin?.id]);

  useEffect(() => {
    setForceMockMap(false);
  }, [scriptStatus]);

  useEffect(() => {
    if (scriptStatus !== "ready" || !mapRef.current || forceMockMap) {
      return;
    }

    const container = mapRef.current;
    const kakao = (window as Window & typeof globalThis & { kakao?: unknown }).kakao as { maps?: KakaoMapsNamespace } | undefined;

    if (!kakao?.maps) {
      setForceMockMap(true);
      return;
    }
    const maps = kakao.maps;
    kakaoMapsRef.current = maps;

    if (!realMapRef.current) {
      const center = getMapCenter(origin, destination);
      try {
        realMapRef.current = new maps.Map(container, {
          center: new maps.LatLng(center.lat, center.lng),
          level: 6,
          draggable: true,
          scrollwheel: true,
        });
      } catch {
        setForceMockMap(true);
        return;
      }
    }

    const map = realMapRef.current;

    const clearHold = () => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      holdPointRef.current = null;
    };

    const openRealMapMenu = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      const projection = map?.getProjection?.();
      const coords = projection?.coordsFromContainerPoint?.(
        new maps.Point(clientX - rect.left, clientY - rect.top),
      );

      if (!coords) {
        return;
      }

      onMapMenuRequest({
        place: makeCoordinatePlace(coords.getLat(), coords.getLng()),
        x: clientX - rect.left,
        y: clientY - rect.top,
      });
    };

    const handleContextMenu = (event: MouseEvent) => {
      event.preventDefault();
      openRealMapMenu(event.clientX, event.clientY);
    };

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        clearHold();
        return;
      }

      const touch = event.touches[0];
      holdPointRef.current = { x: touch.clientX, y: touch.clientY };
      clearHold();
      holdPointRef.current = { x: touch.clientX, y: touch.clientY };
      holdTimerRef.current = window.setTimeout(() => {
        if (!holdPointRef.current) {
          return;
        }

        openRealMapMenu(holdPointRef.current.x, holdPointRef.current.y);
        clearHold();
      }, HOLD_MS);
    };

    const handleTouchMove = (event: TouchEvent) => {
      if (!holdPointRef.current || event.touches.length !== 1) {
        clearHold();
        return;
      }

      const touch = event.touches[0];
      if (distance(holdPointRef.current, { x: touch.clientX, y: touch.clientY }) > HOLD_MOVE_TOLERANCE_PX) {
        clearHold();
      }
    };

    if (isMobileInteraction) {
      container.addEventListener("touchstart", handleTouchStart, { passive: true });
      container.addEventListener("touchmove", handleTouchMove, { passive: true });
      container.addEventListener("touchend", clearHold, { passive: true });
      container.addEventListener("touchcancel", clearHold, { passive: true });
    } else {
      container.addEventListener("contextmenu", handleContextMenu);
    }
    maps.event.addListener(map, "dragstart", clearHold);
    maps.event.addListener(map, "zoom_start", clearHold);

    return () => {
      clearHold();
      container.removeEventListener("contextmenu", handleContextMenu);
      container.removeEventListener("touchstart", handleTouchStart);
      container.removeEventListener("touchmove", handleTouchMove);
      container.removeEventListener("touchend", clearHold);
      container.removeEventListener("touchcancel", clearHold);
    };
  }, [destination, forceMockMap, isMobileInteraction, onMapMenuRequest, origin, scriptStatus, selectedVariant]);

  useEffect(() => {
    const map = realMapRef.current;
    const maps = kakaoMapsRef.current;

    if (!map || !maps || forceMockMap || scriptStatus !== "ready") {
      return;
    }

    realMarkersRef.current.forEach((marker) => marker.setMap?.(null));
    realMarkersRef.current = [origin, destination]
      .filter(Boolean)
      .map((point) => {
        const place = point as Place;
        return new maps.Marker({
          map,
          position: new maps.LatLng(place.lat, place.lng),
        });
      });

    realPolylinesRef.current.forEach((polyline) => polyline.setMap?.(null));
    realPolylinesRef.current = [];

    const bounds = new maps.LatLngBounds();
    let hasBounds = false;

    [origin, destination].filter(Boolean).forEach((point) => {
      const place = point as Place;
      bounds.extend(new maps.LatLng(place.lat, place.lng));
      hasBounds = true;
    });

    const routeSegments =
      selectedVariant?.route.segments?.filter((segment) => segment.path.length >= 2) ??
      (selectedVariant?.route.path.length
        ? [
            {
              id: `${selectedVariant.id}-fallback`,
              type: "subway",
              title: selectedVariant.route.summary,
              path: selectedVariant.route.path,
            } satisfies TransitRouteSegment,
          ]
        : []);

    if (routeSegments.length) {
      realPolylinesRef.current = routeSegments.map((segment) => {
        const style = getSegmentStyle(segment);
        return new maps.Polyline({
          map,
          path: segment.path.map((point) => new maps.LatLng(point.lat, point.lng)),
          strokeWeight: style.strokeWeight,
          strokeColor: style.strokeColor,
          strokeOpacity: style.strokeOpacity,
          strokeStyle: style.strokeStyle,
        });
      });

      routeSegments.forEach((segment) => {
        segment.path.forEach((point) => {
          bounds.extend(new maps.LatLng(point.lat, point.lng));
          hasBounds = true;
        });
      });
    }

    if (hasBounds) {
      map.setBounds?.(bounds, 48, 48, 48, 48);
      return;
    }

    const center = getMapCenter(origin, destination);
    map.setCenter?.(new maps.LatLng(center.lat, center.lng));
  }, [destination, forceMockMap, origin, scriptStatus, selectedVariant]);

  const markers = useMemo(() => [origin, destination].filter(Boolean) as Place[], [origin, destination]);
  const useMockMap = scriptStatus !== "ready" || forceMockMap;

  const clearHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    holdPointRef.current = null;
  };

  const openMockMenu = (clientX: number, clientY: number, target: HTMLDivElement) => {
    const rect = target.getBoundingClientRect();
    const { lat, lng } = mockPointToCoords(
      clamp(clientX - rect.left, 0, rect.width),
      clamp(clientY - rect.top, 0, rect.height),
      rect,
      mockViewportRef.current,
    );

    onMapMenuRequest({
      place: makeCoordinatePlace(lat, lng),
      x: clientX - rect.left,
      y: clientY - rect.top,
    });
  };

  const handleMockWheel: WheelEventHandler<HTMLDivElement> = (event) => {
    if (isMobileInteraction) {
      return;
    }
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const zoomDelta = event.deltaY < 0 ? 1.18 : 1 / 1.18;
    setMockViewport((current) =>
      zoomAroundPoint(current, rect, event.clientX - rect.left, event.clientY - rect.top, current.zoom * zoomDelta),
    );
  };

  const handleMockMouseDown: MouseEventHandler<HTMLDivElement> = (event) => {
    if (isMobileInteraction) {
      return;
    }
    if (event.button !== 0) {
      return;
    }

    mouseDragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      startViewport: mockViewportRef.current,
    };
  };

  const handleMockMouseMove: MouseEventHandler<HTMLDivElement> = (event) => {
    if (isMobileInteraction) {
      return;
    }
    if (!mouseDragRef.current) {
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const { latSpan, lngSpan } = getViewportSpans(mouseDragRef.current.startViewport.zoom);
    const dx = event.clientX - mouseDragRef.current.startX;
    const dy = event.clientY - mouseDragRef.current.startY;

    setMockViewport({
      ...mouseDragRef.current.startViewport,
      centerLat: mouseDragRef.current.startViewport.centerLat + (dy / rect.height) * latSpan,
      centerLng: mouseDragRef.current.startViewport.centerLng - (dx / rect.width) * lngSpan,
    });
  };

  const stopMockMouseDrag = () => {
    mouseDragRef.current = null;
  };

  const handleMockContextMenu: MouseEventHandler<HTMLDivElement> = (event) => {
    if (isMobileInteraction) {
      event.preventDefault();
      return;
    }
    event.preventDefault();
    openMockMenu(event.clientX, event.clientY, event.currentTarget);
  };

  const handleMockTouchStart: TouchEventHandler<HTMLDivElement> = (event) => {
    if (!isMobileInteraction) {
      return;
    }
    if (event.touches.length === 1) {
      const touch = event.touches[0];
      touchPanRef.current = {
        startX: touch.clientX,
        startY: touch.clientY,
        startViewport: mockViewportRef.current,
      };
      holdPointRef.current = { x: touch.clientX, y: touch.clientY };
      clearHold();
      holdPointRef.current = { x: touch.clientX, y: touch.clientY };
      holdTimerRef.current = window.setTimeout(() => {
        if (!holdPointRef.current || !mapRef.current) {
          return;
        }

        openMockMenu(holdPointRef.current.x, holdPointRef.current.y, mapRef.current);
        clearHold();
      }, HOLD_MS);
      touchPinchRef.current = null;
      return;
    }

    if (event.touches.length === 2) {
      clearHold();
      const first = event.touches[0];
      const second = event.touches[1];
      touchPinchRef.current = {
        startDistance: distance(
          { x: first.clientX, y: first.clientY },
          { x: second.clientX, y: second.clientY },
        ),
        startMidpoint: midpoint(
          { x: first.clientX, y: first.clientY },
          { x: second.clientX, y: second.clientY },
        ),
        startViewport: mockViewportRef.current,
      };
      touchPanRef.current = null;
    }
  };

  const handleMockTouchMove: TouchEventHandler<HTMLDivElement> = (event) => {
    if (!isMobileInteraction) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();

    if (event.touches.length === 1 && touchPanRef.current) {
      const touch = event.touches[0];
      const dx = touch.clientX - touchPanRef.current.startX;
      const dy = touch.clientY - touchPanRef.current.startY;

      if (holdPointRef.current && distance(holdPointRef.current, { x: touch.clientX, y: touch.clientY }) > HOLD_MOVE_TOLERANCE_PX) {
        clearHold();
      }

      const { latSpan, lngSpan } = getViewportSpans(touchPanRef.current.startViewport.zoom);
      setMockViewport({
        ...touchPanRef.current.startViewport,
        centerLat: touchPanRef.current.startViewport.centerLat + (dy / rect.height) * latSpan,
        centerLng: touchPanRef.current.startViewport.centerLng - (dx / rect.width) * lngSpan,
      });
      event.preventDefault();
      return;
    }

    if (event.touches.length === 2 && touchPinchRef.current) {
      clearHold();
      const first = event.touches[0];
      const second = event.touches[1];
      const currentDistance = distance(
        { x: first.clientX, y: first.clientY },
        { x: second.clientX, y: second.clientY },
      );
      const currentMidpoint = midpoint(
        { x: first.clientX, y: first.clientY },
        { x: second.clientX, y: second.clientY },
      );

      const zoomRatio = currentDistance / Math.max(touchPinchRef.current.startDistance, 1);
      const nextZoom = touchPinchRef.current.startViewport.zoom * zoomRatio;
      const anchorX = touchPinchRef.current.startMidpoint.x - rect.left;
      const anchorY = touchPinchRef.current.startMidpoint.y - rect.top;
      const zoomedViewport = zoomAroundPoint(
        touchPinchRef.current.startViewport,
        rect,
        anchorX,
        anchorY,
        nextZoom,
      );

      const { latSpan, lngSpan } = getViewportSpans(zoomedViewport.zoom);
      setMockViewport({
        ...zoomedViewport,
        centerLat: zoomedViewport.centerLat + ((currentMidpoint.y - touchPinchRef.current.startMidpoint.y) / rect.height) * latSpan,
        centerLng: zoomedViewport.centerLng - ((currentMidpoint.x - touchPinchRef.current.startMidpoint.x) / rect.width) * lngSpan,
      });
      event.preventDefault();
    }
  };

  const handleMockTouchEnd: TouchEventHandler<HTMLDivElement> = (event) => {
    if (!isMobileInteraction) {
      return;
    }
    if (event.touches.length === 0) {
      clearHold();
      touchPanRef.current = null;
      touchPinchRef.current = null;
      return;
    }

    if (event.touches.length === 1) {
      const touch = event.touches[0];
      touchPanRef.current = {
        startX: touch.clientX,
        startY: touch.clientY,
        startViewport: mockViewportRef.current,
      };
      touchPinchRef.current = null;
      clearHold();
      holdPointRef.current = { x: touch.clientX, y: touch.clientY };
      holdTimerRef.current = window.setTimeout(() => {
        if (!holdPointRef.current || !mapRef.current) {
          return;
        }

        openMockMenu(holdPointRef.current.x, holdPointRef.current.y, mapRef.current);
        clearHold();
      }, HOLD_MS);
    }
  };

  if (!useMockMap) {
    return <div ref={mapRef} className="map-surface real-map" />;
  }

  return (
    <div
      ref={mapRef}
      className="map-surface mock-map"
      onContextMenu={handleMockContextMenu}
      onMouseDown={handleMockMouseDown}
      onMouseMove={handleMockMouseMove}
      onMouseUp={stopMockMouseDrag}
      onMouseLeave={stopMockMouseDrag}
      onWheel={handleMockWheel}
      onTouchStart={handleMockTouchStart}
      onTouchMove={handleMockTouchMove}
      onTouchEnd={handleMockTouchEnd}
      onTouchCancel={() => {
        clearHold();
        touchPanRef.current = null;
        touchPinchRef.current = null;
      }}
      role="presentation"
    >
      {markers.map((marker) => {
        const position = toMockRelativePosition(marker, mockViewport);
        return (
          <div
            key={marker.id}
            className={`mock-marker ${marker.id === origin?.id ? "origin" : "destination"}`}
            style={{ left: `${position.left}%`, top: `${position.top}%` }}
          >
            <span>{marker.id === origin?.id ? "O" : "D"}</span>
          </div>
        );
      })}

      {selectedVariant ? (
        <svg className="mock-route" viewBox="0 0 100 100" preserveAspectRatio="none">
          {(selectedVariant.route.segments?.length
            ? selectedVariant.route.segments
            : [
                {
                  id: `${selectedVariant.id}-fallback`,
                  type: "subway",
                  title: selectedVariant.route.summary,
                  path: selectedVariant.route.path,
                } satisfies TransitRouteSegment,
              ]
          ).map((segment) => {
            const style = getSegmentStyle(segment);
            return (
              <polyline
                key={segment.id}
                points={segment.path
                  .map((point) => {
                    const position = toMockRelativePosition(
                      {
                        id: `${point.lat}-${point.lng}`,
                        name: "",
                        address: "",
                        lat: point.lat,
                        lng: point.lng,
                      },
                      mockViewport,
                    );
                    return `${position.left},${position.top}`;
                  })
                  .join(" ")}
                fill="none"
                stroke={style.strokeColor}
                strokeWidth={segment.type === "walk" ? "0.9" : "1.2"}
                strokeDasharray={segment.type === "walk" ? "3 2" : undefined}
              />
            );
          })}
        </svg>
      ) : null}
    </div>
  );
}
