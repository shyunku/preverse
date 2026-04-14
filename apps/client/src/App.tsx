import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createReversePlan, searchPlaces } from "./api";
import { DeadlinePicker } from "./components/DeadlinePicker";
import { MapSurface } from "./components/MapSurface";
import { PlaceField } from "./components/PlaceField";
import { ResultCards } from "./components/ResultCards";
import { RouteDetailPanel } from "./components/RouteDetailPanel";
import { RouteTooltip } from "./components/RouteTooltip";
import { TransportTabs } from "./components/TransportTabs";
import { useGeolocation } from "./hooks/useGeolocation";
import { useKakaoMapScript } from "./hooks/useKakaoMapScript";
import { getDefaultDeadline } from "./lib/date";
import type {
  AppNotice,
  DepartureVariant,
  ModeAvailability,
  Place,
  SearchField,
  TransportMode,
} from "./types";

const modeAvailability: Record<TransportMode, ModeAvailability> = {
  transit: "active",
  car: "unsupported",
  walk: "unsupported",
  bike: "unsupported",
};

type SuggestionState = Record<SearchField, Place[]>;
type MapMenuState = {
  place: Place;
  x: number;
  y: number;
} | null;

export function App() {
  const [activeMode, setActiveMode] = useState<TransportMode>("transit");
  const [origin, setOrigin] = useState<Place | null>(null);
  const [destination, setDestination] = useState<Place | null>(null);
  const [suggestions, setSuggestions] = useState<SuggestionState>({ origin: [], destination: [] });
  const [deadline, setDeadline] = useState(getDefaultDeadline());
  const [variants, setVariants] = useState<DepartureVariant[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [notice, setNotice] = useState<AppNotice>({
    type: "info",
    message: "출발지와 도착지를 정하면 바로 경로를 계산합니다.",
  });
  const [mapMenu, setMapMenu] = useState<MapMenuState>(null);
  const [menuPosition, setMenuPosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const mapCardRef = useRef<HTMLElement | null>(null);
  const mapMenuRef = useRef<HTMLDivElement | null>(null);
  const edgeTouchStartXRef = useRef<number | null>(null);
  const lastRequestKeyRef = useRef<string | null>(null);
  const geolocation = useGeolocation();
  const { status: mapScriptStatus } = useKakaoMapScript();

  useEffect(() => {
    if (!notice) {
      return;
    }

    const duration = notice.type === "error" ? 4200 : 2600;
    const timer = window.setTimeout(() => setNotice(null), duration);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (origin || geolocation.status !== "success") {
      return;
    }

    setOrigin(geolocation.place);
    setNotice({
      type: "info",
      message: "현재 위치를 출발지로 설정했습니다.",
    });
  }, [geolocation, origin]);

  useEffect(() => {
    const closeMenu = () => setMapMenu(null);
    window.addEventListener("click", closeMenu);
    window.addEventListener("scroll", closeMenu, true);
    window.addEventListener("resize", closeMenu);

    return () => {
      window.removeEventListener("click", closeMenu);
      window.removeEventListener("scroll", closeMenu, true);
      window.removeEventListener("resize", closeMenu);
    };
  }, []);

  useLayoutEffect(() => {
    if (!mapMenu || !mapCardRef.current || !mapMenuRef.current) {
      return;
    }

    const cardRect = mapCardRef.current.getBoundingClientRect();
    const menuRect = mapMenuRef.current.getBoundingClientRect();
    const margin = 12;

    const nextX = Math.min(
      Math.max(mapMenu.x, margin),
      Math.max(margin, cardRect.width - menuRect.width - margin),
    );
    const nextY = Math.min(
      Math.max(mapMenu.y, margin),
      Math.max(margin, cardRect.height - menuRect.height - margin),
    );

    setMenuPosition({ x: nextX, y: nextY });
  }, [mapMenu]);

  async function handleQueryChange(field: SearchField, query: string) {
    try {
      const results = await searchPlaces(query);
      setSuggestions((current) => ({ ...current, [field]: results }));
    } catch {
      setSuggestions((current) => ({ ...current, [field]: [] }));
      setNotice({ type: "error", message: "장소 검색 요청에 실패했습니다." });
    }
  }

  function handlePlaceSelect(field: SearchField, place: Place) {
    if (field === "origin") {
      setOrigin(place);
    } else {
      setDestination(place);
    }

    setMapMenu(null);
    setIsDrawerOpen(false);
    setSuggestions((current) => ({ ...current, [field]: [] }));
  }

  useEffect(() => {
    if (activeMode !== "transit") {
      return;
    }

    if (!origin || !destination) {
      return;
    }

    const requestKey = [origin.id, destination.id, deadline.date, deadline.time, activeMode].join(":");

    if (lastRequestKeyRef.current === requestKey) {
      return;
    }

    lastRequestKeyRef.current = requestKey;
    const timer = window.setTimeout(async () => {
      setNotice({
        type: "info",
        message: "변경된 조건으로 경로를 계산하는 중입니다.",
      });

      try {
        const response = await createReversePlan({
          origin,
          destination,
          deadline,
        });

        setVariants(response.variants);
        setSelectedVariantId((current) => {
          if (current && response.variants.some((variant) => variant.id === current)) {
            return current;
          }

          return response.variants[0]?.id ?? null;
        });
        setNotice({
          type: "info",
          message: response.cacheHit ? "캐시된 경로 결과를 반영했습니다." : "경로 결과를 다시 계산했습니다.",
        });
      } catch {
        setVariants([]);
        setSelectedVariantId(null);
        setNotice({ type: "error", message: "경로 계산 요청에 실패했습니다." });
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [activeMode, deadline.date, deadline.time, destination, origin]);

  const selectedVariant = useMemo(
    () => variants.find((variant) => variant.id === selectedVariantId) ?? null,
    [selectedVariantId, variants],
  );

  return (
    <div className="app-shell">
      {notice ? (
        <div className={`app-toast notice-${notice.type}`}>
          {notice.message}
        </div>
      ) : null}

      <button
        type="button"
        className={`mobile-settings-fab ${isDrawerOpen ? "is-hidden" : ""}`}
        onClick={() => setIsDrawerOpen(true)}
        aria-label="설정 열기"
      >
        설정
      </button>

      <div
        className="mobile-edge-swipe-zone"
        onTouchStart={(event) => {
          const touch = event.touches[0];
          edgeTouchStartXRef.current = touch?.clientX ?? null;
        }}
        onTouchMove={(event) => {
          const startX = edgeTouchStartXRef.current;
          const touch = event.touches[0];
          if (startX === null || !touch) {
            return;
          }

          if (startX <= 24 && touch.clientX - startX > 48) {
            setIsDrawerOpen(true);
            edgeTouchStartXRef.current = null;
          }
        }}
        onTouchEnd={() => {
          edgeTouchStartXRef.current = null;
        }}
      />

      <div
        className={`mobile-drawer-backdrop ${isDrawerOpen ? "is-open" : ""}`}
        onClick={() => setIsDrawerOpen(false)}
      />

      <section ref={mapCardRef} className="map-card full-bleed">
        <MapSurface
          origin={origin}
          destination={destination}
          selectedVariant={selectedVariant}
          scriptStatus={mapScriptStatus}
          onMapMenuRequest={setMapMenu}
        />

        {mapMenu ? (
          <div
            ref={mapMenuRef}
            className="map-context-menu"
            style={{
              left: `${menuPosition.x}px`,
              top: `${menuPosition.y}px`,
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="map-context-menu-header">
              <strong>{mapMenu.place.name}</strong>
              <span>{mapMenu.place.address}</span>
            </div>
            <button type="button" onClick={() => handlePlaceSelect("origin", mapMenu.place)}>
              출발지로 설정
            </button>
            <button type="button" onClick={() => handlePlaceSelect("destination", mapMenu.place)}>
              도착지로 설정
            </button>
          </div>
        ) : null}

        <RouteTooltip variant={selectedVariant} />
      </section>

      <section
        className={`control-panel desktop-floating mobile-drawer ${isDrawerOpen ? "is-open" : ""}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mobile-drawer-header">
          <strong>경로 설정</strong>
          <button type="button" onClick={() => setIsDrawerOpen(false)}>
            닫기
          </button>
        </div>

        <TransportTabs
          activeMode={activeMode}
          availability={modeAvailability}
          onSelect={(mode) => {
            setActiveMode(mode);
            if (modeAvailability[mode] === "unsupported") {
              setNotice({ type: "warning", message: `${modeLabel(mode)}은 아직 지원하지 않습니다.` });
            }
          }}
        />

        <div className="input-grid">
          <PlaceField
            field="origin"
            label="출발지"
            value={origin}
            suggestions={suggestions.origin}
            placeholder="출발지 검색"
            onQueryChange={handleQueryChange}
            onSelect={handlePlaceSelect}
          />
          <PlaceField
            field="destination"
            label="도착지"
            value={destination}
            suggestions={suggestions.destination}
            placeholder="도착지 검색"
            onQueryChange={handleQueryChange}
            onSelect={handlePlaceSelect}
          />
        </div>

        <div className="control-row">
          <DeadlinePicker value={deadline} onChange={setDeadline} />
          <div className="location-status-card">
            <div className="section-heading">
              <span>위치 상태</span>
              <small>지도 우클릭 또는 길게 눌러 위치 지정</small>
            </div>
            <strong>
              {geolocation.status === "success"
                ? "현재 위치 사용 가능"
                : geolocation.status === "loading"
                  ? "현재 위치 탐색 중"
                  : "수동 선택 필요"}
            </strong>
            {geolocation.status === "error" ? <span>{geolocation.message}</span> : null}
            <small>
              현재 상태: {origin ? `출발지 ${origin.name}` : "출발지 미설정"} /{" "}
              {destination ? `도착지 ${destination.name}` : "도착지 미설정"}
            </small>
          </div>
        </div>
      </section>

      <section className="bottom-sheet floating-results">
        <ResultCards
          variants={variants}
          selectedId={selectedVariantId}
          onSelect={(variant) => setSelectedVariantId(variant.id)}
        />
      </section>

      <RouteDetailPanel variant={selectedVariant} />
    </div>
  );
}

function modeLabel(mode: TransportMode): string {
  if (mode === "transit") return "대중교통";
  if (mode === "car") return "자동차";
  if (mode === "walk") return "도보";
  return "자전거";
}
