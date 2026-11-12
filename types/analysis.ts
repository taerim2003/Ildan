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

export const AMOUNTS = ["low", "medium", "high"] as const;
export type Amount = (typeof AMOUNTS)[number];

/** 사진에서 찾은, 치워야 할 물체 하나. 이름은 VLM이 자유롭게 붙인다. */
export type DetectedObject = {
  /** 영어 이름 (예: "poker chips") */
  name: string;
  /** 화면에 보여줄 한국어 이름. 짧은 명사만 (예: "포커 칩") */
  nameKo: string;
};

/** 물체 이름 하나의 최대 길이, 물체 목록의 최대 개수 */
export const MAX_OBJECT_NAME_LENGTH = 40;
export const MAX_OBJECTS = 20;

/** VLM 분석 결과. objects는 영어 이름 기준 중복 없음, 빈 배열 허용. */
export type AnalysisResult = {
  area: Area;
  objects: DetectedObject[];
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
