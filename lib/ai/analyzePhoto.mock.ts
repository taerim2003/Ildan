// 서버 없이 화면 작업을 할 때 쓰는 가짜 분석 결과. EXPO_PUBLIC_USE_MOCK_AI=1이면 analyzePhoto가 이걸 쓴다.
// 내용은 A 명세 v0.3의 성공 응답 예시와 같다.

import type { AnalysisResult } from "../../types/analysis";

const MOCK_DELAY_MS = 800;

export async function analyzePhotoMock(_uri: string): Promise<AnalysisResult> {
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
  return {
    status: "ok",
    area: "책상 위",
    targets: [
      {
        target_id: "t1",
        category_code: "B-2",
        quantity: "low",
        contents: { liquid: "unknown", food: "visible" },
        bbox: [0.08, 0.25, 0.47, 0.66],
      },
      {
        target_id: "t2",
        category_code: "D-1",
        quantity: "medium",
        contents: { liquid: "unknown", food: "unknown" },
        bbox: null,
      },
    ],
  };
}
