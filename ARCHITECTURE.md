# ARCHITECTURE.md

코드 지도입니다. 코드를 고치거나 파일을 추가하기 전에 읽습니다. 코드와 이 문서가 다르면 코드가 맞고, 이 문서를 고칩니다.

## 폴더 구조

| 폴더           | 책임                                                                                                                                                                                                                                         |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`         | 화면 (expo-router: `index.tsx` 인트로·닉네임·시작, `camera.tsx` 촬영·분석, `confirm.tsx` 구역 확인, `difficulty.tsx` 난이도, `guide.tsx` 단계 안내, `compare.tsx` 전후 비교, `result.tsx` 성취, `record.tsx` 기록, `records.tsx` 기록 목록)  |
| `assets/`      | 앱 아이콘·스플래시 이미지·로고·인트로 빗자루 애니메이션 이미지                                                                                                                                                                               |
| `components/`  | 여러 화면이 함께 쓰는 컴포넌트                                                                                                                                                                                                               |
| `lib/ai/`      | 사진 분석 호출(`analyzePhoto`), 프롬프트 파일, 출력 검사, mock, 요청 ID·늦은 응답 무시(`requestGuard.ts`)                                                                                                                                    |
| `lib/plan/`    | 계획 생성(`buildPlan.ts`), 규칙·문구 설정 파일(`rules.ts`: 행동별 미션 제목·기본 문구·순서·시간표·난이도·후속 안내 문구), 시작 화면 문구(`homeCopy.ts`), 분석 연결 화면 문구(`analysisCopy.ts`)                                              |
| `lib/session/` | 청소 진행 계산(`progress.ts`): 시작·완료/대상 제외/보류·일시정지·종료·완료율·활동 시간. 화면·저장과 무관한 순수 함수                                                                                                                         |
| `lib/db/`      | 로컬 저장. `nickname.ts`: 닉네임, `records.ts`: 청소 기록(AsyncStorage, 기록당 JSON 하나)과 확정 사진 보관(`expo-file-system`, 앱 문서 폴더 `photos/`)                                                                                       |
| `lib/dev/`     | 개발용 도구. `devLog.ts`: 테스트용 행동 로그(개발 모드에서만 콘솔에 `[devlog] {JSON}` 출력)                                                                                                                                                  |
| `types/`       | 데이터 계약 타입                                                                                                                                                                                                                             |
| `server/`      | API 키를 숨기는 중계 함수 (Cloudflare Worker, 자체 `package.json`). `src/index.ts`: `POST /analyze` 입력 검사·응답, `src/geminiProxy.ts`: 미국에 고정된 Durable Object에서 VLM 호출, `src/vlm.ts`: VLM 호출(제공자를 바꿀 때 이 파일만 바꿈) |
| `samples/`     | 테스트용 방 사진과 정답 JSON                                                                                                                                                                                                                 |

## 호출 관계

```
app/ (화면)
 ├─ index.tsx ──→ lib/db/nickname.ts (닉네임 읽기·저장)
 │        └─ lib/plan/homeCopy.ts (시작 화면 문구)
 │        └─ 시작 시 워드마크 3초 → 로고 3초 → 닉네임 설정 → 인사말·시작 버튼
 ├─ camera.tsx ──→ expo-camera (권한, 촬영, 사진 미리보기)
 │        └─ runGuarded(analyzePhoto) → confirm.tsx (분석 구역명 수정·확정)
 ├─ confirm.tsx ──→ buildPlan(confirmed_area_name) → confirmRecord → difficulty.tsx
 ├─ difficulty.tsx ──→ startSession → guide.tsx
 ├─ guide.tsx ──→ progress.ts (완료·보류·일시정지·종료), 미션 제목·물체별 이름과 안내, 후속 안내
 │        └─ 종료 → camera.tsx (청소 후 촬영) → compare.tsx → result.tsx → record.tsx
 ├─ records.tsx ──→ lib/db/records.ts (저장한 기록 목록)
 ├─ lib/ai/analyzePhoto(사진) ──→ server/src/index.ts ──→ GeminiProxy(Durable Object, 미국) ──→ server/src/vlm.ts ──→ VLM API (지금: Claude Sonnet 5.5)
 │        └─ AnalysisResult          (lib/ai/validate.ts로 검사)   (lib/ai/prompt.ts 사용)
 │        └─ lib/ai/requestGuard.runGuarded(...)로 감싸면 늦은 응답을 버림
 ├─ lib/plan/buildPlan(PlanInput) ──→ PlanSnapshot   (lib/plan/rules.ts 사용)
 ├─ lib/session/progress.ts ──→ CleanSession을 받아 새 CleanSession을 돌려줌
 └─ lib/db/records.ts ──→ 기록·사진·사용자 지정 기록 제목 저장·조회 (updateSession에 progress 함수를 넘겨 갱신)
