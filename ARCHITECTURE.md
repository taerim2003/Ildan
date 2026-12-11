# ARCHITECTURE.md

코드 지도입니다. 코드를 고치거나 파일을 추가하기 전에 읽습니다. 코드와 이 문서가 다르면 코드가 맞고, 이 문서를 고칩니다.

## 폴더 구조

| 폴더 | 책임 |
|---|---|
| `app/` | 화면 (expo-router: `index.tsx` 인트로·닉네임·시작, `camera.tsx` 촬영·분석, `confirm.tsx` 구역 확인, `difficulty.tsx` 난이도, `guide.tsx` 단계 안내, `compare.tsx` 전후 비교, `result.tsx` 성취, `record.tsx` 기록, `records.tsx` 기록 목록) |
| `assets/` | 앱 아이콘·스플래시 이미지·로고·인트로 빗자루 애니메이션 이미지 |
| `components/` | 여러 화면이 함께 쓰는 컴포넌트. `StepHighlight.tsx`: 안내 사진의 물체 스포트라이트·이름표, 전후 비교 사진의 테두리 표시. cover·contain 좌표 지원 |
| `components/ProgressRing.tsx` | 결과·기록 화면의 원형 달성률. 달성률만큼만 채워지는 원(반원 두 개를 돌려서 그림, 네이티브 모듈 없음) |
| `components/AnimatedMascot.tsx`, `lib/ui/mascot.ts` | 온보딩과 분리한 선명화 쓱싹이 6개 포즈의 공통 소스·선로딩·반복 움직임. 실제 이미지 로딩 후 화면에 포커스가 있을 때 움직이고 화면을 떠날 때 정지·초기화 |
| `lib/ui/useMascotImageReady.ts` | 캐릭터 이미지의 실제 로드·실패·4초 대기 제한을 관리하는 표시 전용 훅. 이미지와 화면 내용을 함께 노출하고 이전 화면의 늦은 이벤트는 무시 |
| `components/AppViewport.tsx`, `components/AppModal.tsx` | 안전 영역 안에 390×844 화면을 같은 배율로 맞추는 공통 틀·화면 크기 훅. 모달에도 같은 비율 적용 |
| `components/Typography.tsx` | 모든 화면·바운딩 박스의 공통 글자(`AppText`)·입력창(`AppTextInput`). 응원 제목의 같은 굵기, 공백 단위 자동 줄바꿈, 칸보다 긴 단어만 측정해 크기 조절. 입력값은 변환하지 않음 |
| `lib/ui/` | 공통 화면 기준 크기·색상과 비율 계산(`viewport.ts`), 사진 좌표 변환·바운딩 박스 옆 응원 위치·이름표 위치(`stepHighlightGeometry.ts`), 안내·비교에 쓰는 대상 박스 수집·중복 제거(`sessionHighlights.ts`) |
| `lib/ui/typography.ts` | 모든 글자·입력창의 공통 산세리프 글꼴과 응원 제목 굵기(700) |
| `lib/ui/textLayout.ts` | 표시용 개행 정리·단어/이모지 보호·긴 단어 크기 조절 계산. 원문·저장값을 바꾸지 않음 |
| `DEPLOYMENT.md` | 공동 작업자를 위한 최종 웹 배포 명령·반영 목록·화면 확인 항목 |
| `biome.json`, `package.json`의 `lint` 스크립트 | 고정 Biome 2.6.8로 앱·공통 코드·타입·서버 소스의 린트를 검사. `ArchiveText`는 실제 Text 래퍼로 등록하며 임시 작업 폴더는 검사 대상에서 제외 |
| `scripts/check-text-layout.cjs` | 공통 글자 배치·띄어쓰기·긴 단어 조절·읽기 보조·입력 이벤트 회귀 검사 (`node scripts/check-text-layout.cjs`) |
| `global.css`, `global.d.ts` | 웹 루트 크기·브라우저의 글자 자동 확대 보정과 CSS 가져오기의 TypeScript 선언 |
| `lib/ai/` | 사진 분석 호출(`analyzePhoto`), 프롬프트 파일, 출력 검사, mock, 요청 ID·늦은 응답 무시(`requestGuard.ts`) |
| `lib/plan/` | 계획 생성(`buildPlan.ts`), 규칙·문구 설정 파일(`rules.ts`: 행동별 미션 제목·기본 문구·순서·시간표·난이도·후속 안내 문구), 시작 화면 문구(`homeCopy.ts`), 분석 연결 화면 문구(`analysisCopy.ts`) |
| `lib/session/` | 청소 진행 계산(`progress.ts`): 시작·완료/대상 제외/보류·일시정지·종료·완료율·활동 시간, 부분 완료 재개·사진 없이 기록 종료. `additionalCleaning.ts`: 추가 청소 조건·잔여 단계 예산·향후 API 요청 컨텍스트. 화면·저장과 무관한 함수 |
| `lib/db/` | 로컬 저장. `nickname.ts`: 닉네임, `records.ts`: 청소 기록(AsyncStorage, 기록당 JSON 하나)·기록 목록·제목과 확정 사진 보관(`expo-file-system`, 앱 문서 폴더 `photos/`. 웹은 문서 폴더가 없어 긴 변 1024px로 줄인 JPEG data URL을 기록에 함께 저장). `recordAfterPhoto.ts`: 카메라·사진첩 공통 후사진 추가·교체 검증과 저장 실패 정리 |
| `lib/notifications/` | 매일 저녁 8시 청소 알림. `dailyReminder.ts`: 알림 허락 요청·매일 20:00 로컬 알림 하나 예약(`expo-notifications`, 웹은 아무것도 안 함). 문구는 `lib/plan/reminderCopy.ts`. `app.json`에 `expo-notifications` 플러그인, 패키지 이름 `com.ildan.ssukssak`, EAS 프로젝트 ID(소유자 `ildan`)가 있음 |
| `lib/dev/` | 개발용 도구. `devLog.ts`: 테스트용 행동 로그(개발 모드에서만 콘솔에 `[devlog] {JSON}` 출력) |
| `types/` | 데이터 계약 타입 |
| `server/` | API 키를 숨기는 중계 함수 (Cloudflare Worker, 자체 `package.json`). `src/index.ts`: `POST /analyze` IP당 요청 수 제한·CORS·입력 검사·응답, `src/geminiProxy.ts`: 미국에 고정된 Durable Object에서 하루 분석 횟수를 세고 VLM 호출, `src/vlm.ts`: VLM 호출(제공자를 바꿀 때 이 파일만 바꿈) |
| `samples/` | 테스트용 방 사진과 정답 JSON |
| `eas.json` | EAS Build 설정. `preview` 프로필은 안드로이드 설치 파일(APK)을 만듦 |
| `wrangler.web.toml` | 웹 앱(Expo 웹 빌드 `dist/`)을 Cloudflare에 정적 사이트로 배포하는 설정. 분석 서버와 별개 |

