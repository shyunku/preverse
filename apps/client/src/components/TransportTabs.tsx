import type { ModeAvailability, TransportMode } from "../types";

const labels: Record<TransportMode, string> = {
  transit: "대중교통",
  car: "자동차",
  walk: "도보",
  bike: "자전거",
};

type Props = {
  activeMode: TransportMode;
  availability: Record<TransportMode, ModeAvailability>;
  onSelect: (mode: TransportMode) => void;
};

export function TransportTabs({ activeMode, availability, onSelect }: Props) {
  return (
    <div className="transport-tabs" role="tablist" aria-label="교통수단">
      {(Object.keys(labels) as TransportMode[]).map((mode) => {
        const unsupported = availability[mode] === "unsupported";
        return (
          <button
            key={mode}
            type="button"
            className={`transport-tab ${activeMode === mode ? "is-active" : ""}`}
            onClick={() => onSelect(mode)}
            aria-selected={activeMode === mode}
          >
            <span>{labels[mode]}</span>
            {unsupported ? <small>지원 예정</small> : null}
          </button>
        );
      })}
    </div>
  );
}