```

- 화면은 `lib/`의 함수만 부릅니다. VLM API, 중계 서버, AsyncStorage·파일 시스템을 화면에서 직접 부르지 않습니다.
- 사진은 중계 서버로 보내기 전에 `expo-image-manipulator`로 줄입니다.
- 화면에 보이는 문구는 모두 `lib/plan/`의 규칙·문구 설정 파일에서 가져옵니다.
- 시작 화면의 닉네임은 `lib/db/nickname.ts`에서 AsyncStorage로 읽고 저장합니다. 사용자가 설정한 값은 앱을 다시 열어도 유지됩니다.
- `app/camera.tsx`는 사진 분석을 요청하고 늦은 응답은 `runGuarded`로 버립니다. 분석에 성공하면 `confirm.tsx`로 넘기며, 대상 없음은 `NoTargetRecord`로 저장하고 청소 세션으로 진행하지 않습니다. 청소 후 촬영은 같은 화면의 `mode=after` 경로로 비교 화면에 전달합니다.
- `confirm.tsx`는 구역명을 앞뒤 공백 제거 후 1~30자로 확인하고, `buildPlan`에 사용자가 확정한 이름을 넘깁니다. VLM 원래 이름과 확정한 이름을 모두 기록에 보존합니다.
- `difficulty.tsx`는 `PlanSnapshot`의 난이도와 예상 시간을 그대로 보여주고 `startSession`으로 진행을 시작합니다. `guide.tsx`는 `progress.ts` 함수를 통해 상태를 갱신하며, 계획의 미션 제목과 물체 이름·치우는 방법을 보여줍니다. 종료 화면에는 `rules.ts`의 조건부 후속 안내를 보여줍니다.
- `compare.tsx`, `result.tsx`, `record.tsx`, `records.tsx`는 청소 후 사진, 진행 함수가 계산한 완료율, 영구 기록을 표시합니다. 기록 제목은 날짜형 기본값을 제공하고, 사용자가 바꾼 제목은 세션 데이터 계약과 분리된 AsyncStorage 보조 키에 저장합니다.

## 데이터 계약

분업의 기준입니다. 노션 명세서 v0.3(MVP A·B·C, 2026-11-15)과 화면 명세 v0.4(2026-11-16)를 따릅니다. 타입은 `types/`에 있고, 바꾸려면 먼저 팀에 묻습니다. 필드 이름은 명세서 JSON과 같게 snake_case이고, 시각은 ISO 8601 문자열입니다.

### `AnalysisResult` — VLM이 돌려주는 분석 결과 (`types/analysis.ts`)

| 필드       | 값                                | 조건                                                                                                                                              |
| ---------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `status`   | `ok` / `no_target` / `unreadable` | ok: 정리 대상 1개 이상. no_target: 판독은 되나 대상 없음(제외 품목만 있어도 포함). unreadable: 어둡거나 흐려 판독 불가                            |
| `area`     | 한국어 구역명 또는 `null`         | ok·no_target은 1~30자(예: "책상 위"). unreadable은 null. 사용자가 확인 화면에서 고칠 수 있음                                                      |
| `severity` | `light` / `heavy` 또는 `null`     | 방 전체 정리 상태. heavy는 대상이 표면 대부분을 덮거나 여러 겹 쌓여 한 번에 치우기 버거운 상태. unreadable은 null. 사용자가 고르지 않고 자동 적용 |
| `targets`  | `Target[]`                        | ok는 1개 이상, 나머지는 빈 배열                                                                                                                   |

`Target` — 정리 대상 하나(개별 물건 또는 같은 세부 품목의 가까운 묶음)

| 필드            | 값                                                                                                                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `target_id`     | 응답 안에서 유일한 ID (`t1`, `t2` …)                                                                                                                                                                          |
| `category_code` | 세부 품목 코드 30종 (`A-1` 일반 쓰레기 … `H-4` 생활 잡화). 목록과 한국어 이름(`CATEGORY_NAMES`)은 `types/analysis.ts`                                                                                         |
| `quantity`      | `low` / `medium` / `high` (대상 묶음마다)                                                                                                                                                                     |
| `contents`      | `{ liquid, food }` 각각 `visible` / `not_visible` / `unknown`                                                                                                                                                 |
| `bbox`          | 방향 보정 원본 사진 기준 정규화 좌표 `[x1, y1, x2, y2]`(0~1) 또는 `null`                                                                                                                                      |
| `name`          | 화면에 보여줄 짧은 한국어 이름(20자 이내, 예: "바나나", "포커 칩"). 틀리면 품목 이름으로 대체                                                                                                                 |
| `action`        | `discard`(쓰레기봉투) / `discard_food`(음식물) / `recycle`(분리배출) / `to_sink`(개수대로) / `to_laundry`(빨래통으로) / `put_away`(제자리·수납) / `gather`(한곳에 모아 쌓기) / `straighten`(그 자리에서 정돈) |
| `destination`   | 옮길 곳의 짧은 한국어 이름(20자 이내, 예: "책장") 또는 `null`                                                                                                                                                 |
| `instruction`   | 이 물체를 치우는 방법, 해요체 한 문장(40자 이내) 또는 `null`(검사 실패 → 앱이 `action`별 기본 문구 사용)                                                                                                      |

- 코드 `A-5`(액체류)·`C-2`(세탁물)는 파생 안내, `I-1`(대형 가구·가전)은 제외 품목이라 VLM이 출력하지 않습니다.
- 사용자는 촬영 전에 방 종류나 구역을 고르지 않습니다. 사진만 보내고 VLM이 구역명을 붙입니다.
- 앱 ↔ 중계 서버: `AnalyzeRequest { imageBase64 }` → `AnalyzeResponse` (`{ ok: true, result }` 또는 `{ ok: false, error: "invalid_input" | "analysis_failed" }`). unreadable도 `ok: true`로 옵니다.
- 프롬프트는 명세서 A v0.3 원문에 방 상태(`severity`)와 물체별 치우는 방법(`name`·`action`·`destination`·`instruction`)을 더한 초안이며, 버전은 `PROMPT_VERSION`(`lib/ai/prompt.ts`, 지금 `A-photo-v0.4-draft`)입니다. 기록에 함께 저장합니다. **명세서에 없는 확장**(2026-11-16 결정)이라 노션 명세 반영이 필요합니다.
- 출력 검사(`lib/ai/validate.ts`): 필수 키·코드·선택지(`severity`·`action` 포함), `target_id` 중복, status와 targets의 일관성을 확인하고 하나라도 틀리면 응답 전체를 무효로 봅니다. 무효 응답을 no_target으로 바꾸지 않습니다. bbox만 틀리면 그 대상의 bbox를 null로, `name`·`destination`·`instruction`만 틀리면(빈 값·길이 초과·여러 줄) 그 값만 대체하거나 null로 둡니다.
- VLM은 Claude Sonnet 5.5입니다(`server/src/vlm.ts`). 프롬프트(`lib/ai/prompt.ts` 원문)는 `system`에 두고 프롬프트 캐시를 걸며, 사진은 `messages`로 보냅니다. 출력은 구조화 출력(JSON 스키마)으로 고정하고, 생각(thinking)은 끄고(`between_tools`) 노력 수준은 `low`입니다. 안전 분류기가 거절하면 서버 측 대체 모델(`fallbacks: "default"`)로 다시 실행됩니다. Claude는 bbox를 처음부터 0~1로 돌려줍니다(제공자를 바꾸면 좌표 단위를 다시 확인합니다).

### `PlanSnapshot` / `CoreStep` — 청소 계획 (`types/plan.ts`)

- `buildPlan(PlanInput)` → `PlanSnapshot`. 입력은 `session_id`, `confirmed_area_name`(표시용), `severity`, `targets`, `analysis_request_id`.
- `PlanSnapshot`: `plan_id`, `rules_version`, `core_steps`(기본 미션, 고정 순서), `optional_tasks`(후속 안내 후보), `difficulty`, `estimated_minutes_min`/`max`. A-05에서 보여준 계획을 B가 그대로 실행하며 시작 후 바꾸지 않습니다.
- `CoreStep`: `step_id`(고정), `category_code`(묶음 첫 대상의 코드, 참고용), `action`, `target_ids`, `title`(미션 제목, 예: "개수대로 옮기기"), `items`(물체별 `{target_id, name, instruction}`), `instruction`(물체가 하나면 그 문장, 여럿이면 행동별 기본 문구).
- `OptionalTask`: 일반 쓰레기 배출 / 분리수거 / 음식물 배출 / 설거지 / 폐의약품 처리 / 빨래 / 미룬 분리배출(heavy). 물체의 원래 `action`으로 만들고(폐의약품은 `F-3`), 청소를 마친 화면에서 "해당한다면" 조건부 안내만 하며 완료율·시간에 넣지 않습니다. 문구는 `rules.ts`의 `OPTIONAL_TASK_COPY`.
- 미션 제목·기본 문구·순서·시간과 난이도 규칙은 코드가 아니라 `lib/plan/rules.ts`에 둡니다. 물체별 문장은 VLM이 줍니다.
- **시간·난이도 수치는 가정값 `draft-1`입니다** (`rules_version`에 기록). B의 UT 결과로 바꿉니다. 시간 = 대상마다 원래 `action` × `quantity`의 [최소, 최대]초 합, 난이도는 예상 시간 범위의 가운데 값으로 10분 이하 `easy` / 30분 이하 `normal` / 초과 `hard`, heavy면 한 단계 올립니다.
- 미션 생성(light): 같은 `action`끼리 묶고, `put_away`·`gather`는 `destination`까지 같아야 한 미션입니다. 순서는 버리기 → 음식물 → 분리배출 → 개수대 → 빨래 → 제자리 → 모으기 → 정돈. 내용물 확인(`A-5`)·세탁물(`C-2`) 미션은 따로 만들지 않고 물체별 문장에서 안내합니다.
- 미션 생성(heavy): 버릴 것(`discard`·`discard_food`·`recycle`)은 "보이는 쓰레기를 큰 봉투 하나에 담기" 하나로, 정리할 것(`put_away`·`gather`·`straighten`)은 "남은 물건은 한곳에 모아 두기" 하나로 묶어 미션을 최대 4개로 줄입니다. 합친 미션의 물체 문구는 짧은 공통 문구를 씁니다.
- 같은 입력이면 같은 계획(`plan_id` = `plan-<analysis_request_id>`)입니다.

### `CleanSession` / `NoTargetRecord` — 기기에 저장하는 기록 (`types/session.ts`)

- 공통(A-04 확정 시): `record_id`, `before_photo_uri`, `photo_width`/`height`, `ai_area_name`, `confirmed_area_name`, `captured_at`, `confirmed_at`, `analysis_request_id`, `prompt_version`.
- `NoTargetRecord`: 정리 대상 없음 기록. 청소 세션이 아니라 계획·타이머·결과로 넘어가지 않습니다.
- `CleanSession`: 위에 더해 `plan_snapshot`, `state`(ready / in_progress / paused / finished), `started_at`(최초 1회), `current_step_id`, `step_states`(pending / completed / excluded / deferred), `activity_intervals`, `active_elapsed_seconds`, `finish_type`(completed / finished_early / no_applicable_steps), `finished_at`, 기본 미션 집계(`original`·`excluded`·`effective`·`completed_core_step_count`, `completed`·`excluded`·`deferred_step_ids` — 종료 때 확정), `completion_rate`, `c_stage`(after_photo / comparison / result / closed — C 진행 복구 위치), 청소 후 사진(`after_photo_uri`, `after_captured_at`, `after_photo_status` pending / captured / skipped), `result_saved_at`(최초 저장 시각 고정).
- **완료율 = 완료한 기본 미션 ÷ 유효 기본 미션(원본 − 대상 제외) × 100.** 보류는 분모에 남습니다. 전부 대상 제외면 null. 청결도 점수가 아닙니다.
- 활동 시간은 화면 잠금·앱 전환 중에도 쌓이고, 명시적 일시정지와 기본 종료에서만 멈춥니다.

### 함수

| 함수                                                                                                       | 위치                      | 입력 → 출력                                                             |
| ---------------------------------------------------------------------------------------------------------- | ------------------------- | ----------------------------------------------------------------------- |
| `analyzePhoto`                                                                                             | `lib/ai/`                 | 사진 URI → `AnalysisResult`                                             |
| `buildPlan`                                                                                                | `lib/plan/buildPlan.ts`   | `PlanInput` → `{ ok: true, plan }` 또는 `{ ok: false, error }`          |
| `runGuarded`                                                                                               | `lib/ai/requestGuard.ts`  | 분석 작업 → 현재 요청이면 결과, 이후 다른 요청·취소가 있었으면 `stale`  |
| `startSession` / `applyStepAction` / `pauseSession` / `resumeSession` / `resumeDeferred` / `finishSession` | `lib/session/progress.ts` | `CleanSession` → 새 `CleanSession`                                      |
| `countSteps` / `completionRate` / `displayCompletionRate` / `activeSeconds`                                | `lib/session/progress.ts` | 집계·완료율·활동 초                                                     |
| `confirmRecord` / `updateSession` / `getRecord` / `keepPhoto`                                              | `lib/db/records.ts`       | 구역 확정 저장(사진 보관 + 기록) / 세션 갱신 / 조회 / 청소 후 사진 보관 |

`analyzePhoto`는 `EXPO_PUBLIC_USE_MOCK_AI=1`이면 가짜 결과(명세서 성공 예시)를 돌려줍니다. 화면 담당은 API 없이도 바로 화면 작업을 할 수 있습니다.

## 오류 처리

- 카메라 권한이 없으면 권한 안내를 보여주며, 촬영에 실패하면 다시 시도할 수 있게 합니다.
- **사진 분석이 실패하면 같은 사진으로 재시도하거나 다시 촬영합니다.** 분석에 성공한 뒤에만 청소를 진행합니다. 판독 불가(`unreadable`)는 재촬영을 안내합니다.
- 분석 대기 제한은 **15초**입니다(요청 시작부터 응답 검증까지). 시간 초과·재촬영·취소 뒤에 도착한 이전 응답은 무시합니다.
- `analyzePhoto`는 실패하면 `AnalyzeError`를 던집니다. `reason`: `config`(서버 주소 미설정) / `image`(사진 읽기·축소 실패) / `network`(서버에 닿지 못함, 오프라인 포함) / `timeout`(15초 초과) / `server`(서버 실패 응답) / `invalid_result`(응답이 데이터 계약과 맞지 않음). 재시도는 화면이 사용자 선택으로 하고, 원본은 `console.error`로 남깁니다.
- 중계 서버 응답: 입력이 잘못되면 400 `invalid_input`(사진 없음, base64 2MB 초과). VLM 호출 실패·15초 초과·출력이 데이터 계약과 맞지 않으면 502 `analysis_failed`. 키 미설정은 500 `analysis_failed`. 재시도는 하지 않습니다.
- 중계 서버는 사진과 VLM 응답 본문을 저장하거나 로그에 남기지 않습니다. 로그에는 오류 종류와 상태 코드만 남깁니다.
- VLM API는 일부 지역(예: 홍콩)에서 막혀 있을 수 있습니다(Gemini에서 "User location is not supported"(400) 확인). Worker는 사용자와 가까운 데이터센터(홍콩일 수 있음)에서 실행되므로, VLM 호출은 `jurisdiction("us")`로 미국 안에 고정한 Durable Object(`GeminiProxy`, 이름은 Gemini 시절 그대로)에서 합니다. Durable Object 저장소는 쓰지 않습니다. 처음 만들어질 때 한 번은 10초 넘게 걸릴 수 있습니다. 로컬 개발 서버는 `jurisdiction`을 지원하지 않아 지역 고정 없이 실행합니다.
- Claude 응답이 `end_turn`이 아니면(거절 `refusal`, 길이 초과 `max_tokens` 등) 502 `analysis_failed`입니다. SDK 자동 재시도는 끄고(`maxRetries: 0`) 15초 제한을 둡니다.
- 오프라인이면 안내 문구를 보여줍니다. 문구는 설정 파일에 둡니다.
- `buildPlan` 오류: `no_applicable_targets`(적용할 대상 없음 → 미시작 안내, 재생성 반복 금지) / `invalid_input`(대상 ID 중복·알 수 없는 행동) / `rules_error`(규칙 설정 누락). 임의 시간·미션을 만들지 않습니다.
- 진행 함수는 조건이 맞지 않는 입력(연속 클릭, 이미 처리한 미션, 이미 시작·종료한 세션)이면 세션을 그대로 돌려줍니다.
- `records.ts`: 구역 확정은 사진 보관과 기록 저장이 모두 성공해야 완료입니다. 기록 저장이 실패하면 복사한 사진을 지우고 `RecordSaveError`를 던집니다. 같은 `record_id`는 덮어써서 중복 기록을 만들지 않습니다.