## 호출 관계

```
app/ (화면)
 ├─ 모든 화면·StepHighlight.tsx ──→ components/Typography.tsx → lib/ui/typography.ts·textLayout.ts (공통 글꼴·굵기·공백 단위 줄바꿈)
 ├─ index.tsx ──→ 인트로 전용 캐릭터·기존 v2 cheer 이미지 (온보딩 이미지는 공통 선명화 소스에서 분리해 고정)
 ├─ guide.tsx ──→ lib/ui/mascot.ts·useMascotImageReady.ts (단계별 응원·완료의 선명화 캐릭터 소스와 실제 로드 후 완료 화면 동시 표시)
 ├─ difficulty.tsx·compare.tsx ──→ components/AnimatedMascot.tsx → lib/ui/mascot.ts·useMascotImageReady.ts (실제 로드 후 움직임 시작, 시작 전 화면에는 준비 완료 통지)
 ├─ _layout.tsx ──→ lib/ui/mascot.ts의 preloadMascots (온보딩 렌더링을 대기시키지 않고 HQ 포즈 6종을 백그라운드 선로딩)
 ├─ _layout.tsx ──→ components/AppViewport.tsx → lib/ui/viewport.ts (공통 비율·안전 영역)
 │        └─ camera.tsx·guide.tsx·record.tsx는 useAppViewport로 공통 화면 크기 사용
 │        └─ 모달은 components/AppModal.tsx로 같은 비율 적용
 ├─ index.tsx ──→ lib/db/nickname.ts (닉네임 읽기·저장)
 │        └─ lib/plan/homeCopy.ts (시작 화면 문구)
 │        └─ lib/notifications/dailyReminder.ts (처음 온보딩을 마치면 알림 허락 요청·매일 20:00 알림 예약)
 │        └─ 시작 시 워드마크 3초 → 로고 3초 → 닉네임 설정 → 인사말·시작 버튼
 ├─ camera.tsx ──→ expo-camera (권한, 촬영, 사진 미리보기)
 │        └─ runGuarded(analyzePhoto) → confirm.tsx (분석 구역명 수정·확정)
 │        └─ 기록의 사진 추가·변경 선택 창에서 카메라로 진입(returnTo=record) → 미리보기 확인 시 saveRecordAfterPhoto → keepPhoto·updateSession으로 후사진만 보관하고 원래 출처의 record.tsx로 복귀. 이 경로는 분석 API·비교·결과 화면을 다시 실행하지 않음
 ├─ confirm.tsx ──→ buildPlan(confirmed_area_name) → confirmRecord → difficulty.tsx
 ├─ difficulty.tsx ──→ startSession → guide.tsx
 │        └─ 청소 전 사진 아래 연두 카드에 구역명·새 손 흔드는 쓱싹이, 흰 미션 카드에 실제 core_steps.length 숫자 원과 응원 문구를 표시. 추가/선택 미션은 세지 않으며 ‘총 N단계’ 문구 없이 시작 전에 안내. 화면 높이 안에서 카드·시작 버튼 공간을 먼저 확보하고 사진을 남은 높이에 contain으로 맞춰 스크롤 없이 표시
 ├─ guide.tsx ──→ progress.ts (완료, 보류, 일시정지, 종료, 남은 단계 재개), 미션 제목과 할 일
 │        └─ 단계 표시 글자는 지금 몇 번째 미션인지(예: 1/1단계), 막대는 완료한 미션만 셈
 │        └─ 완료 화면은 일부 완료/전체 완료를 구분. 상단은 ‘C/T단계 완료’로 완료 상태만 표시. 일부 완료는 ‘🏠 메인 화면으로’ 아래 ‘🧹 남은 N단계 이어하기’를 세로로 배치하고 하단에 작은 ‘🔖 오늘의 기록’ 링크 표시. 이어하기는 기존 pending/deferred 미션만 resumeUnfinishedSession으로 재개
 │        └─ 전체 완료는 초록 ‘🏠 메인 화면으로’와 같은 크기의 파스텔 노랑 ‘🔖 오늘의 기록’을 세로 배치. 둘 다 기존 세션을 closeCompletedSession으로 저장한 후 각각 홈/같은 세션의 record.tsx(source=completion)로 이동. 이 화면에는 직접 촬영 링크가 없으며 기록 카드에서 촬영/사진첩으로 추가
 │        └─ additionalCleaning.ts: 현재 목표 100% 완료 && 세션 누적 완료 < 6 && AI가 검증한 잔여 작업 있음일 때만 추가 제안. 현 API는 잔여 작업 여부를 주지 않아 false TODO로 숨김. 이 제안과 별개로, 전체 완료했고 extra_steps(track2에만 있음)가 남았으면 맨 위에 ‘조금 더 해볼까요?’를 표시하고 addExtraStep으로 미션을 하나씩 꺼내 다시 진행
 │        └─ 하나도 완료하지 않고 끝나면 기존 응원 문구·캐릭터, 문구 아래의 노란색 감사 배지(‘오늘도 접속해줘서 고마워요’), ‘처음으로’ 버튼으로 마무리함. finishSession에서 기록을 닫고(c_stage closed, result_saved_at null) 청소 후 촬영과 결과 카드로 이어지지 않음
 │        └─ 일시정지 후 ‘여기서 마무리하기’로 종료하면 추가 청소 제안을 숨김. pausedFinish 매개변수로 새로고침 후에도 유지. 기존 미완료 단계 이어하기는 가능하며, 직접 이어하기를 선택하면 이 매개변수를 해제
 │        └─ components/StepHighlight.tsx (지금 미션 물체들의 bbox를 사진 위에 스포트라이트로 표시. bbox가 없는 물체는 생략)
 │        └─ lib/ui/stepHighlightGeometry.ts (하이라이트와 응원이 같은 사진 좌표 사용. 응원 후 다음 미션 표시)
 │        └─ 일부·전체 완료의 메인/기록 버튼 → closeCompletedSession. 사진 없이도 closed + result_saved_at을 저장해 기록을 남기고 각각 홈/현재 세션의 기록 카드로 이동. Guide 완료 화면에서 직접 촬영으로 이동하지 않으며 기록 카드에서 사진 추가를 선택. result.tsx는 완료 0개의 결과 저장을 차단
 ├─ compare.tsx ──→ lib/ui/sessionHighlights.ts (안내된 구역 수집)·components/StepHighlight.tsx (청소 전 사진·확대 사진 테두리)
 ├─ records.tsx ──→ lib/db/records.ts (기록 목록: 미션을 하나라도 완료한 기록. 마지막 저장 전에 앱을 닫았어도 보이고, 0% 기록과 저장하지 않고 닫은 기록은 숨김)
 │        └─ 화면 복귀 시 기록·제목·즐겨찾기를 다시 조회해 추가한 후사진을 반영. 초기 달만 한 번 설정하고 선택한 달·날짜·보기 방식은 유지
 │        └─ 달력·카드·즐겨찾기는 같은 목록 카드를 사용. 후사진이 없으면 왼쪽 청소 전 사진·오른쪽 완료 미션 목록과 달성률·완료 단계 수를 표시하며 긴 목록에 맞춰 높이가 늘어남. 후사진이 있으면 기존 전후 사진 좌우 구성과 하단 통계를 유지
 ├─ result.tsx, record.tsx ──→ components/ProgressRing.tsx (원형 달성률). record.tsx의 제목은 입력을 벗어날 때(blur) 저장
 │        └─ record.tsx는 후사진이 없으면 청소 전 사진 오른쪽에 완료 미션만 배치. 후사진이 있으면 전후 사진을 좌우에, 완료 미션은 아래에 표시. 카드 하단 같은 위치에 흰 배경·연두색 테두리의 📷 ‘청소 후 사진 추가하기’/‘청소 후 사진 변경하기’ 버튼 표시
 │        └─ 사진 추가·변경 → 공통 AppModal에서 카메라/사진첩 선택. 사진첩은 expo-image-picker의 시스템 선택기로 이미지 1장 선택 → saveRecordAfterPhoto → 현재 기록·레이아웃 갱신. 취소·실패는 기존 사진 유지
 ├─ lib/ai/analyzePhoto(사진) ──→ server/src/index.ts ──→ GeminiProxy(Durable Object, 미국) ──→ server/src/vlm.ts ──→ VLM API (지금: Claude Sonnet 5.5)
 │        └─ AnalysisResult          (lib/ai/validate.ts로 검사)   (lib/ai/prompt.ts 사용)
 │        └─ lib/ai/requestGuard.runGuarded(...)로 감싸면 늦은 응답을 버림
 ├─ lib/plan/buildPlan(PlanInput) ──→ PlanSnapshot   (lib/plan/rules.ts 사용)
 ├─ lib/session/progress.ts ──→ CleanSession을 받아 새 CleanSession을 돌려줌
 └─ lib/db/records.ts ──→ 기록·사진·사용자 지정 제목 저장·조회 (updateSession에 progress 함수를 넘겨 갱신)
```

