// 사진 분석 데이터 계약. 앱(lib/ai)과 중계 서버(server)가 함께 import한다.
// React Native 의존성을 넣지 않는다. 선택지를 바꾸려면 팀에 먼저 묻는다.

export const ROOM_TYPES = [
  "bedroom",
  "living_room",
  "kitchen",
  "workspace",
] as const;
export type RoomType = (typeof ROOM_TYPES)[number];

// 방 종류별 세부 구역 선택지 (임시 초안)
export const AREAS_BY_ROOM = {
  bedroom: ["bed", "floor_by_bed", "desk", "wardrobe_front"],
  living_room: ["sofa", "coffee_table", "floor", "tv_area"],
  kitchen: ["sink", "countertop", "dining_table", "floor"],
  workspace: ["desk_surface", "under_desk", "shelf", "chair"],
} as const satisfies Record<RoomType, readonly string[]>;
export type Area = (typeof AREAS_BY_ROOM)[RoomType][number];

export const CATEGORIES = ["trash", "clothes", "dishes", "misc"] as const;
export type Category = (typeof CATEGORIES)[number];

export const AMOUNTS = ["low", "medium", "high"] as const;
export type Amount = (typeof AMOUNTS)[number];

/** VLM 분석 결과. categories는 중복 없음, 빈 배열 허용. */
export type AnalysisResult = {
  area: Area;
  categories: Category[];
  amount: Amount;
};

/** 앱 → 중계 서버 요청 본문 (POST /analyze) */
export type AnalyzeRequest = {
  roomType: RoomType;
  /** 축소한 JPEG의 base64 (data: 접두어 없음) */
  imageBase64: string;
};

export type AnalyzeErrorCode = "invalid_input" | "analysis_failed";

/** 중계 서버 → 앱 응답 본문 */
export type AnalyzeResponse =
  | { ok: true; result: AnalysisResult }
  | { ok: false; error: AnalyzeErrorCode };
