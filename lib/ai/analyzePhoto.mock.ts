// 서버 없이 화면 작업을 할 때 쓰는 가짜 분석 결과. EXPO_PUBLIC_USE_MOCK_AI=1이면 analyzePhoto가 이걸 쓴다.
// A 명세 v0.3의 성공 응답 예시에 물체별 치우는 방법과 severity를 더한 것이다.

import type { AnalysisResult } from "../../types/analysis";

const MOCK_DELAY_MS = 800;

export async function analyzePhotoMock(_uri: string): Promise<AnalysisResult> {
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
  return {
    status: "ok",
    area: "책상 위",
    severity: "light",
    targets: [
      {
        target_id: "t1",
        category_code: "B-2",
        quantity: "low",
        contents: { liquid: "unknown", food: "visible" },
        bbox: [0.08, 0.25, 0.47, 0.66],
        name: "배달 용기",
        action: "discard_food",
        destination: "음식물 봉투",
        instruction: "남은 음식을 음식물 봉투에 비우고 용기는 헹궈 둬요",
        hint: null,
      },
      {
        target_id: "t2",
        category_code: "D-1",
        quantity: "medium",
        contents: { liquid: "unknown", food: "unknown" },
        bbox: null,
        name: "책 몇 권",
        action: "put_away",
        destination: null,
        instruction: "다 본 책은 덮어서 한쪽에 세워 둬요",
        hint: "읽는 중이면 책상 한쪽, 다 봤으면 책장·선반",
      },
    ],
  };
}