- 화면은 `lib/`의 함수만 부릅니다. VLM API, 중계 서버, AsyncStorage·파일 시스템을 화면에서 직접 부르지 않습니다.
- 사진은 중계 서버로 보내기 전에 `expo-image-manipulator`로 줄입니다.
- 화면에 보이는 문구는 모두 `lib/plan/`의 규칙·문구 설정 파일에서 가져옵니다.
- 시작 화면의 닉네임은 `lib/db/nickname.ts`에서 AsyncStorage로 읽고 저장합니다. 사용자가 설정한 값은 앱을 다시 열어도 유지됩니다.
- `app/camera.tsx`는 카메라 권한과 촬영·미리보기를 제공하고, 분석은 `runGuarded(analyzePhoto)`로 실행합니다. 결과는 구역 확인 화면으로 이어지며, 청소 후 촬영도 같은 화면에서 처리합니다.
- `confirm.tsx`에서 사용자가 구역명을 확인·수정한 뒤 계획을 만들고 기록을 저장합니다. `difficulty.tsx`는 저장된 기본 미션 수를 두 트랙 모두 숫자 원과 ‘단계’ 단위로 표시합니다. 1개이면 ‘딱 한 걸음만 함께해요!’, 여러 개이면 ‘한 단계씩 차근차근 함께해요!’로 안내하며 난이도·예상 시간·기존 시작 처리는 유지합니다. 문구는 photoFlowCopy.ts, 작은 캐릭터는 공통 AnimatedMascot의 wave 포즈를 사용합니다.
- `guide.tsx`는 계획의 미션을 보여주고 `progress.ts`로 완료·건너뛰기·보류·일시정지·미완료 재개를 처리합니다. 완료 화면에서 바로 종료·기록하거나 선택 촬영부터 비교·결과·기록 화면으로 이어지며, 기록 목록은 `records.tsx`에서 조회합니다.

## 데이터 계약

분업의 기준입니다. 노션 명세서 v0.3(MVP A·B·C, 2026-11-15)과 화면 명세 v0.4(2026-11-16)를 따릅니다. 타입은 `types/`에 있고, 바꾸려면 먼저 팀에 묻습니다. 필드 이름은 명세서 JSON과 같게 snake_case이고, 시각은 ISO 8601 문자열입니다.

### 완료 화면과 추가 청소 연동 준비

