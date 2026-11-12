// 서버 없이 화면 작업을 할 때 쓰는 가짜 분석 결과. EXPO_PUBLIC_USE_MOCK_AI=1이면 analyzePhoto가 이걸 쓴다.

import {
  AREAS_BY_ROOM,
  type AnalysisResult,
  type RoomType,
} from "../../types/analysis";

const MOCK_DELAY_MS = 800;

export async function analyzePhotoMock(
  _uri: string,
  roomType: RoomType,
): Promise<AnalysisResult> {
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
  return {
    area: AREAS_BY_ROOM[roomType][0],
    objects: [
      { name: "plastic water bottle", nameKo: "플라스틱 물병" },
      { name: "hoodie", nameKo: "후드티" },
      { name: "instant noodle cup", nameKo: "컵라면 용기" },
    ],
    amount: "medium",
  };
}
