# 쓱싹

방이 어질러져 청소를 시작하지 못하는 은둔 청년을 위한 단계별 청소 가이드 앱입니다. 한 구역을 찍으면 AI가 사진을 분석하고, 할 일을 작은 단계로 나눠 안내하고, 청소 전후를 비교해 보여줍니다.

- 무엇을 만드는지: [PROJECT.md](PROJECT.md)
- 코드 구조와 데이터 계약: [ARCHITECTURE.md](ARCHITECTURE.md)
- AI 코딩 도구 규칙, Git 규칙: [AGENTS.md](AGENTS.md)

## 기술 스택

| 영역      | 사용                                                                                                                                                                                                                                                                                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 앱        | Expo + TypeScript. Expo SDK는 Expo Go가 지원하는 버전으로 고정합니다.                                                                                                                                                                                                                                                     |
| 사용 모듈 | `expo-camera`(촬영·미리보기), `expo-image-picker`(기록에 사진첩 이미지 추가), `expo-image-manipulator`(분석용 사진 축소), `@react-native-async-storage/async-storage`(닉네임·청소 기록·수정한 로그 제목), `expo-file-system`(확정 사진 보관), `expo-crypto`(기록·요청 ID) |
| 사진 분석 | 외부 VLM API. Claude Sonnet 5.5(Anthropic API, 유료)를 씁니다. 앱은 중계 서버를 거쳐서만 호출합니다.                                                                                                                                                                                                                      |
| 백엔드    | API 키를 숨기는 중계 함수 하나뿐입니다(Cloudflare Workers, `server/`). DB 서버는 없습니다.                                                                                                                                                                                                                                |

Expo Go가 지원하는 라이브러리만 씁니다. Expo Go에 포함되지 않는 네이티브 모듈은 추가하지 않습니다.

## 카메라 사용

시작 화면에서 **시작하기**를 누르면 카메라 권한을 요청하고 촬영 화면을 엽니다. 사진을 분석한 뒤 구역명을 확인·수정하고 난이도와 예상 시간을 확인하면, 계획된 미션을 단계별로 안내합니다. 각 단계는 완료하거나 넘어갈 수 있고, 멈춤 버튼으로 진행을 일시 정지할 수 있습니다. 마치면 후속 팁과 전후 비교를 거쳐 청소 기록을 저장합니다. 기록 제목은 날짜형으로 시작하며 원하는 이름으로 바꿀 수 있습니다. 분석이 실패하면 같은 사진으로 다시 시도하거나 다시 촬영합니다. 카메라 권한·촬영·사진 보관함 저장은 Expo Go를 실행한 기기에서 확인합니다.

## 닉네임 설정

앱을 처음 열면 ‘쓱싹’ 글자가 3초, 이어서 밝은 배경의 로고가 3초 나타납니다. 그다음 닉네임 설정 화면에서 이름을 저장하면 메인 인사말에 반영됩니다. 닉네임은 기기에 저장되어 앱을 다시 열어도 유지됩니다.

## 실행 방법

1. 의존성을 설치합니다.

   ```bash
   npm install
   ```
2. `.env.example`을 복사해 `.env`를 만들고 값을 채웁니다. 아래 "환경 변수와 보안"을 참고하세요.
3. 개발 서버를 켭니다.

   ```bash
   npx expo start
   ```
4. 휴대폰의 Expo Go로 터미널에 뜬 QR 코드를 찍습니다.
   - PC와 휴대폰이 같은 Wi-Fi가 아니면 `npx expo start --tunnel`로 켭니다.
   - 카메라로 QR을 찍을 수 없는 폰은 Expo Go에서 같은 Expo 계정으로 로그인하거나, 터미널에 뜬 주소를 직접 입력해 접속합니다.

## 중계 서버 실행 (`server/`)

서버는 앱과 별도 패키지입니다. `server/` 폴더에서 실행합니다.

1. 의존성을 설치합니다.

   ```bash
   cd server
   npm install
   ```
2. 로컬 서버를 실행할 때만 `server/.dev.vars.example`을 복사해 `server/.dev.vars`에 `ANTHROPIC_API_KEY`를 설정합니다. 배포 서버를 사용하는 앱에서는 개인 API 키가 필요하지 않습니다.
3. 서버는 이미 배포된 주소를 사용합니다. 이 저장소에서 로컬 서버를 시작하지 않아도 됩니다.
4. 배포할 때는 Cloudflare에 로그인하고, 키를 등록한 뒤 배포합니다.

   ```bash
   npx wrangler login
   npx wrangler secret put ANTHROPIC_API_KEY
   npm run deploy
   ```