- `getAdditionalCleaningState`는 기존 `countSteps`로 completedSteps·totalSteps(대상 제외를 뺀 유효 단계)·totalCompletedSteps·remainingSteps·isGoalComplete를 계산합니다. 추가 제안은 현재 목표 전부 완료, 세션 누적 완료 6개 미만, hasRemainingTasks가 모두 참인 양의 완료 세션에서만 가능하며, 일시정지 후 마무리한 경우에도 숨깁니다. 의지 레벨·안내 트랙은 이 조건에 쓰지 않습니다.
- 완료 0개는 기존 응원·감사·처음으로/무기록 정책을 유지합니다. 1개 이상 일부 완료는 수행 수를 축하하고 남은 미션을 재개할 수 있습니다. 재개는 완료·제외·사진·계획·최초 시작 시각·누적 시간을 보존하고 종료 요약만 초기화하며 활동 구간을 한 번 엽니다. 전체 완료는 완료 축하 문구를 표시합니다.
- 일부·전체 완료의 ‘🏠 메인 화면으로’는 사진 없이 기록을 확정하고 홈으로 돌아갑니다. ‘🔖 오늘의 기록’은 같은 저장 처리를 기다린 뒤 현재 세션 ID의 기록 카드로 바로 이동합니다. 전체 완료의 두 버튼은 동일한 잠금·크기·글자 줄 높이를 사용하며 기록 버튼만 파스텔 노랑입니다. 일부 완료는 메인·이어하기 버튼 아래에 작은 기록 링크를 둡니다. 완료 1개 이상에서만 저장 시각을 남기므로 기존 아카이브에 보이며, 새 기록 ID를 만들지 않습니다. Guide 완료 화면에 직접 촬영 링크는 없으며 사진 추가는 기록 카드 안에서 카메라/사진첩을 선택합니다. 재개·저장 실패 시 화면에 오류를 표시하며 이동하지 않습니다.
- 후사진 없는 기록 상세는 ‘청소 전 사진 + 오늘 해낸 일’의 좌우 구성으로 빈 사진 자리를 대신합니다. 완료 목록은 step_states가 completed인 기존 미션만 표시하며 보류·제외는 넣지 않습니다. 후사진이 있으면 기존 전후 사진 좌우 구성과 하단 완료 목록을 사용합니다. 긴 목록은 카드/외부 화면 높이에 맞춰 자연스럽게 늘어나며 항목을 잘라내지 않습니다.
- 기록 상세는 완료가 1개 이상인 finished 세션에서 카드 하단 같은 위치에 후사진이 없으면 ‘청소 후 사진 추가하기’, 있으면 ‘청소 후 사진 변경하기’를 노출합니다. 두 경우 모두 흰 배경·연두색 테두리·둥근 모서리·카메라 아이콘을 사용하며 같은 선택 창에서 ‘카메라로 촬영하기’ 또는 ‘사진첩에서 선택하기’를 고릅니다. 카메라는 returnTo=record·recordSource=archive/completion을 전달하며 취소 시 원래 기록으로 돌아갑니다. 사진첩은 시스템 선택기를 버튼 동작에서 바로 호출하고 이미지 1장만 선택하며 임의로 잘라내지 않습니다. 선택 취소는 기록을 변경하지 않습니다.
- 카메라 미리보기의 ‘사진 저장하기’와 사진첩 선택 완료는 공통 saveRecordAfterPhoto를 사용합니다. 기존 세션과 최신 저장 상태를 검증하고 after_photo_uri·after_captured_at·after_photo_status만 변경합니다. 최초 사진·계획·단계 상태·시간·c_stage·result_saved_at은 그대로 두며 새 기록을 만들지 않습니다. 선택·저장 중 중복 입력을 막고 실패하면 오류를 표시한 뒤 재시도할 수 있습니다. 기존 camera → compare → result 모듈과 기록 출처가 아닌 후사진 경로도 유지합니다.
- 기록의 후사진은 keepPhoto의 unique 옵션으로 UUID가 붙은 새 파일에 보관한 뒤 기록 URI를 저장합니다. 저장이 성공한 뒤에만 이전 후사진을 정리하며 청소 전 사진은 삭제하지 않습니다. 복사·기록 저장이 실패하면 새 파일만 정리하고 기존 후사진을 보존합니다. 새 URI로 이미지 캐시를 갱신하고, 기록 상세는 저장 결과로 즉시 갱신하며 목록은 복귀 시 재조회합니다. 웹은 기존 data URL 저장을 사용하고 앱 재실행 후에도 같은 기록의 변경 사진을 읽습니다. 기존 keepPhoto의 기본 동작과 저장 필드는 바꾸지 않습니다.
- 후사진 업로드·교체 API는 현재 없으며 기기 로컬 저장으로 동작합니다. 향후 서버 동기화가 필요하면 recordAfterPhoto.ts의 TODO(photo-replacement-api)에서 기존 기록 식별자를 기준으로 후사진만 교체하는 API 계약을 합의해 연결합니다. 현재 분석 API나 백엔드 파일은 수정하지 않습니다.
- 사진첩 선택은 사용자가 승인한 Expo SDK 58 호환 의존성 expo-image-picker(~58.0.10)를 사용합니다. app.json의 권한 설정이나 기존 저장 필드는 변경하지 않습니다. 카메라와 갤러리 선택을 모두 실제 기기에서 검증해야 합니다.
- `getAdditionalCleaningAvailability`는 `hasRemainingTasks: false`인 명시적 TODO입니다. `extra_steps`나 `optional_tasks`가 있다고 유효 잔여 작업으로 간주하지 않습니다. 기존 일반 후속 안내 배지는 새 완료 화면에서 제거합니다. ‘조금 더 해볼까요?’ 버튼은 이 제안과 별개로, 전체 완료했고 `extra_steps`가 남았을 때 표시합니다(일시정지 후 마무리하면 숨김). 6단계 기준은 쓰지 않습니다.
- `prepareAdditionalCleaningRequest`는 `sessionId`, `beforePhotoUri`, `completedTaskIds`, `completedTasks`, `remainingCandidates`, `totalCompletedSteps`, `requestAdditionalCleaning: true`, `maxAdditionalSteps: min(2, 6 - totalCompletedSteps)`를 준비합니다. 현재 API에 전송하지 않으며 `/analyze` 계약·백엔드·저장 필드는 그대로입니다. URI의 전송 형식은 추후 API 계약에 맞춰 변환해야 합니다.
- `TODO(additional-cleaning-api)`는 위 모듈과 `guide.tsx`의 추가 요청 핸들러입니다. 백엔드에서 검증한 잔여 작업 여부와 **새로운** 지시·고유 ID·대상 정보를 받아 연결해야 합니다. 중복/이미 완료한 작업과 잔여 예산을 검증하고, 추가 묶음별 목표 경계와 세션 누적 수행 수의 복구 방식을 합의해야 합니다. 현재 버튼은 실제 환경에서 숨겨져 있고 새 지시를 생성하거나 기존 지시를 반복하지 않습니다.

