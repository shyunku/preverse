import { formatDateTime, formatTime } from "../lib/date";
import type { DepartureVariant } from "../types";

type Props = {
  variants: DepartureVariant[];
  selectedId: string | null;
  onSelect: (variant: DepartureVariant) => void;
};

const statusLabel: Record<DepartureVariant["status"], string> = {
  ok: "권장",
  tight: "이미 촉박",
  impossible: "출발 불가",
};

export function ResultCards({ variants, selectedId, onSelect }: Props) {
  if (variants.length === 0) {
    return (
      <div className="empty-card">
        <strong>경로 결과 없음</strong>
        <p>출발지, 도착지, 마감 시각을 설정하면 역산된 추천 경로가 표시됩니다.</p>
      </div>
    );
  }

  return (
    <div className="result-cards">
      {variants.map((variant) => (
        <button
          key={variant.id}
          type="button"
          className={`result-card ${selectedId === variant.id ? "is-selected" : ""}`}
          onClick={() => onSelect(variant)}
        >
          <div className="result-card-header">
            <div>
              <strong>{variant.label}</strong>
              <span>{variant.route.summary}</span>
            </div>
            <em className={`status status-${variant.status}`}>{statusLabel[variant.status]}</em>
          </div>
          <div className="time-band">
            <div>
              <small>출발</small>
              <strong>{formatTime(variant.departAt)}</strong>
            </div>
            <span className="arrow">→</span>
            <div>
              <small>도착</small>
              <strong>{formatTime(variant.arriveAt)}</strong>
            </div>
          </div>
          <div className="result-meta">
            <span>총 {variant.route.durationMinutes}분</span>
            <span>여유 {variant.remainingMinutesBeforeDeadline}분</span>
            <span>환승 {variant.route.transferCount}회</span>
            <span>요금 {variant.route.fare.toLocaleString()}원</span>
          </div>
          <div className="deadline-row">
            <small>마감 시각 {formatDateTime(variant.deadlineAt)}</small>
          </div>
        </button>
      ))}
    </div>
  );
}
