# ARCHITECTURE.md

코드 지도입니다. 코드를 고치거나 파일을 추가하기 전에 읽습니다. 코드와 이 문서가 다르면 코드가 맞고, 이 문서를 고칩니다.

## 폴더 구조

| 폴더 | 책임 |
|---|---|
| `app/` | 화면 (expo-router: 파일 하나 = 화면 하나, `_layout.tsx`는 공통 레이아웃, `camera.tsx`는 촬영 화면) |
| `assets/` | 앱 아이콘·스플래시 이미지·로고 |
| `components/` | 여러 화면이 함께 쓰는 컴포넌트 |
| `lib/ai/` | 사진 분석 호출(`analyzePhoto`), 프롬프트 파일, 출력 검사, mock |
| `lib/plan/` | 계획 생성(`buildPlan`), 규칙·문구 설정 파일, mock |
| `lib/db/` | 로컬 저장(SQLite) |
| `types/` | 데이터 계약 타입 |
| `server/` | API 키를 숨기는 중계 함수 |
| `samples/` | 테스트용 방 사진과 정답 JSON |

## 호출 관계

```
app/ (화면)
 ├─ camera.tsx ──→ expo-camera (권한, 촬영, 사진 미리보기)
 ├─ lib/ai/analyzePhoto(사진) ──→ server/ (중계 함수) ──→ VLM API
 │        └─ AnalysisResult
 ├─ lib/plan/buildPlan(AnalysisResult) ──→ CleanPlan
 └─ lib/db/ ──→ CleanSession 저장·조회
```

- 화면은 `lib/`의 함수만 부릅니다. VLM API, 중계 서버, SQLite를 화면에서 직접 부르지 않습니다.
- 사진은 중계 서버로 보내기 전에 `expo-image-manipulator`로 줄입니다.
- 화면에 보이는 문구는 모두 `lib/plan/`의 규칙·문구 설정 파일에서 가져옵니다.
- `app/camera.tsx`는 카메라 권한을 요청하고 촬영한 사진을 미리 보여줍니다. 사진 분석과 맞춤 계획 생성은 아직 촬영 화면에 연결되지 않았습니다.

## 데이터 계약

분업의 기준입니다. 타입은 `types/`에 있고, 바꾸려면 먼저 팀에 묻습니다.

### `AnalysisResult` — VLM이 돌려주는 분석 결과 (`types/analysis.ts`)

| 필드 | 뜻 | 값 (영어 키) |
|---|---|---|
| `area` | 사진 속 세부 구역 | 방 종류별 선택지 중 하나 (아래 표) |
| `categories` | 사진에 보이는 물건 종류 | `trash`(쓰레기) / `clothes`(옷) / `dishes`(식기) / `misc`(기타 물건) 중 보이는 것. 중복 없음, 빈 배열 허용 |
| `amount` | 물건의 양 | `low`(적음) / `medium`(보통) / `high`(많음) |

방 종류(`roomType`)는 사용자가 촬영 전에 고릅니다. 구역 선택지는 **임시 초안**이며 바뀔 수 있습니다.

| `roomType` | `area` 선택지 |
|---|---|
| `bedroom`(침실) | `bed`(침대 위) / `floor_by_bed`(침대 옆 바닥) / `desk`(책상 위) / `wardrobe_front`(옷장 앞) |
| `living_room`(거실) | `sofa`(소파 위) / `coffee_table`(거실 테이블 위) / `floor`(바닥) / `tv_area`(TV 주변) |
| `kitchen`(주방) | `sink`(싱크대) / `countertop`(조리대) / `dining_table`(식탁 위) / `floor`(바닥) |
| `workspace`(작업 공간) | `desk_surface`(책상 위) / `under_desk`(책상 아래) / `shelf`(선반) / `chair`(의자 위) |

- 선택지는 `types/analysis.ts`의 `as const` 배열 하나에서 타입·검사·VLM 출력 스키마를 모두 만듭니다. 앱과 중계 서버가 같은 파일을 씁니다.
- 앱 ↔ 중계 서버: `AnalyzeRequest { roomType, imageBase64 }` → `AnalyzeResponse` (`{ ok: true, result }` 또는 `{ ok: false, error: "invalid_input" | "analysis_failed" }`).
- VLM은 영어 키값만 돌려줍니다. 한국어 문구로 바꾸는 일은 앱이 설정 파일의 변환표로 합니다.
- 출력은 파싱한 뒤 정해진 키·선택지인지 검사하고, 벗어난 값은 버립니다.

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
- 오프라인이면 안내 문구를 보여줍니다. 문구는 설정 파일에 둡니다.