### `AnalysisResult` — VLM이 돌려주는 분석 결과 (`types/analysis.ts`)

| 필드 | 값 | 조건 |
|---|---|---|
| `status` | `ok` / `no_target` / `unreadable` | ok: 정리 대상 1개 이상. no_target: 판독은 되나 대상 없음(제외 품목만 있어도 포함). unreadable: 어둡거나 흐려 판독 불가 |
| `area` | 한국어 구역명 또는 `null` | ok·no_target은 1~30자(예: "책상 위"). unreadable은 null. 사용자가 확인 화면에서 고칠 수 있음 |
| `severity` | `light` / `heavy` 또는 `null` | 방 전체 정리 상태. heavy는 대상이 표면 대부분을 덮거나 여러 겹 쌓여 한 번에 치우기 버거운 상태. unreadable은 null. 사용자가 고르지 않고 자동 적용. 청소 레벨과 함께 트랙을 정하며, 쓰레기 종류 분리에는 영향을 주지 않음 |
| `targets` | `Target[]` | ok는 1개 이상, 나머지는 빈 배열 |

`Target` — 정리 대상 하나(개별 물건 또는 같은 세부 품목의 가까운 묶음)

| 필드 | 값 |
|---|---|
| `target_id` | 응답 안에서 유일한 ID (`t1`, `t2` …) |
| `category_code` | 세부 품목 코드 30종 (`A-1` 일반 쓰레기 … `H-4` 생활 잡화). 목록과 한국어 이름(`CATEGORY_NAMES`)은 `types/analysis.ts` |
| `quantity` | `low` / `medium` / `high` (대상 묶음마다) |
| `contents` | `{ liquid, food }` 각각 `visible` / `not_visible` / `unknown` |
| `bbox` | 방향 보정 원본 사진 기준 정규화 좌표 `[x1, y1, x2, y2]`(0~1) 또는 `null` |
| `name` | 화면에 보여줄 짧은 한국어 이름(20자 이내, 예: "바나나", "포커 칩"). 틀리면 품목 이름으로 대체 |
| `action` | `discard`(쓰레기봉투) / `discard_food`(음식물) / `recycle`(분리배출) / `to_sink`(설거지할 식기: 개수대가 보이면 설거지, 아니면 설거지통에) / `to_laundry`(빨래통으로) / `put_away`(원래 두는 곳이나 수납 공간으로) / `gather`(한곳에 모아 쌓기) / `straighten`(그 자리에서 정돈) |
| `destination` | 옮길 곳의 짧은 한국어 이름(20자 이내) 또는 `null`. ① 사진에 실제로 보이는 알맞은 곳(예: "펜꽂이") ② 어디나 있는 다섯 곳(쓰레기봉투, 음식물 봉투, 분리배출함, 개수대, 빨래통)만 쓰고, 그 외(보이지 않는 서랍·선반·책장 등)는 `null` |
| `instruction` | 이 물체를 치우는 방법, 해요체 한 문장(80자 이내) 또는 `null`(검사 실패 → 앱이 `action`별 기본 문구 사용). `destination`이 `null`이면 장소 이름 없이 지금 있는 자리(책상 위, 바닥 등)에서 치우는 행동만 씀. 물체 이름으로 시작하지 않고(이름은 화면에 따로 보임), 하나뿐인 물건에 "모아"를 쓰지 않음. 갈 곳이 안 보이면 "원래 두는 곳", 놓는 방법이 집마다 다르면 "~하거나 ~해요"(예: "개서 수납하거나 옷걸이에 걸어요"). 옷(`C-1`), 약(`F-3`), 화장품(`F-1`, 보이는 정리함이 없을 때 "화장품 바구니가 있다면 거기에 모으고, 없으면 원래 두는 곳에 놓아요")은 고정 문구 |
| `impact` | `high` / `medium` / `low` | 치웠을 때 사진이 얼마나 달라 보이는지(크기만으로 정하지 않음). track2가 미션을 고를 때 씀. 값이 없거나 틀리면 `medium` |

- 코드 `A-5`(액체류)·`C-2`(세탁물)는 파생 안내, `I-1`(대형 가구·가전)은 제외 품목이라 VLM이 출력하지 않습니다.
- 사용자는 촬영 전에 방 종류나 구역을 고르지 않습니다. 사진만 보내고 VLM이 구역명을 붙입니다.
- 앱 ↔ 중계 서버: `AnalyzeRequest { imageBase64 }` → `AnalyzeResponse` (`{ ok: true, result }` 또는 `{ ok: false, error: "invalid_input" | "analysis_failed" }`). unreadable도 `ok: true`로 옵니다.
- 프롬프트는 명세서 A v0.3 원문에 방 상태(`severity`)와 물체별 치우는 방법(`name`·`action`·`destination`·`instruction`)을 더한 초안이며, 버전은 `PROMPT_VERSION`(`lib/ai/prompt.ts`, 지금 `A-photo-v0.4-draft.21`)입니다. draft.12부터 **원칙 + 이유 + 좋음/나쁨 예시** 형식이며(여섯 원칙: 원래 상태와 다른 것만 / 근거가 보일 때만 단정 / 단계 = 한 번에 끝내는 일 / 갈 곳은 장면에서 / 바로 움직일 수 있는 문장 / 치울 순서), 예시는 테스트 사진에 없는 물건으로 씁니다(과적합 방지). 기록에 함께 저장합니다. **명세서에 없는 확장**(2026-11-16 결정)이라 노션 명세 반영이 필요합니다.
- 출력 검사(`lib/ai/validate.ts`): 필수 키·코드·선택지(`severity`·`action` 포함), `target_id` 중복, status와 targets의 일관성을 확인하고 하나라도 틀리면 응답 전체를 무효로 봅니다. 무효 응답을 no_target으로 바꾸지 않습니다. bbox만 틀리면 그 대상의 bbox를 null로, `name`·`destination`·`instruction`만 틀리면(빈 값·길이 초과·여러 줄) 그 값만 대체하거나 null로 둡니다.
- VLM은 Claude Sonnet 5.5입니다(`server/src/vlm.ts`). 프롬프트(`lib/ai/prompt.ts` 원문)는 `system`에 두고 프롬프트 캐시를 걸며, 사진은 `messages`로 보냅니다. 출력은 구조화 출력(JSON 스키마)으로 고정하고, 생각(thinking)은 끄고(`between_tools`) 노력 수준은 `medium`입니다. 안전 분류기가 거절하면 서버 측 대체 모델(`fallbacks: "default"`)로 다시 실행됩니다. Claude는 bbox를 처음부터 0~1로 돌려줍니다(제공자를 바꾸면 좌표 단위를 다시 확인합니다).

