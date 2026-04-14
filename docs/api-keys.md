# API Key 발급 및 과금 정책

기준일: 2026-04-14

이 프로젝트에서 사용하는 환경 변수는 아래 3개입니다.

- `VITE_KAKAO_MAP_API_KEY`
- `KAKAO_REST_API_KEY`
- `ODSAY_API_KEY`

## 한눈에 보기

| 환경 변수 | 발급처 | 용도 | 무료 여부 |
| --- | --- | --- | --- |
| `VITE_KAKAO_MAP_API_KEY` | Kakao Developers | 웹 지도 SDK 로드 | 무료 쿼터 있음, 초과 시 유료 |
| `KAKAO_REST_API_KEY` | Kakao Developers | 장소 검색/좌표 변환 등 Local REST API | 무료 쿼터 있음, 초과 시 유료 |
| `ODSAY_API_KEY` | ODsay LAB | 대중교통 길찾기/노선 데이터 | Basic 조건부 무료, 그 외 문의형 유료 |

중요:

- `VITE_KAKAO_MAP_API_KEY`와 `KAKAO_REST_API_KEY`는 서로 다른 서비스가 아니라 같은 Kakao Developers 앱에서 가져옵니다.
- 카카오는 앱을 만든 뒤 키를 확인하고, 각 키별 플랫폼 정보를 등록해야 정상 호출됩니다.
- ODsay는 회원가입 후 애플리케이션을 등록해야 API Key가 발급됩니다.

## 1. `VITE_KAKAO_MAP_API_KEY`

### 발급 방법

1. Kakao Developers에 로그인합니다.
2. `내 애플리케이션`에서 앱을 생성합니다.
3. 앱 관리 페이지에서 `앱 > 플랫폼 키`로 이동합니다.
4. `JavaScript 키`를 확인합니다.
5. 같은 화면에서 `JavaScript SDK 도메인`에 사용할 웹 도메인을 등록합니다.

이 프로젝트 기준 예시:

- 로컬 개발: `http://localhost:4801`
- 추가 개발 포트를 쓰는 경우: 해당 포트까지 별도로 등록
- 배포 후: 실제 서비스 도메인

주의:

- 키 값만 `.env`에 넣어도 도메인을 등록하지 않으면 브라우저에서 Kakao Maps JavaScript SDK 호출이 실패할 수 있습니다.

### 과금 정책

카카오 공식 쿼터 문서 기준:

- 지도 SDK(JavaScript) 무료 일간 쿼터: `300,000건/일`
- 추가 사용 요금: `0.1원/건`

보조 정보:

- 카카오 전체 API 무료 월간 쿼터는 `3,000,000건`입니다.
- 다만 추가 쿼터 사용 요금이 적용되는 API는 이 무료 월간 쿼터와 별도로 계산됩니다.
- 카카오는 요금 및 쿼터가 추후 변경될 수 있다고 명시합니다.

## 2. `KAKAO_REST_API_KEY`

### 발급 방법

1. Kakao Developers에 로그인합니다.
2. `내 애플리케이션`에서 앱을 생성하거나 기존 앱을 선택합니다.
3. 앱 관리 페이지에서 `앱 > 플랫폼 키`로 이동합니다.
4. `REST API 키`를 확인합니다.
5. 서버에서 호출할 경우 필요하면 `호출 허용 IP 주소`를 등록합니다.
6. Local API를 사용할 서버 환경에서 이 키를 `KAKAO_REST_API_KEY`로 설정합니다.

주의:

- REST API 키는 서버에서만 사용해야 합니다.
- 클라이언트 코드에 직접 노출하면 안 됩니다.
- 카카오 공식 문서도 REST API는 서비스 서버 환경에서 호출하는 방식을 기본으로 안내합니다.

### 과금 정책

이 프로젝트에서 주로 쓰는 Local API 기준:

- 키워드로 장소 검색 무료 일간 쿼터: `100,000건/일`
- 카테고리로 장소 검색 무료 일간 쿼터: `100,000건/일`
- 주소로 좌표 변환 무료 일간 쿼터: `100,000건/일`
- 좌표로 주소 변환 무료 일간 쿼터: `100,000건/일`

추가 사용 요금:

- 키워드로 장소 검색: `2원/건`
- 카테고리로 장소 검색: `2원/건`
- 주소로 좌표 변환: `0.5원/건`
- 좌표로 주소 변환: `0.5원/건`
- 좌표계 변환: `0.5원/건`
- 좌표로 행정구역정보 변환: `0.5원/건`

보조 정보:

- 카카오 전체 API 무료 월간 쿼터는 `3,000,000건`입니다.
- Local API의 추가 유료 사용분은 별도 정책으로 계산됩니다.
- 요금 및 쿼터는 변경될 수 있습니다.

## 3. `ODSAY_API_KEY`

### 발급 방법

1. ODsay LAB에 회원가입합니다.
2. 로그인 후 `애플리케이션 > 애플리케이션 등록` 메뉴로 이동합니다.
3. 애플리케이션 이름과 플랫폼 정보를 입력해 앱을 등록합니다.
4. `내 애플리케이션`에서 발급된 플랫폼별 API Key를 확인합니다.
5. 서버 환경에 `ODSAY_API_KEY`로 설정합니다.

주의:

- ODsay 가이드 기준으로 API 사용 전 회원가입과 애플리케이션 등록이 필수입니다.
- FAQ에서도 애플리케이션 등록 후 고유 Key를 발급받아야 API를 쓸 수 있다고 안내합니다.
- 플랫폼 상세값이 실제 호출 환경과 일치해야 한다고 FAQ에 명시돼 있습니다.

### 과금 정책

ODsay 공식 안내 기준:

- `Basic`
  - 대상: `개인, 학생, 5인 이하 스타트업`
  - 호출 한도: `1,000회/일`
  - 가격: `무료 / 6개월`
- `Standard`
  - 대상 제한 없음
  - 호출 한도: `100,000회/일`
  - 가격: `사용 문의`
- `Premium`
  - 대상 제한 없음
  - 호출 한도: `100,000회/일 초과`
  - 가격: `사용 문의`

보조 정보:

- Basic은 애플리케이션 등록만으로 바로 시작할 수 있다고 안내돼 있습니다.
- Standard/Premium은 별도 문의를 통해 이용합니다.
- 다국어 지원 범위도 서비스 유형에 따라 다릅니다.

## 이 프로젝트에 적용할 때 체크할 것

- `VITE_KAKAO_MAP_API_KEY`
  - 로컬/운영 도메인을 반드시 등록
- `KAKAO_REST_API_KEY`
  - 서버 전용으로 사용
  - 필요 시 호출 허용 IP 주소 등록
- `ODSAY_API_KEY`
  - MVP 테스트 호출량이 `1,000회/일`을 넘는지 먼저 계산
  - 팀 규모와 서비스 유형이 Basic 조건에 맞는지 먼저 확인

## 공식 문서

- Kakao App / 플랫폼 키: https://developers.kakao.com/docs/latest/en/app-setting/app
- Kakao JavaScript 시작하기: https://developers.kakao.com/docs/latest/ko/javascript/getting-started
- Kakao REST API 시작하기: https://developers.kakao.com/docs/latest/ko/rest-api/getting-started
- Kakao 쿼터/과금 정책: https://developers.kakao.com/docs/latest/ko/getting-started/quota
- ODsay 가이드: https://lab.odsay.com/guide/guide
- ODsay 서비스 정책: https://lab.odsay.com/doc/totalPolicy
- ODsay 서비스 유형/문의: https://lab.odsay.com/contact/contact
- ODsay FAQ: https://lab.odsay.com/community/faq
