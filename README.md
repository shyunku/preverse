# preverse

도착 마감 시각을 기준으로 대중교통 출발 시각을 역산해 보여주는 지도 웹앱입니다.

구성:

- `apps/client`: React + Vite 프론트엔드
- `apps/server`: Express API 서버
- `PostgreSQL`: 조회 로그 저장
- `Redis`: 장소 검색/경로 계산 캐시
- `docker-compose.yml`: 전체 스택 실행

## 실행

```bash
Copy-Item .env.example .env
pnpm install
pnpm run docker:up
```

개발 모드:

```bash
docker compose up db cache
pnpm run dev:server
pnpm run dev:client
```

## 기본 포트

- Client: `4173` (`pnpm run docker:up`) / `5173` (`pnpm run dev:client`)
- Server API: `4000`
- PostgreSQL: `5432`
- Redis: `6379`

## API

- `GET /api/health`
- `GET /api/places?q=강남`
- `POST /api/reverse-plan`

## 환경 변수

- `VITE_KAKAO_MAP_API_KEY`
  - 클라이언트 Kakao Maps JavaScript SDK 로드용
- `KAKAO_REST_API_KEY`
  - 서버 장소 검색용 Kakao Local REST API 키
- `ODSAY_API_KEY`
  - 서버 대중교통 길찾기/노선 그래픽 조회용 ODsay API 키

## 현재 범위

- 실제 구현 범위: `대중교통`
- `자동차`, `도보`, `자전거`: `지원 예정`
- Kakao 지도 키가 없으면 데모 지도 기반으로 동작
- Kakao REST 키가 없으면 장소 검색은 서버 목업 데이터로 응답
- ODsay 키가 없거나 응답이 실패하면 대중교통 경로는 서버 목업 데이터로 응답

## 참고 문서

- Kakao Local REST API: https://developers.kakao.com/docs/latest/ko/local/dev-guide#search-by-keyword
- Kakao Maps JavaScript API: https://apis.map.kakao.com/web/documentation/
- ODsay 대중교통 길찾기: https://lab.odsay.com/guide/releaseReference