### `PlanSnapshot` / `CoreStep` — 청소 계획 (`types/plan.ts`)

- `buildPlan(PlanInput)` → `PlanSnapshot`. 입력은 `session_id`, `confirmed_area_name`(표시용), `severity`, `motivation_level`(온보딩 청소 의지 `low`/`medium`/`high`, 없으면 `medium`. 타입 `MotivationLevel`은 `types/plan.ts`에 있고 `lib/db/cleaningMotivation.ts`가 다시 내보냄), `targets`, `analysis_request_id`.
- `PlanSnapshot`: `plan_id`, `rules_version`, `core_steps`(기본 미션, 고정 순서), `optional_tasks`(후속 안내 후보), `difficulty`, `estimated_minutes_min`/`max`, `track`(`track1`/`track2`, 2026-11-22 이전 기록에는 없으며 없으면 `track1`), `extra_steps`(track2에서 고르지 않은 미션, 고른 순서대로. 옮기기 전에는 완료율과 시간에 넣지 않음). A-05에서 보여준 계획을 B가 그대로 실행하며 시작 후 바꾸지 않습니다. 예외로 완료 화면의 ‘조금 더 해볼까요?’(`addExtraStep`)는 extra_steps의 첫 미션을 core_steps 끝으로 옮깁니다.
- `CoreStep`: `step_id`(고정), `category_code`(묶음 첫 대상의 코드, 참고용), `action`, `target_ids`, `title`(미션 제목. light는 물체 이름, 예: "계산기"), `items`(물체별 `{target_id, name, instruction}`), `instruction`(물체가 하나면 그 문장, 여럿이면 모두 같은 문장일 때 그 문장, 아니면 행동별 기본 문구), `hint`(선택, 할 일 아래 작은 보조 안내. 예: track2 쓰레기 탈출구). 화면은 대상 수와 관계없이 제목과 미션 할 일을 한 번씩 표시하고, `hint`가 있으면 보조 안내를 덧붙입니다.
- `OptionalTask`: 종류 목록은 그대로지만 지금 만드는 것은 트랙별로 다음뿐입니다. track1: 쓰레기 미션이 있으면 쓰레기 봉투 배출. track2: 여기에 재활용 미션이 있으면 분리수거 도전, 식기 미션이 있으면 설거지 도전. `core_steps`에 그 행동의 미션이 있을 때만 만들고 완료율·시간에 넣지 않습니다. 후보 데이터와 `rules.ts`의 `OPTIONAL_TASK_COPY`는 유지하지만 새 완료 화면에는 일반 후속 안내 배지로 표시하지 않습니다.
- 미션 제목·기본 문구·순서·시간과 난이도 규칙은 코드가 아니라 `lib/plan/rules.ts`에 둡니다. 물체별 문장은 VLM이 줍니다.
- **시간·난이도 수치는 가정값입니다** (규칙 버전은 `rules_version`에 기록, 지금 `draft-5`). B의 UT 결과로 바꿉니다. 시간 = 대상마다 원래 `action` × `quantity`의 [최소, 최대]초 합(실제로 설거지하는 미션이 있으면 식기 시간은 최소 5~10분, VLM 문장에 "설거지해"가 있으면 설거지로 봄), 난이도는 예상 시간 범위의 가운데 값으로 10분 이하 `easy` / 30분 이하 `normal` / 초과 `hard`입니다. 시간·난이도는 `core_steps`의 대상으로만 계산합니다. track2에서 "5개만" 문구가 붙은 미션은 양이 많은 대상을 `medium`으로 계산합니다.
- 미션 생성: **물체(대상) 하나 = 미션 하나**이고 제목은 물체 이름입니다(예: "계산기", "바나나"). 같은 종류 여러 개(예: 볼펜 여러 자루)는 VLM이 처음부터 한 대상("볼펜")으로 묶습니다. 단, 쓰레기(`discard_food`·`discard`·`recycle`)와 설거지(`to_sink`)는 대상이 몇 개든 행동별로 미션 하나로 합칩니다. 고정 문구를 받는 옷(`C-1`), 약(`F-3`), 화장품(`F-1`)도 떨어진 곳에 있어도 행동과 품목이 같으면 미션 하나로 합칩니다(`MERGED_CATEGORIES`, 같은 문장이 여러 번 나오지 않게). 순서는 쓰레기(음식물 → 일반 → 분리배출) → 나머지(VLM이 나열한 순서: 위에 쌓인 것·바닥·작은 것 먼저, 수납 장소 안 정리는 뒤) → 침구(`C-4`) → 설거지(항상 마지막). 미션이 `MAX_CORE_STEPS`(10개)를 넘으면 같은 행동·품목 코드끼리 먼저 묶고, 그래도 넘으면 같은 행동끼리 묶습니다. 묶은 미션의 제목은 이름 나열(둘이면 "가위 및 풀", 셋 이상이면 "가위, 풀, 자", 20자를 넘으면 "가위 외 2개", `rules.ts`의 `joinNames`)입니다. 내용물 확인(`A-5`)·세탁물(`C-2`) 미션은 따로 만들지 않고 물체별 문장에서 안내합니다.
- 트랙(`rules.ts`의 `TRACK_TABLE`, 피그마 결정 트리): 청소 레벨 × 방 상태. `low` → 항상 track2, `medium` → light면 track1·heavy면 track2, `high` → 항상 track1. 예전 heavy 모드(미션을 크게 합침)는 없앴습니다.
  - track1: 지금 기본 안내 그대로(전부, 쓰레기는 종류별). 응원은 완료 2번째마다.
  - track2: 양이 많은 대상(`quantity` high)이 없는 미션을 먼저, 그 안에서 `impact`가 큰 미션부터 최대 3개만 `core_steps`에 둡니다(청소 레벨 `low`는 1개, `MAX_STEPS_BY_LEVEL`. 같으면 쓰레기 먼저, 그다음 bbox 넓이 순, 보여 주는 순서는 원래 순서). 나머지는 고른 순서대로 `extra_steps`. 양이 많은 대상이 든 미션에는 `hint` "다 하지 않아도 돼요. 손에 잡히는 것만 조금씩 해 봐요"를 붙입니다. 쓰레기 미션이 두 종류 이상이면 (그 미션에 다른 `hint`가 없을 때) 첫 쓰레기 미션에 `hint` "나누기 힘들면 일단 큰 쓰레기봉투 하나에 모아 두어도 괜찮아요"를 붙입니다. 응원은 매 미션, 짧은 문구(`photoFlowCopy.ts`의 `stepCheerMessagesTrack2`).
