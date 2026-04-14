import { addMinutes, diffMinutes, toDateTime } from "./date.js";
import type { DeadlineInput, DepartureVariant, TransitRoute } from "../types.js";

const bufferRules = {
  "여유": (duration: number) => Math.max(20, Math.round(duration * 0.25)),
  "보통": (duration: number) => Math.max(10, Math.round(duration * 0.15)),
  "빠듯": (duration: number) => Math.max(3, Math.round(duration * 0.05)),
} as const;

export function buildDepartureVariants(
  deadline: DeadlineInput,
  route: TransitRoute,
  now: Date = new Date(),
): DepartureVariant[] {
  const deadlineAt = toDateTime(deadline);

  return (Object.keys(bufferRules) as Array<keyof typeof bufferRules>).map((label) => {
    const bufferMinutes = bufferRules[label](route.durationMinutes);
    const arriveDate = addMinutes(deadlineAt, -bufferMinutes);
    const departDate = addMinutes(arriveDate, -route.durationMinutes);
    const remainingMinutesBeforeDeadline = diffMinutes(arriveDate, deadlineAt);

    let status: DepartureVariant["status"] = "ok";
    if (departDate.getTime() < now.getTime()) {
      status = label === "빠듯" ? "tight" : "impossible";
    }

    return {
      id: `${route.id}-${label}`,
      label,
      bufferMinutes,
      departAt: departDate.toISOString(),
      arriveAt: arriveDate.toISOString(),
      deadlineAt: deadlineAt.toISOString(),
      remainingMinutesBeforeDeadline,
      status,
      route,
    };
  });
}
