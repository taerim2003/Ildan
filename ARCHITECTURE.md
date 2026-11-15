# ARCHITECTURE.md

코드 지도입니다. 코드를 고치거나 파일을 추가하기 전에 읽습니다. 코드와 이 문서가 다르면 코드가 맞고, 이 문서를 고칩니다.

## 폴더 구조

| 폴더 | 책임 |
|---|---|
| `app/` | 화면 (expo-router: 파일 하나 = 화면 하나, `_layout.tsx`는 공통 레이아웃, `index.tsx`는 인트로·시작 화면, `camera.tsx`는 촬영 화면) |
| `assets/` | 앱 아이콘·스플래시 이미지·로고 |
| `components/` | 여러 화면이 함께 쓰는 컴포넌트 |
| `lib/ai/` | 사진 분석 호출(`analyzePhoto`), 프롬프트 파일, 출력 검사, mock |
| `lib/plan/` | 계획 생성(`buildPlan`), 규칙·문구 설정 파일, mock |
| `lib/db/` | 로컬 저장(`nickname.ts`: AsyncStorage 닉네임 저장, 이후 SQLite) |
| `types/` | 데이터 계약 타입 |
| `server/` | API 키를 숨기는 중계 함수 (Cloudflare Worker, 자체 `package.json`). `src/index.ts`: `POST /analyze` 입력 검사·응답, `src/vlm.ts`: VLM 호출(제공자를 바꿀 때 이 파일만 바꿈) |
| `samples/` | 테스트용 방 사진과 정답 JSON |

## 호출 관계

```
app/ (화면)
 ├─ index.tsx ──→ lib/db/nickname.ts (닉네임 읽기·저장)
 │        └─ lib/plan/homeCopy.ts (시작 화면 문구)
 │        └─ 시작 시 워드마크 3초 → 로고 3초 → 닉네임 설정 → 인사말·시작 버튼
 ├─ camera.tsx ──→ expo-camera (권한, 촬영, 사진 미리보기)
 │        └─ 이 사진으로 진행 → guide.tsx (현재 단계는 예시 데이터)
 ├─ guide.tsx ──→ 단계 진행 막대, 일시 정지·다시 시작
 ├─ lib/ai/analyzePhoto(사진) ──→ server/src/index.ts ──→ server/src/vlm.ts ──→ VLM API (지금: Gemini)
 │        └─ AnalysisResult          (lib/ai/validate.ts로 검사)   (lib/ai/prompt.ts 사용)
 ├─ lib/plan/buildPlan(AnalysisResult) ──→ CleanPlan
 └─ lib/db/ ──→ CleanSession 저장·조회
```

- 화면은 `lib/`의 함수만 부릅니다. VLM API, 중계 서버, SQLite를 화면에서 직접 부르지 않습니다.
- 사진은 중계 서버로 보내기 전에 `expo-image-manipulator`로 줄입니다.
- 화면에 보이는 문구는 모두 `lib/plan/`의 규칙·문구 설정 파일에서 가져옵니다.
- 시작 화면의 닉네임은 `lib/db/nickname.ts`에서 AsyncStorage로 읽고 저장합니다. 사용자가 설정한 값은 앱을 다시 열어도 유지됩니다.
- `app/camera.tsx`는 카메라 권한을 요청하고 촬영·미리보기를 제공합니다. 현재 사진은 `lib/ai/analyzePhoto`로 전달되지 않으며, `guide.tsx`는 예시 단계로 동작합니다.

## 데이터 계약

분업의 기준입니다. 타입은 `types/`에 있고, 바꾸려면 먼저 팀에 묻습니다.

### `AnalysisResult` — VLM이 돌려주는 분석 결과 (`types/analysis.ts`)

| 필드 | 뜻 | 값 |
|---|---|---|
| `area` | 사진 속 세부 구역 | 방 종류별 선택지 중 하나 (아래 표) |
| `objects` | 치워야 할 물체 목록 | `{ name, nameKo }`의 배열. `name`은 영어, `nameKo`는 화면에 보여줄 한국어 짧은 명사 (예: `{ "name": "poker chips", "nameKo": "포커 칩" }`). 종류당 하나, 개수는 받지 않음. 최대 20개, 이름 최대 40자, 빈 배열 허용 |
| `amount` | 물건의 양 | `low`(적음) / `medium`(보통) / `high`(많음) |

