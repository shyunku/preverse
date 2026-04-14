import { formatTime } from "../lib/date";
import type { DepartureVariant } from "../types";

type Props = {
  variant: DepartureVariant | null;
};

export function RouteTooltip({ variant }: Props) {
  if (!variant) {
    return null;
  }

  return (
    <div className="mobile-route-tooltip">
      <div className="mobile-route-tooltip-header">
        <strong>{variant.label}</strong>
        <span>{variant.route.summary}</span>
      </div>
      <div className="mobile-route-tooltip-times">
        <span>{formatTime(variant.departAt)} 출발</span>
        <span>{formatTime(variant.arriveAt)} 도착</span>
        <span>{variant.route.durationMinutes}분</span>
      </div>
      <div className="mobile-route-tooltip-steps">
        {variant.route.steps.slice(0, 3).map((step) => (
          <span key={step.id}>{step.title}</span>
        ))}
      </div>
    </div>
  );
}
