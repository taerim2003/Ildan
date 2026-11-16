# ARCHITECTURE.md

코드 지도입니다. 코드를 고치거나 파일을 추가하기 전에 읽습니다. 코드와 이 문서가 다르면 코드가 맞고, 이 문서를 고칩니다.

## 폴더 구조

| 폴더 | 책임 |
|---|---|
| `app/` | 화면 (expo-router: 파일 하나 = 화면 하나, `_layout.tsx`는 공통 레이아웃, `index.tsx`는 인트로·시작 화면, `camera.tsx`는 촬영, `confirm.tsx`·`difficulty.tsx`는 확인·준비, `guide.tsx`는 진행, `compare.tsx`·`result.tsx`·`record.tsx`·`records.tsx`는 비교·성취·기록) |
| `assets/` | 앱 아이콘·스플래시 이미지·로고 |
| `components/` | 여러 화면이 함께 쓰는 컴포넌트 |
| `lib/ai/` | 사진 분석 호출(`analyzePhoto`), 프롬프트 파일, 출력 검사, mock |
| `lib/plan/` | 계획 생성(`buildPlan`), 규칙·문구 설정 파일, mock |
| `lib/db/` | 로컬 저장(`nickname.ts`: 닉네임, `sessions.ts`: 청소 기록과 보관 사진) |
| `types/` | 분석 데이터 계약과 `CleanSession` 저장 타입 |
| `server/` | API 키를 숨기는 중계 함수 (Cloudflare Worker, 자체 `package.json`). `src/index.ts`: `POST /analyze` 입력 검사·응답, `src/vlm.ts`: VLM 호출(제공자를 바꿀 때 이 파일만 바꿈) |
| `samples/` | 테스트용 방 사진과 정답 JSON |

## 호출 관계

```
app/ (화면)
 ├─ index.tsx ──→ lib/db/nickname.ts (닉네임 읽기·저장)
 │        └─ lib/plan/homeCopy.ts (시작 화면 문구)
 │        └─ 시작 시 워드마크 3초 → 캐릭터 전진·빗자루질에 맞춘 심볼 단계적 생성 → 아래 워드마크 재등장 → 닉네임 설정
 ├─ camera.tsx ──→ expo-camera (권한, 촬영, 사진 미리보기)
 │        └─ 분석 요청 → lib/ai/analyzePhoto(사진) → confirm.tsx → difficulty.tsx
 ├─ lib/ai/analyzePhoto(사진) ──→ server/src/index.ts ──→ server/src/vlm.ts ──→ Gemini
 │        └─ AnalysisResult (lib/ai/validate.ts로 검사, lib/ai/prompt.ts 사용)
 ├─ lib/plan/buildPlan(AnalysisResult) ──→ 최대 4개 CleaningStep
 └─ guide.tsx ──→ 분석 구역·단계 표시, 완료·건너뛰기·일시 정지, 완료 단계 수 기록
          └─ 청소 후 camera.tsx → compare.tsx → result.tsx
                                      └─ lib/db/sessions.ts → AsyncStorage + 문서 보관함
                                      └─ record.tsx → ViewShot → 사진 보관함/이미지 다운로드
                                      └─ records.tsx → 저장한 기록 목록
```

- 화면은 `lib/`의 함수만 부릅니다. VLM API, 중계 서버, SQLite를 화면에서 직접 부르지 않습니다.
- 사진은 중계 서버로 보내기 전에 `expo-image-manipulator`로 줄입니다.
- 화면에 보이는 문구는 모두 `lib/plan/`의 규칙·문구 설정 파일에서 가져옵니다.
- 시작 화면의 닉네임은 `lib/db/nickname.ts`에서 AsyncStorage로 읽고 저장합니다. 사용자가 설정한 값은 앱을 다시 열어도 유지됩니다.
- `app/camera.tsx`는 촬영 사진을 `lib/ai/analyzePhoto`에 전달합니다. 분석 결과는 `lib/plan/buildPlan`에서 최대 4개 작은 행동 단계로 바꾸고, `confirm.tsx`와 `difficulty.tsx`에서 구역과 예상 난이도를 확인한 뒤 `guide.tsx`에서 진행합니다. 청소 후 사진은 `compare.tsx`, `result.tsx`로 전달합니다. 사용자가 기록을 저장하면 `lib/db/sessions.ts`가 사진을 축소해 앱 문서 보관함에 복사하고, 메타데이터와 사진 URI를 AsyncStorage에 최대 30건(웹 8건) 저장합니다. `record.tsx`는 `react-native-view-shot`으로 기록 카드를 PNG로 만들어 모바일 사진 보관함이나 웹 파일로 저장합니다. `records.tsx`는 저장한 기록 목록을 보여줍니다.

## 데이터 계약