- 모델은 `server/wrangler.toml`의 `ANTHROPIC_MODEL`에서 바꿉니다.
- 비용: 분석 1회 약 $0.006(프롬프트 캐시 적중 시) ~ $0.014(캐시 첫 저장 시). 캐시는 마지막 사용 후 5분 유지됩니다.
- 로컬 서버(`npm run dev`)는 Durable Object의 미국 고정(`jurisdiction`)을 지원하지 않아 지역 고정 없이 실행됩니다(로그에 안내가 찍힘). 배포 서버는 미국에 고정됩니다.

## 청소 알림

처음 온보딩을 마치면 알림 허락을 묻고, 허락하면 매일 저녁 8시에 청소 알림이 옵니다. 앱 안에서 예약하는 로컬 알림이라 서버가 필요 없습니다. 안드로이드는 배터리 절약 때문에 8시 근처에 올 수 있습니다. Expo Go와 설치 앱에서는 오지만 웹에서는 오지 않습니다. 앱 이름·패키지 이름(`com.ildan.ssukssak`)은 `app.json`에 있습니다.

## 안드로이드 앱 빌드 (APK)

EAS Build 무료 요금제로 설치 파일을 만듭니다. expo.dev 계정이 필요합니다.

```bash
npx eas-cli login
npx eas-cli build -p android --profile preview
```

- 처음 빌드할 때 프로젝트 연결과 키스토어 생성을 물으면 Yes를 고릅니다. 프로젝트를 연결하면 `app.json`에 `extra.eas.projectId`가 생기므로 커밋합니다.
- 빌드가 끝나면 나오는 링크나 QR로 안드로이드 폰에 APK를 설치합니다.
- 빌드 서버는 `.env`를 읽지 않습니다. 분석 주소는 코드의 기본값(운영 서버)을 쓰고, mock은 꺼진 상태로 빌드됩니다.
- 아이폰은 설치 앱을 만들려면 유료 애플 개발자 계정이 필요해서, 지금은 Expo Go로 확인합니다.

## 웹 앱 배포 (유저 테스트용)

설치 없이 아이폰·안드로이드 브라우저에서 바로 여는 웹 버전입니다: **https://ildan-app.ildan.workers.dev**

- 주소를 아는 사람은 누구나 열 수 있고, 사진 분석 1회마다 비용이 듭니다. 유저 테스트 기간이 끝나면 내리는 것을 검토합니다.
- 웹에서는 청소 전·후 사진을 줄여서 브라우저 저장소에 기록과 함께 저장합니다. 브라우저 데이터를 지우면 기록도 사라집니다.
- 다시 배포할 때(Cloudflare 로그인 필요, 저장소 루트에서):
  ```bash
  npx expo export --platform web
  cd server && npx wrangler deploy -c ../wrangler.web.toml
  ```
  `server/` 안에서 `-c` 없이 `wrangler deploy`를 실행하면 분석 서버가 배포되니 주의합니다.
- 최종 배포 담당자는 [배포 인수인계](DEPLOYMENT.md)의 반영 목록과 확인 항목을 함께 확인합니다. 저장소의 최신 `main`을 웹으로 다시 빌드해야 변경된 화면이 배포 주소에 반영됩니다.

## 환경 변수와 보안

- `.env`는 없어도 됩니다. 앱은 기본으로 배포된 분석 서버(`https://ildan-analyze.ildan.workers.dev`)를 씁니다. 값을 바꿀 때만 `.env.example`을 복사해 `.env`를 만듭니다. `.env`는 커밋하지 않습니다.
  - `EXPO_PUBLIC_ANALYZE_URL`: 다른 분석 서버를 쓸 때의 주소 (끝에 `/analyze`는 붙이지 않음, 비우면 기본 주소)
  - `EXPO_PUBLIC_USE_MOCK_AI`: `1`이면 서버를 부르지 않고 가짜 분석 결과를 씁니다. 화면 작업할 때 씁니다.
- **API 키에 `EXPO_PUBLIC_`을 붙이면 안 됩니다.** 이 접두어가 붙은 값은 앱에 그대로 포함되어 누구나 꺼낼 수 있습니다. API 키는 중계 서버에만 두고, 앱에는 중계 서버 주소만 둡니다.
- 중계 서버는 사진을 저장하거나 로그에 남기지 않습니다.
- 중계 서버는 같은 IP의 요청을 1분에 10번, 하루 전체 분석을 200번(`server/wrangler.toml`의 `DAILY_LIMIT`)으로 제한하고, CORS는 웹 앱 주소와 `localhost:8081`에만 엽니다(`ALLOWED_ORIGINS`). 다른 주소에서 웹을 띄워 분석하려면 이 값에 주소를 추가하고 서버를 다시 배포합니다.

## 테스트

