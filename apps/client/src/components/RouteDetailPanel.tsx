import { formatDateTime, formatTime } from "../lib/date";
import type { DepartureVariant } from "../types";

type Props = {
  variant: DepartureVariant | null;
};

const stepLabels = {
  walk: "도보",
  subway: "지하철",
  bus: "버스",
  transfer: "환승",
};

export function RouteDetailPanel({ variant }: Props) {
  if (!variant) {
    return (
      <aside className="detail-panel empty">
        <strong>경로 상세</strong>
        <p>추천안을 선택하면 세부 경로와 시간 정보가 표시됩니다.</p>
      </aside>
    );
  }

  return (
    <aside className="detail-panel">
      <div className="detail-header">
        <strong>{variant.label} 추천안</strong>
        <span>{variant.route.summary}</span>
      </div>
      <div className="detail-summary">
        <div>
          <small>추천 출발</small>
          <strong>{formatTime(variant.departAt)}</strong>
        </div>
        <div>
          <small>예상 도착</small>
          <strong>{formatTime(variant.arriveAt)}</strong>
        </div>
        <div>
          <small>도착 데드라인</small>
          <strong>{formatDateTime(variant.deadlineAt)}</strong>
        </div>
      </div>
      <div className="detail-pills">
        <span>총 {variant.route.durationMinutes}분</span>
        <span>도보 {variant.route.walkingMinutes}분</span>
        <span>환승 {variant.route.transferCount}회</span>
        <span>{variant.route.fare.toLocaleString()}원</span>
        <span>{variant.route.realtimeAdjusted ? "실시간 보정 반영" : "기본 추정"}</span>
      </div>
      <div className="detail-steps">
        {variant.route.steps.map((step) => (
          <div key={step.id} className="detail-step">
            <div className="step-badge">{stepLabels[step.type]}</div>
            <div>
              <strong>{step.title}</strong>
              <p>{step.detail}</p>
            </div>
            <span>{step.durationMinutes}분</span>
          </div>
        ))}
      </div>
    </aside>
  );
}