- 같은 입력이면 같은 계획(`plan_id` = `plan-<analysis_request_id>`)입니다.

### `CleanSession` / `NoTargetRecord` — 기기에 저장하는 기록 (`types/session.ts`)

- 공통(A-04 확정 시): `record_id`, `before_photo_uri`, `photo_width`/`height`, `ai_area_name`, `confirmed_area_name`, `captured_at`, `confirmed_at`, `analysis_request_id`, `prompt_version`.
- `NoTargetRecord`: 정리 대상 없음 기록. 청소 세션이 아니라 계획·타이머·결과로 넘어가지 않습니다.
- `CleanSession`: 위에 더해 `plan_snapshot`, `state`(ready / in_progress / paused / finished), `started_at`(최초 1회), `current_step_id`, `step_states`(pending / completed / excluded / deferred), `activity_intervals`, `active_elapsed_seconds`, `finish_type`(completed / finished_early / no_applicable_steps), `finished_at`, 기본 미션 집계(`original`·`excluded`·`effective`·`completed_core_step_count`, `completed`·`excluded`·`deferred_step_ids` — 종료 때 확정), `completion_rate`, `c_stage`(after_photo / comparison / result / closed — C 진행 복구 위치), 청소 후 사진(`after_photo_uri`, `after_captured_at`, `after_photo_status` pending / captured / skipped), `result_saved_at`(최초 저장 시각 고정).
- **완료율 = 완료한 기본 미션 ÷ 유효 기본 미션(원본 − 대상 제외) × 100.** 보류는 분모에 남습니다. 전부 대상 제외면 null. 청결도 점수가 아닙니다.
- 활동 시간은 화면 잠금·앱 전환 중에도 쌓이고, 명시적 일시정지와 기본 종료에서만 멈춥니다.

### 함수

| 함수 | 위치 | 입력 → 출력 |
|---|---|---|
| `analyzePhoto` | `lib/ai/` | 사진 URI → `AnalysisResult` |
| `buildPlan` | `lib/plan/buildPlan.ts` | `PlanInput` → `{ ok: true, plan }` 또는 `{ ok: false, error }` |
| `runGuarded` | `lib/ai/requestGuard.ts` | 분석 작업 → 현재 요청이면 결과, 이후 다른 요청·취소가 있었으면 `stale` |
| `startSession` / `applyStepAction` / `pauseSession` / `resumeSession` / `resumeDeferred` / `resumeUnfinishedSession` / `finishSession` / `closeCompletedSession` | `lib/session/progress.ts` | `CleanSession` → 새 `CleanSession` |
| `getAdditionalCleaningAvailability` / `getAdditionalCleaningState` / `prepareAdditionalCleaningRequest` | `lib/session/additionalCleaning.ts` | 현재 미연동(false) 상태 / 완료·추가 가능 조건 / 향후 요청 컨텍스트 또는 null |
| `countSteps` / `completionRate` / `displayCompletionRate` / `activeSeconds` | `lib/session/progress.ts` | 집계·완료율·활동 초 |
| `confirmRecord` / `updateSession` / `getRecord` / `getRecords` / `keepPhoto` | `lib/db/records.ts` | 구역 확정 저장(사진 보관 + 기록) / 세션 갱신 / 단건·목록 조회 / 청소 후 사진 보관 |

`analyzePhoto`는 `EXPO_PUBLIC_USE_MOCK_AI=1`이면 가짜 결과(명세서 성공 예시)를 돌려줍니다. 화면 담당은 API 없이도 바로 화면 작업을 할 수 있습니다.

## 오류 처리

