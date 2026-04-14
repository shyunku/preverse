import type { DeadlineInput } from "../types.js";

export function toDateTime(deadline: DeadlineInput): Date {
  return new Date(`${deadline.date}T${deadline.time}:00`);
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

export function diffMinutes(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / (60 * 1000));
}
