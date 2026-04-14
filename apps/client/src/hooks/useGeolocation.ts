import { useEffect, useState } from "react";
import type { Place } from "../types";

type GeolocationState =
  | { status: "idle" | "loading" }
  | { status: "success"; place: Place }
  | { status: "error"; message: string };

export function useGeolocation() {
  const [state, setState] = useState<GeolocationState>({ status: "idle" });

  useEffect(() => {
    if (!("geolocation" in navigator)) {
      setState({ status: "error", message: "현재 브라우저는 위치 탐색을 지원하지 않습니다." });
      return;
    }

    setState({ status: "loading" });

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setState({
          status: "success",
          place: {
            id: "current-location",
            name: "현재 위치",
            address: "브라우저에서 탐색한 위치",
            lat: latitude,
            lng: longitude,
            source: "geolocation",
          },
        });
      },
      (error) => {
        setState({
          status: "error",
          message:
            error.code === error.PERMISSION_DENIED
              ? "위치 권한이 없어 현재 위치를 사용할 수 없습니다."
              : "현재 위치를 가져오지 못했습니다.",
        });
      },
      { enableHighAccuracy: true, timeout: 7000 },
    );
  }, []);

  return state;
}
