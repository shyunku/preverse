import { useEffect, useMemo, useRef } from "react";
import type { DepartureVariant, Place } from "../types";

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

type KakaoMapInstance = {
  setCenter?: (latLng: unknown) => void;
};

const HOLD_MS = 550;

function makeCoordinatePlace(lat: number, lng: number): Place {
  return {
    id: `coord-${lat.toFixed(4)}-${lng.toFixed(4)}`,
    name: `선택한 위치 (${lat.toFixed(3)}, ${lng.toFixed(3)})`,
    address: "지도에서 직접 선택한 위치",
    lat,
    lng,
    source: "map-click",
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
  const contextPositionRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (scriptStatus !== "ready" || !mapRef.current) {
      return;
    }

    const container = mapRef.current;
    const preventNativeContextMenu = (event: MouseEvent) => {
      event.preventDefault();
      const bounds = container.getBoundingClientRect();
      contextPositionRef.current = {
        x: event.clientX - bounds.left,
        y: event.clientY - bounds.top,
      };
    };

    container.addEventListener("contextmenu", preventNativeContextMenu);

    const kakao = (window as Window & typeof globalThis & { kakao?: unknown }).kakao as
      | {
          maps: {
            Map: new (
              containerElement: HTMLElement,
              options: { center: unknown; level: number },
            ) => KakaoMapInstance;
            LatLng: new (lat: number, lng: number) => { getLat: () => number; getLng: () => number };
            Marker: new (options: { map: unknown; position: unknown }) => unknown;
            Polyline: new (options: {
              map: unknown;
              path: unknown[];
              strokeWeight: number;
              strokeColor: string;
              strokeOpacity: number;
              strokeStyle: string;
            }) => unknown;
            event: {
              addListener: (
                target: unknown,
                eventName: string,
                handler: (mouseEvent: { latLng: { getLat: () => number; getLng: () => number } }) => void,
              ) => void;
            };
          };
        }
      | undefined;

    if (!kakao?.maps) {
      return () => {
        container.removeEventListener("contextmenu", preventNativeContextMenu);
      };
    }

    const center = destination ?? origin ?? { lat: 37.5665, lng: 126.978 };
    const map = new kakao.maps.Map(container, {
      center: new kakao.maps.LatLng(center.lat, center.lng),
      level: 6,
    });

    [origin, destination].filter(Boolean).forEach((point) => {
      const place = point as Place;
      new kakao.maps.Marker({
        map,
        position: new kakao.maps.LatLng(place.lat, place.lng),
      });
    });

    if (selectedVariant) {
      new kakao.maps.Polyline({
        map,
        path: selectedVariant.route.path.map((point) => new kakao.maps.LatLng(point.lat, point.lng)),
        strokeWeight: 5,
        strokeColor: "#0d5bd7",
        strokeOpacity: 0.9,
        strokeStyle: "solid",
      });
    }

    const clearHold = () => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    };

    kakao.maps.event.addListener(map, "rightclick", (mouseEvent) => {
      const coords = contextPositionRef.current ?? { x: 24, y: 24 };
      onMapMenuRequest({
        place: makeCoordinatePlace(mouseEvent.latLng.getLat(), mouseEvent.latLng.getLng()),
        x: coords.x,
        y: coords.y,
      });
    });

    kakao.maps.event.addListener(map, "mousedown", (mouseEvent) => {
      clearHold();
      holdTimerRef.current = window.setTimeout(() => {
        onMapMenuRequest({
          place: makeCoordinatePlace(mouseEvent.latLng.getLat(), mouseEvent.latLng.getLng()),
          x: 24,
          y: container.clientHeight - 24,
        });
      }, HOLD_MS);
    });

    kakao.maps.event.addListener(map, "mouseup", clearHold);
    kakao.maps.event.addListener(map, "dragstart", clearHold);

    return () => {
      clearHold();
      container.removeEventListener("contextmenu", preventNativeContextMenu);
    };
  }, [destination, onMapMenuRequest, origin, scriptStatus, selectedVariant]);

  const markers = useMemo(() => [origin, destination].filter(Boolean) as Place[], [origin, destination]);

  if (scriptStatus === "ready") {
    return <div ref={mapRef} className="map-surface real-map" />;
  }

  return (
    <div
      className="map-surface mock-map"
      onContextMenu={(event) => {
        event.preventDefault();
        const bounds = event.currentTarget.getBoundingClientRect();
        const xRatio = (event.clientX - bounds.left) / bounds.width;
        const yRatio = (event.clientY - bounds.top) / bounds.height;
        const lat = 37.68 - yRatio * 0.26;
        const lng = 126.82 + xRatio * 0.42;

        onMapMenuRequest({
          place: makeCoordinatePlace(lat, lng),
          x: event.clientX - bounds.left,
          y: event.clientY - bounds.top,
        });
      }}
      onPointerDown={(event) => {
        const bounds = event.currentTarget.getBoundingClientRect();
        const xRatio = (event.clientX - bounds.left) / bounds.width;
        const yRatio = (event.clientY - bounds.top) / bounds.height;
        const lat = 37.68 - yRatio * 0.26;
        const lng = 126.82 + xRatio * 0.42;

        holdTimerRef.current = window.setTimeout(() => {
          onMapMenuRequest({
            place: makeCoordinatePlace(lat, lng),
            x: Math.min(event.clientX - bounds.left, bounds.width - 16),
            y: Math.min(event.clientY - bounds.top, bounds.height - 16),
          });
        }, HOLD_MS);
      }}
      onPointerUp={() => {
        if (holdTimerRef.current !== null) {
          window.clearTimeout(holdTimerRef.current);
          holdTimerRef.current = null;
        }
      }}
      onPointerLeave={() => {
        if (holdTimerRef.current !== null) {
          window.clearTimeout(holdTimerRef.current);
          holdTimerRef.current = null;
        }
      }}
      role="presentation"
    >
      {markers.map((marker) => {
        const left = `${((marker.lng - 126.82) / 0.42) * 100}%`;
        const top = `${((37.68 - marker.lat) / 0.26) * 100}%`;
        return (
          <div
            key={marker.id}
            className={`mock-marker ${marker.id === origin?.id ? "origin" : "destination"}`}
            style={{ left, top }}
          >
            <span>{marker.id === origin?.id ? "출" : "도"}</span>
          </div>
        );
      })}

      {selectedVariant ? (
        <svg className="mock-route" viewBox="0 0 100 100" preserveAspectRatio="none">
          <polyline
            points={selectedVariant.route.path
              .map((point) => {
                const x = ((point.lng - 126.82) / 0.42) * 100;
                const y = ((37.68 - point.lat) / 0.26) * 100;
                return `${x},${y}`;
              })
              .join(" ")}
            fill="none"
            stroke="#0d5bd7"
            strokeWidth="1.2"
          />
        </svg>
      ) : null}
    </div>
  );
}
