import type { DeadlineInput } from "../types";

export function getDefaultDeadline(): DeadlineInput {
  const now = new Date();
  const plusTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);

  return {
    date: toDateInputValue(plusTwoHours),
    time: toTimeInputValue(plusTwoHours),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  };
}

export function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function toTimeInputValue(date: Date): string {
  const hours = `${date.getHours()}`.padStart(2, "0");
  const minutes = `${date.getMinutes()}`.padStart(2, "0");
  return `${hours}:${minutes}`;
}

export function formatTime(isoString: string): string {
  return new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit" }).format(
    new Date(isoString),
  );
}

export function formatDateTime(isoString: string): string {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(isoString));
}
