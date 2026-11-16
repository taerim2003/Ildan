# 쓱싹

방이 어질러져 청소를 시작하지 못하는 은둔 청년을 위한 단계별 청소 가이드 앱입니다. 한 구역을 찍으면 AI가 사진을 분석하고, 할 일을 작은 단계로 나눠 안내하고, 청소 전후를 비교해 보여줍니다.

- 무엇을 만드는지: [PROJECT.md](PROJECT.md)
- 코드 구조와 데이터 계약: [ARCHITECTURE.md](ARCHITECTURE.md)
- AI 코딩 도구 규칙, Git 규칙: [AGENTS.md](AGENTS.md)

## 기술 스택

| 영역 | 사용 |
|---|---|
| 앱 | Expo + TypeScript. Expo SDK는 Expo Go가 지원하는 버전으로 고정합니다. |
| 사용 모듈 | `expo-camera`(촬영·미리보기), `expo-image-manipulator`(사진 축소), `expo-file-system`(기록 사진 보관), `expo-crypto`(기록 ID), `@react-native-async-storage/async-storage`(닉네임·청소 기록), `expo-media-library`(기록 이미지 저장), `react-native-view-shot`(기록 카드 PNG 생성), `html2canvas-pro`(웹 이미지 내보내기) |
| 사진 분석 | 외부 VLM API. 개발 중에는 Gemini 무료 티어를 씁니다(출시 전 다른 모델과 비교 예정). 앱은 중계 서버를 거쳐서만 호출합니다. |
| 백엔드 | API 키를 숨기는 중계 함수 하나뿐입니다(Cloudflare Workers, `server/`). DB 서버는 없습니다. |

Expo Go가 지원하는 라이브러리만 씁니다. Expo Go에 포함되지 않는 네이티브 모듈은 추가하지 않습니다.

## 카메라 사용

시작 화면에서 **시작하기**를 누르면 카메라 권한을 요청하고 촬영 화면을 엽니다. 사진을 분석한 뒤 인식한 구역 확인, 예상 난이도, 최대 4개의 청소 단계, 단계 완료·건너뛰기·일시정지, 청소 후 재촬영과 전후 비교, 성취·기록 화면으로 이어집니다. 완료한 단계 수는 건너뛴 단계와 구분해 표시합니다. 기록 저장을 누르면 청소 사진과 단계가 기기에 보관되고, 기록 카드는 PNG로 사진 보관함에 저장할 수 있습니다. 저장한 기록은 시작 화면의 **지난 청소 기록**에서 다시 볼 수 있습니다. 카메라와 사진 저장 권한은 기능을 사용할 때 요청합니다. Expo Go에서 카메라·사진 저장은 실제 휴대전화로 확인합니다.

## 닉네임 설정

앱을 처음 열면 ‘쓱싹’ 글자가 3초 나타납니다. 이어 캐릭터가 뒤에서 앞으로 이동하며 빗자루를 쓸고, 그 자국을 따라 형광 심볼이 왼쪽부터 완성됩니다. 심볼이 완성된 뒤 심볼 아래에 맞춰진 ‘쓱싹’ 워드마크가 나타나고 닉네임 설정으로 넘어갑니다. 닉네임은 기기에 저장되어 앱을 다시 열어도 유지됩니다.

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
2. `server/.dev.vars.example`을 복사해 `server/.dev.vars`를 만들고 `GEMINI_API_KEY`를 채웁니다. 키는 [Google AI Studio](https://aistudio.google.com)에서 무료로 받습니다.
3. 로컬에서 켭니다. `http://localhost:8787/analyze`로 요청을 받습니다.
   ```bash
   npm run dev
   ```
4. 배포할 때는 Cloudflare에 로그인하고, 키를 등록한 뒤 배포합니다.
   ```bash
   npx wrangler login
   npx wrangler secret put GEMINI_API_KEY
   npm run deploy
   ```
- 모델은 `server/wrangler.toml`의 `GEMINI_MODEL`에서 바꿉니다.
- Gemini 무료 티어는 입력 데이터가 Google 서비스 개선에 쓰일 수 있습니다. 테스트에는 팀원이 직접 찍은 사진만 씁니다.

## 환경 변수와 보안

- `.env`는 커밋하지 않습니다. 필요한 변수 이름은 `.env.example`에 있습니다.
  - `EXPO_PUBLIC_ANALYZE_URL`: 사진 분석 중계 서버 주소 (끝에 `/analyze`는 붙이지 않음)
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
- `assets/ssukssak-intro-symbol.png`, `assets/ssukssak-intro-mascot.png`, `assets/ssukssak-intro-wordmark.png`: 시작 애니메이션을 위해 로고 이미지에서 분리한 심볼·캐릭터·글자 레이어.
- `assets/ssukssak-intro-reveal-01.png`–`assets/ssukssak-intro-reveal-12.png`: 빗자루 진행에 맞춰 심볼이 단계적으로 드러나는 시작 애니메이션 프레임.
- `assets/`의 아이콘·스플래시 이미지: Expo 기본 템플릿 이미지(임시). 앱 전용 이미지로 바꿀 예정입니다.
