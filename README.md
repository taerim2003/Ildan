# 쓱싹

방이 어질러져 청소를 시작하지 못하는 은둔 청년을 위한 단계별 청소 가이드 앱입니다. 한 구역을 찍으면 AI가 사진을 분석하고, 할 일을 작은 단계로 나눠 안내하고, 청소 전후를 비교해 보여줍니다.

- 무엇을 만드는지: [PROJECT.md](PROJECT.md)
- 코드 구조와 데이터 계약: [ARCHITECTURE.md](ARCHITECTURE.md)
- AI 코딩 도구 규칙, Git 규칙: [AGENTS.md](AGENTS.md)

## 기술 스택

| 영역 | 사용 |
|---|---|
| 앱 | Expo + TypeScript. Expo SDK는 Expo Go가 지원하는 버전으로 고정합니다. |
| 사용 모듈 | `expo-camera`(촬영·미리보기), `expo-image-manipulator`(분석용 사진 축소), `@react-native-async-storage/async-storage`(닉네임·청소 기록 저장), `expo-file-system`(확정 사진 보관), `expo-crypto`(기록·요청 ID) |
| 사진 분석 | 외부 VLM API. Claude Sonnet 5.5(Anthropic API, 유료)를 씁니다. 앱은 중계 서버를 거쳐서만 호출합니다. |
| 백엔드 | API 키를 숨기는 중계 함수 하나뿐입니다(Cloudflare Workers, `server/`). DB 서버는 없습니다. |

Expo Go가 지원하는 라이브러리만 씁니다. Expo Go에 포함되지 않는 네이티브 모듈은 추가하지 않습니다.

## 카메라 사용

시작 화면에서 **시작하기**를 누르면 카메라 권한을 요청하고 촬영 화면을 엽니다. 사진을 찍으면 미리보기에서 **이 사진으로 진행** 또는 **다시 촬영**을 선택할 수 있습니다. 사진으로 진행하면 중계 서버로 AI 분석을 요청하고(보통 2~3초), 분석 결과로 만든 미션을 단계 안내 화면에 보여줍니다. 분석이 실패하면 같은 화면에서 다시 시도하거나 다시 촬영할 수 있습니다. 서버 없이 화면만 볼 때는 `.env`에서 `EXPO_PUBLIC_USE_MOCK_AI=1`로 둡니다. 카메라 권한과 촬영은 Expo Go를 실행한 기기에서 확인합니다.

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
2. `server/.dev.vars.example`을 복사해 `server/.dev.vars`를 만들고 `ANTHROPIC_API_KEY`를 채웁니다. 키는 팀의 [Claude Console](https://platform.claude.com) 계정에서 받습니다(유료, 지출 한도 설정 권장).
3. 로컬에서 켭니다. `http://localhost:8787/analyze`로 요청을 받습니다.
   ```bash
   npm run dev
   ```
4. 배포할 때는 Cloudflare에 로그인하고, 키를 등록한 뒤 배포합니다.
   ```bash
   npx wrangler login
   npx wrangler secret put ANTHROPIC_API_KEY
   npm run deploy
   ```
- 모델은 `server/wrangler.toml`의 `ANTHROPIC_MODEL`에서 바꿉니다.
- 비용: 분석 1회 약 $0.006(프롬프트 캐시 적중 시) ~ $0.014(캐시 첫 저장 시). 캐시는 마지막 사용 후 5분 유지됩니다.
- 로컬 서버(`npm run dev`)는 Durable Object의 미국 고정(`jurisdiction`)을 지원하지 않아 지역 고정 없이 실행됩니다(로그에 안내가 찍힘). 배포 서버는 미국에 고정됩니다.

## 환경 변수와 보안

- `.env`는 없어도 됩니다. 앱은 기본으로 배포된 분석 서버(`https://ildan-analyze.ildan.workers.dev`)를 씁니다. 값을 바꿀 때만 `.env.example`을 복사해 `.env`를 만듭니다. `.env`는 커밋하지 않습니다.
  - `EXPO_PUBLIC_ANALYZE_URL`: 다른 분석 서버를 쓸 때의 주소 (끝에 `/analyze`는 붙이지 않음, 비우면 기본 주소)
  - `EXPO_PUBLIC_USE_MOCK_AI`: `1`이면 서버를 부르지 않고 가짜 분석 결과를 씁니다. 화면 작업할 때 씁니다.
- **API 키에 `EXPO_PUBLIC_`을 붙이면 안 됩니다.** 이 접두어가 붙은 값은 앱에 그대로 포함되어 누구나 꺼낼 수 있습니다. API 키는 중계 서버에만 두고, 앱에는 중계 서버 주소만 둡니다.
- 중계 서버는 사진을 저장하거나 로그에 남기지 않습니다.

## 테스트

자동 테스트는 없습니다. 완료 여부는 실제 기기의 Expo Go에서 직접 확인합니다.

- `samples/`에는 방 사진과 그 사진의 정답 JSON을 짝지어 둡니다. 프롬프트를 바꿨을 때 결과가 정답과 얼마나 맞는지 비교하는 데 씁니다.

## 디자인 기준

- 메인 색은 초록 계열입니다.

## 협업

브랜치 이름, 커밋 메시지 형식, PR과 머지 절차는 [AGENTS.md의 Git 규칙](AGENTS.md#git-규칙)을 따릅니다. 사람과 AI가 같은 규칙을 씁니다.

## 에셋 출처

- `assets/ssukssak-logo.png`: 사용자가 제공한 로고 이미지에서 글자를 제거한 편집본.
- `assets/`의 아이콘·스플래시 이미지: Expo 기본 템플릿 이미지(임시). 앱 전용 이미지로 바꿀 예정입니다.
