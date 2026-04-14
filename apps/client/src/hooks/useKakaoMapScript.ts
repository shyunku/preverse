import { useEffect, useState } from "react";

const SDK_ID = "kakao-map-sdk";

export function useKakaoMapScript() {
  const apiKey = import.meta.env.VITE_KAKAO_MAP_API_KEY;
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">(
    apiKey ? "loading" : "idle",
  );

  useEffect(() => {
    if (!apiKey) {
      return;
    }

    const existing = document.getElementById(SDK_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => setStatus("ready"));
      return;
    }

    const script = document.createElement("script");
    script.id = SDK_ID;
    script.async = true;
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${apiKey}&autoload=false`;
    script.onload = () => {
      const kakao = (window as Window &
        typeof globalThis & {
          kakao?: { maps?: { load?: (callback: () => void) => void } };
        }).kakao;

      if (!kakao?.maps?.load) {
        setStatus("error");
        return;
      }

      kakao.maps.load(() => setStatus("ready"));
    };
    script.onerror = () => setStatus("error");
    document.head.appendChild(script);
  }, [apiKey]);

  return { status };
}