분업의 기준입니다. 타입은 `types/`에 있고, 바꾸려면 먼저 팀에 묻습니다.

### `AnalysisResult` — VLM이 돌려주는 분석 결과 (`types/analysis.ts`)

| 필드 | 뜻 | 값 |
|---|---|---|
| `area` | 사진 속 세부 구역 | `types/analysis.ts`의 고정 키. 한국어 이름은 앱의 문구 설정에서 표시 |
| `objects` | 치울 물체 목록 | `{ name, nameKo, category }` 배열. 물체 종류당 하나, 최대 20개, 빈 배열 허용 |
| `amount` | 물건의 양 | `low`(적음) / `medium`(보통) / `high`(많음) |

- 구역 키(`area`)는 `bed`, `floor`, `desk`, `wardrobe`, `sofa`, `table`, `sink`, `counter`, `shelf`, `chair`, `entryway`, `bathroom`, `other` 중 하나입니다.
- 물체 종류(`category`)는 `trash`, `recycling`, `dishware`, `laundry`, `belongings`, `hazard` 중 하나입니다. 모르는 물건·중요한 물건은 버리지 않는 `belongings`로, 위험한 물건은 `hazard`로 분류합니다.
- 앱 ↔ 중계 서버: `AnalyzeRequest { imageBase64 }` → `AnalyzeResponse` (`{ ok: true, result }` 또는 `{ ok: false, error: "invalid_input" | "analysis_failed" }`).
- 출력은 파싱한 뒤 필수 필드와 허용된 `category`인지 검사합니다(`lib/ai/validate.ts`). 잘못된 물체 항목은 버리고, 영어 이름이 중복되면 하나만 남깁니다.

### `CleaningPlan` / `CleaningStep` — 청소 계획

- `CleaningPlan`: 사진 속 구역, 분석된 물체, 최대 4개의 `CleaningStep` 목록
- `buildPlan`은 분석된 물체를 쓰레기·재활용품, 식기, 빨래, 보관 물건 순으로 묶습니다. 각 단계에 구체적인 지침과 안전한 행동 약속을 넣습니다.
- 모델은 눈에 보이는 물체와 분류만 반환하고, 청소 행동은 `lib/plan/buildPlan.ts`의 안전 규칙으로 만듭니다.

### `CleanSession` — 기기에 저장하는 청소 기록 (`types/cleanSession.ts`)

- 청소 전후 사진 경로, 구역, 완료한 단계, 전체 단계 수, 소요 시간
- 사진은 앱 문서 보관함에 복사하고, 기록 목록·단계 요약은 AsyncStorage에 저장합니다. 사용자가 바꾼 청소로그 제목은 세션 ID별 AsyncStorage 보조 키에 저장합니다. 기록 이미지는 사용자가 저장을 눌렀을 때만 기기 사진 보관함에 추가합니다.
- **완료율은 청결도 점수가 아니라, 제안한 단계 중 완료한 단계의 비율입니다.**

### 함수

| 함수 | 위치 | 입력 → 출력 |
|---|---|---|
| `analyzePhoto` | `lib/ai/` | 사진 → `AnalysisResult` |
| `buildPlan` | `lib/plan/` | `AnalysisResult` → `CleaningPlan` |

두 함수 모두 가짜 데이터(mock)를 돌려주는 버전을 함께 둡니다. 화면 담당은 API 없이도 바로 화면 작업을 할 수 있습니다.

## 오류 처리

- 카메라 권한이 없으면 권한 안내를 보여주며, 촬영에 실패하면 다시 시도할 수 있게 합니다.
- 사진 분석이 실패하면 미리보기 화면에 원인별 안내를 표시하고 같은 사진으로 다시 시도할 수 있습니다. 성공한 뒤에만 맞춤 단계 화면으로 이동합니다.
- `analyzePhoto`는 실패하면 `AnalyzeError`를 던집니다. `reason`: `config`(서버 주소 미설정) / `image`(사진 읽기·축소 실패) / `network`(서버에 닿지 못함, 오프라인 포함) / `timeout`(20초 초과) / `server`(서버 실패 응답) / `invalid_result`(응답이 데이터 계약과 맞지 않음). 재시도는 하지 않고, 원본은 `console.error`로 남깁니다.
- 중계 서버 응답: 입력이 잘못되면 400 `invalid_input`(사진 없음, base64 2MB 초과). VLM 호출 실패·15초 초과·출력이 데이터 계약을 벗어나면 502 `analysis_failed`. 키 미설정은 500 `analysis_failed`. 재시도는 하지 않습니다.
- 중계 서버는 사진과 VLM 응답 본문을 저장하거나 로그에 남기지 않습니다. 로그에는 오류 종류와 상태 코드만 남깁니다.
- 오프라인이면 안내 문구를 보여줍니다. 문구는 설정 파일에 둡니다.
