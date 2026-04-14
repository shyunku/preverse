import { mockPlaces } from "../data/mockPlaces.js";
import type { Place } from "../types.js";

type KakaoKeywordSearchResponse = {
  documents: Array<{
    id: string;
    place_name: string;
    address_name: string;
    road_address_name: string;
    x: string;
    y: string;
  }>;
};

function searchMockPlaces(query: string): Place[] {
  const keyword = query.trim().toLowerCase();

  if (!keyword) {
    return mockPlaces.slice(0, 5);
  }

  return mockPlaces.filter((place) => {
    return (
      place.name.toLowerCase().includes(keyword) ||
      place.address.toLowerCase().includes(keyword)
    );
  });
}

export async function searchPlaces(query: string): Promise<Place[]> {
  const trimmed = query.trim();

  if (!trimmed) {
    return mockPlaces.slice(0, 5);
  }

  const apiKey = process.env.KAKAO_REST_API_KEY;
  if (!apiKey) {
    return searchMockPlaces(trimmed);
  }

  try {
    const url = new URL("https://dapi.kakao.com/v2/local/search/keyword.json");
    url.searchParams.set("query", trimmed);
    url.searchParams.set("size", "7");

    const response = await fetch(url, {
      headers: {
        Authorization: `KakaoAK ${apiKey}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Kakao Local API request failed: ${response.status}`);
    }

    const payload = (await response.json()) as KakaoKeywordSearchResponse;

    if (!payload.documents.length) {
      return searchMockPlaces(trimmed);
    }

    return payload.documents.map((document) => ({
      id: document.id,
      name: document.place_name,
      address: document.road_address_name || document.address_name,
      lat: Number(document.y),
      lng: Number(document.x),
      source: "kakao",
    }));
  } catch (error) {
    console.error("[kakao-local]", error);
    return searchMockPlaces(trimmed);
  }
}