앱·공통 코드·타입·서버 소스의 린트는 `npm run lint`로 검사합니다. 고정된 Biome 2.6.8을 npm 캐시에서 실행하며, 처음 실행할 때 필요하면 해당 도구를 다운로드합니다. `biome.json`에는 실제 Text를 감싼 `ArchiveText`를 등록해 잘못된 원시 텍스트 경고를 방지합니다. 타입 검사는 `npx tsc --noEmit`으로 실행합니다.

공통 글자 배치는 `node scripts/check-text-layout.cjs`로 검사합니다. 화면별 실제 줄바꿈·카메라·미션 진행의 완료 여부는 Expo Go를 실행한 실제 기기에서 직접 확인합니다.

- `samples/`에는 방 사진과 그 사진의 정답 JSON을 짝지어 둡니다. 프롬프트를 바꿨을 때 결과가 정답과 얼마나 맞는지 비교하는 데 씁니다.

## 디자인 기준

- 메인 색은 초록 계열입니다.
- 모든 화면·입력창·바운딩 박스 글자는 `components/Typography.tsx`의 공통 글꼴 설정을 사용합니다. 웹은 `system-ui` 기반 산세리프, iOS는 `System`, Android는 `sans-serif`를 사용하며, 동일 환경에서 화면별로 다른 기본 글꼴이 섞이지 않게 합니다.
- 상단 응원 문구는 `AppText`의 `variant="encouragement"`로 공통 굵기 700을 적용합니다. 화면별 글자 크기·줄 간격·정렬은 각 화면에 둡니다.
- 모든 표시 문구는 실제 칸의 폭에 맞춰 한 줄을 우선 사용하고, 길면 공백 단위로 줄바꿈합니다. 수동 개행·18자 기준 강제 개행·줄 수 제한으로 문구를 자르지 않습니다. 공백 없는 단어 하나가 칸보다 넓을 때만 글자를 줄이며, 문장 전체를 한 줄에 압축하지 않습니다. 입력 중인 값과 저장 데이터는 바꾸지 않습니다.
- 화면은 기존 휴대폰 디자인의 390×844를 공통 기준으로 사용합니다. 웹·Expo Go·태블릿에서 안전 영역 안에 들어오도록 박스·글자·사진을 같은 비율로 축소하고, 남는 공간은 여백으로 둡니다. PC에서는 원래 크기보다 확대하지 않습니다.
- 화면 크기 계산은 브라우저 전체 크기 대신 `useAppViewport`를 사용합니다. 온보딩·미션·완료 안내는 내용이 길어져도 겹치지 않도록 스크롤되며, 확대 사진·일시정지·달력 모달도 같은 비율을 사용합니다.

## 협업

브랜치 이름, 커밋 메시지 형식, PR과 머지 절차는 [AGENTS.md의 Git 규칙](AGENTS.md#git-규칙)을 따릅니다. 사람과 AI가 같은 규칙을 씁니다.

## 에셋 출처

- `assets/ssukssak-logo.png`, `assets/ssukssak-wordmark.png`: 사용자가 제공한 로고 이미지에서 만든 심볼·워드마크.
- `assets/ssukssak-intro-reveal-*.png`, `assets/ssukssak-intro-wordmark.png`: 인트로 심볼·글자 애니메이션 프레임. 캐릭터 소스와 분리되어 있습니다.
- `assets/ssukssak-intro-mascot.png`: 처음 빗자루 인트로의 전용 캐릭터. 기존 심볼 프레임과 캔버스를 맞춰 발이 형광 노란색 자국 위에 놓이도록 사용합니다.
- `assets/ssukssak-v2-{sweep,cheer,wave,thumbs,box,star}.png`: 사용자 스티커 보드 기반의 기존 투명 포즈. 온보딩 안내는 이 중 cheer를 원본 그대로 사용하고 나머지 파일도 디자인 이력으로 보존합니다. 생성 프롬프트는 `assets/ssukssak-v2-prompts.json`에 기록합니다.
- `assets/ssukssak-hq-{sweep,cheer,wave,thumbs,box,star}.png`: 기존 포즈·얼굴·색·비율을 유지하면서 눈·외곽선·도구를 또렷하게 복원한 비온보딩 화면용 이미지. built-in imagegen을 사용하며 실제 프롬프트는 `assets/ssukssak-hq-prompts.json`에 기록합니다. 온보딩은 이 소스를 사용하지 않습니다.
- 이전 `ssukssak-cheering-mascot`, `ssukssak-completion-*`, `ssukssak-step-cheer-*` 이미지는 디자인 이력으로 남기며 현재 화면에서는 참조하지 않습니다.
- `assets/`의 아이콘·스플래시 이미지: Expo 기본 템플릿 이미지(임시). 앱 전용 이미지로 바꿀 예정입니다.