물체는 고정 선택지로 분류하지 않고 VLM이 이름을 자유롭게 붙입니다. 같은 "기타 물건"이라도 청소 방법이 다르기 때문입니다(예: 포커 칩은 버리지 않고 모아서 쌓음). 물체별 청소 방법은 아직 정하지 않았습니다.

방 종류(`roomType`)는 사용자가 촬영 전에 고릅니다. 구역 선택지는 **임시 초안**이며 바뀔 수 있습니다.

| `roomType` | `area` 선택지 |
|---|---|
| `bedroom`(침실) | `bed`(침대 위) / `floor_by_bed`(침대 옆 바닥) / `desk`(책상 위) / `wardrobe_front`(옷장 앞) |
| `living_room`(거실) | `sofa`(소파 위) / `coffee_table`(거실 테이블 위) / `floor`(바닥) / `tv_area`(TV 주변) |
| `kitchen`(주방) | `sink`(싱크대) / `countertop`(조리대) / `dining_table`(식탁 위) / `floor`(바닥) |
| `workspace`(작업 공간) | `desk_surface`(책상 위) / `under_desk`(책상 아래) / `shelf`(선반) / `chair`(의자 위) |

- 선택지는 `types/analysis.ts`의 `as const` 배열 하나에서 타입·검사·VLM 출력 스키마를 모두 만듭니다. 앱과 중계 서버가 같은 파일을 씁니다.
- 앱 ↔ 중계 서버: `AnalyzeRequest { roomType, imageBase64 }` → `AnalyzeResponse` (`{ ok: true, result }` 또는 `{ ok: false, error: "invalid_input" | "analysis_failed" }`).
- `area`, `amount`는 영어 키로 받고, 한국어 문구는 앱이 설정 파일의 변환표로 바꿉니다. 물체 이름만 예외로 VLM에게 한국어(`nameKo`)를 함께 받습니다.
- 출력은 파싱한 뒤 정해진 키·선택지인지 검사하고(`lib/ai/validate.ts`), 벗어난 값은 버립니다. 물체는 이름이 비었거나 40자를 넘으면 버리고, 영어 이름이 겹치면 하나만 남깁니다.

### `CleanPlan` / `Step` — 청소 계획

- `CleanPlan`: 난이도, 예상 시간, 단계(`Step`) 목록
- 계산 기준(카테고리 순서, 난이도·시간 계산표, 단계 템플릿 문구)은 코드가 아니라 `lib/plan/`의 규칙·문구 설정 파일에 있습니다.

### `CleanSession` — 로컬 DB에 저장하는 청소 기록

- 청소 전후 사진 경로, 완료한 단계, 소요 시간
- **완료율은 청결도 점수가 아니라, 제안한 단계 중 완료한 단계의 비율입니다.**

### 함수

| 함수 | 위치 | 입력 → 출력 |
|---|---|---|
| `analyzePhoto` | `lib/ai/` | 사진 → `AnalysisResult` |
| `buildPlan` | `lib/plan/` | `AnalysisResult` → `CleanPlan` |

두 함수 모두 가짜 데이터(mock)를 돌려주는 버전을 함께 둡니다. 화면 담당은 API 없이도 바로 화면 작업을 할 수 있습니다.

## 오류 처리

- 카메라 권한이 없으면 권한 안내를 보여주며, 촬영에 실패하면 다시 시도할 수 있게 합니다.
- 사진 분석이 실패하면 "구역 직접 선택" 화면으로 넘어갑니다. 분석이 안 돼도 청소 흐름은 끝까지 이어집니다.
- `analyzePhoto`는 실패하면 `AnalyzeError`를 던집니다. `reason`: `config`(서버 주소 미설정) / `image`(사진 읽기·축소 실패) / `network`(서버에 닿지 못함, 오프라인 포함) / `timeout`(20초 초과) / `server`(서버 실패 응답) / `invalid_result`(응답이 데이터 계약과 맞지 않음). 재시도는 하지 않고, 원본은 `console.error`로 남깁니다.
- 중계 서버 응답: 입력이 잘못되면 400 `invalid_input`(방 종류가 선택지 밖, 사진 없음, base64 2MB 초과). VLM 호출 실패·15초 초과·출력이 선택지를 벗어나면 502 `analysis_failed`. 키 미설정은 500 `analysis_failed`. 재시도는 하지 않습니다.
- 중계 서버는 사진과 VLM 응답 본문을 저장하거나 로그에 남기지 않습니다. 로그에는 오류 종류와 상태 코드만 남깁니다.
- 오프라인이면 안내 문구를 보여줍니다. 문구는 설정 파일에 둡니다.
