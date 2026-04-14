import type { Place, ReversePlanResponse } from "./types";

async function request<T>(input: string, init?: RequestInit): Promise<T> {
  const response = await fetch(input, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return (await response.json()) as T;
}

export function searchPlaces(query: string) {
  const params = new URLSearchParams({ q: query });
  return request<Place[]>(`/api/places?${params.toString()}`);
}

export function createReversePlan(payload: {
  origin: Place;
  destination: Place;
  deadline: { date: string; time: string; timezone: string };
}) {
  return request<ReversePlanResponse>("/api/reverse-plan", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