- 카메라 권한이 없으면 권한 안내를 보여주며, 촬영에 실패하면 다시 시도할 수 있게 합니다.
- **사진 분석이 실패하면 같은 사진으로 재시도하거나 다시 촬영합니다.** 분석에 성공한 뒤에만 청소를 진행합니다. 판독 불가(`unreadable`)는 재촬영을 안내합니다.
- 분석 대기 제한은 **30초**입니다(요청 시작부터 응답 검증까지). 시간 초과·재촬영·취소 뒤에 도착한 이전 응답은 무시합니다.
- `analyzePhoto`는 실패하면 `AnalyzeError`를 던집니다. `reason`: `image`(사진 읽기·축소 실패) / `network`(서버에 닿지 못함, 오프라인 포함) / `timeout`(30초 초과) / `server`(서버 실패 응답) / `invalid_result`(응답이 데이터 계약과 맞지 않음). 재시도는 화면이 사용자 선택으로 하고, 원본은 `console.error`로 남깁니다.
- 중계 서버 응답: 입력이 잘못되면 400 `invalid_input`(사진 없음, base64 2MB 초과, JPEG가 아님). VLM 호출 실패·28초 초과·출력이 데이터 계약과 맞지 않으면 502 `analysis_failed`. 키 미설정은 500 `analysis_failed`. 재시도는 하지 않습니다.
- 중계 서버 악용 방지: 주소가 앱에 들어 있어 누구나 부를 수 있으므로 서버에서 제한합니다. 같은 IP가 1분에 10번을 넘으면(Workers Rate Limiting, `server/wrangler.toml`의 `ANALYZE_LIMITER`) 429, 하루(한국 시간) 전체 분석이 `DAILY_LIMIT`(지금 200)회에 닿으면 VLM을 부르지 않고 429를 돌려줍니다. 두 경우 모두 본문은 `analysis_failed`라서 앱은 기존 서버 오류처럼 재시도를 안내합니다. 하루 횟수는 `GeminiProxy`의 Durable Object 저장소에 날짜와 숫자만 저장합니다.
- CORS는 `ALLOWED_ORIGINS`(웹 앱 주소, `localhost:8081`)에서 온 요청에만 허용합니다. 네이티브 앱은 Origin을 보내지 않아 영향이 없습니다.
- 중계 서버는 사진과 VLM 응답 본문을 저장하거나 로그에 남기지 않습니다. 로그에는 오류 종류와 상태 코드만 남깁니다.
- VLM API는 일부 지역(예: 홍콩)에서 막혀 있을 수 있습니다(Gemini에서 "User location is not supported"(400) 확인). Worker는 사용자와 가까운 데이터센터(홍콩일 수 있음)에서 실행되므로, VLM 호출은 `jurisdiction("us")`로 미국 안에 고정한 Durable Object(`GeminiProxy`, 이름은 Gemini 시절 그대로)에서 합니다. Durable Object 저장소는 쓰지 않습니다. 처음 만들어질 때 한 번은 10초 넘게 걸릴 수 있습니다. 로컬 개발 서버는 `jurisdiction`을 지원하지 않아 지역 고정 없이 실행합니다.
- Claude 응답이 `end_turn`이 아니면(거절 `refusal`, 길이 초과 `max_tokens` 등) 502 `analysis_failed`입니다. 출력 한도는 8192토큰입니다(2048이면 물건이 13개쯤에서 잘렸음). SDK 자동 재시도는 끄고(`maxRetries: 0`) 28초 제한을 둡니다(앱 제한 30초보다 짧게).
- 오프라인이면 안내 문구를 보여줍니다. 문구는 설정 파일에 둡니다.
- `buildPlan` 오류: `no_applicable_targets`(적용할 대상 없음 → 미시작 안내, 재생성 반복 금지) / `invalid_input`(대상 ID 중복·알 수 없는 행동) / `rules_error`(규칙 설정 누락). 임의 시간·미션을 만들지 않습니다.
- 진행 함수는 조건이 맞지 않는 입력(연속 클릭, 이미 처리한 미션, 이미 시작·종료한 세션)이면 세션을 그대로 돌려줍니다.
- `records.ts`: 구역 확정은 사진 보관과 기록 저장이 모두 성공해야 완료입니다. 기록 저장이 실패하면 복사한 사진을 지우고 `RecordSaveError`를 던집니다. 같은 `record_id`는 덮어써서 중복 기록을 만들지 않습니다.
- 비온보딩 캐릭터 선로딩은 실패해도 진행을 막지 않으며, 실패한 캐시는 다음 요청에서 재시도할 수 있습니다. 시작 전·완료 화면은 실제 이미지의 onLoad로 캐릭터·문구·버튼을 함께 표시합니다. 로드 오류 또는 4초 제한이면 해당 진입의 캐릭터만 숨기고 내용·버튼을 엽니다. 이후 도착한 로드 이벤트로 캐릭터가 뒤늦게 나타나지 않습니다. 이 상태는 메모리에만 있고 세션 저장·시작/종료 시각·단계 계산을 바꾸지 않습니다.

## First-run cleaning motivation

- `app/index.tsx` shows three motivation questions and a nickname-personalized photo privacy reassurance screen before the home screen for a new user. A saved nickname identifies a returning user, who goes directly to the home screen.
- Add `?previewOnboarding=1` to the home URL to preview first-run onboarding without changing saved profile data.
- `lib/db/cleaningMotivation.ts` stores the three answers and their majority level (`low`, `medium`, `high`) in AsyncStorage. A three-way tie defaults to `medium`.
- `lib/plan/motivationCopy.ts` owns the questions and choices. `app/confirm.tsx` passes the saved level to `buildPlan` to choose the track.
- `app/index.tsx` applies the same option colors to all three questions: pastel blue (`#DCE7F6`), yellow (`#FFE5B8`), and green (`#CDE9D2`) for choices 1, 2, and 3. Each palette keeps its background, text, and number badge colors after selection.
- `assets/ssukssak-hq-*.png` sharpen the six existing poses (sweep, cheer, wave, thumbs, box, star) while preserving their character and pose. Non-onboarding mascot sources come from `lib/ui/mascot.ts`. The existing v2 assets and intro artwork remain intact; wordmark and symbol-only intro frames remain separate.
- `app/index.tsx` directly uses the unchanged `ssukssak-v2-cheer.png` during onboarding, independently of the HQ source map. It prefetches this image and reveals it together with its title, note, and continue button. The existing cheering bounce starts when the image is ready; image errors still allow the user to continue. The initial broom entrance uses `ssukssak-intro-mascot.png` with its original canvas, motion, and symbol frames so the feet rest on the upper edge of the fluorescent stroke.
- `app/guide.tsx` selects the completion pose before mounting its image, then reveals the completion header, character, messages and actions together after that image loads. Readiness is scoped to session, finish time and pose; resuming and finishing again requires a fresh load event. The completion bounce starts after loading, while the existing step-cheer entrance, bounding-box placement and step transition timing remain unchanged. `AnimatedMascot` starts its focus-scoped loop only after loading and notifies difficulty when its content can be revealed. Hidden content is also excluded from input and accessibility until ready.
- Non-onboarding mascot images use Android `resizeMethod="scale"` to render from the original asset rather than explicitly pre-resizing it. Global viewport scaling and onboarding rendering settings are unchanged.
