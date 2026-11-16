// 사진 분석 데이터 계약 (MVP A 명세 v0.3, 3절). 앱(lib/ai)과 중계 서버(server)가 함께 import한다.
// React Native 의존성을 넣지 않는다. 선택지를 바꾸려면 팀에 먼저 묻는다.
// 필드 이름은 명세서의 JSON 키와 같게 snake_case로 쓴다.

/** ok: 정리 대상 1개 이상 / no_target: 판독은 되나 대상 없음 / unreadable: 어둡거나 흐려 판독 불가 */
export const ANALYSIS_STATUSES = ["ok", "no_target", "unreadable"] as const;
export type AnalysisStatus = (typeof ANALYSIS_STATUSES)[number];

/**
 * VLM이 출력할 수 있는 세부 품목 코드 (A 명세 4절).
 * A-5 액체류·C-2 세탁물은 파생 안내, I-1 대형 가구·가전은 제외 품목이라 출력하지 않는다.
 */
export const CATEGORY_CODES = [
  "A-1",
  "A-2",
  "A-3",
  "A-4",
  "B-1",
  "B-2",
  "B-3",
  "B-4",
  "C-1",
  "C-3",
  "C-4",
  "C-5",
  "C-6",
  "D-1",
  "D-2",
  "D-3",
  "D-4",
  "D-5",
  "E-1",
  "E-2",
  "F-1",
  "F-2",
  "F-3",
  "G-1",
  "G-2",
  "G-3",
  "H-1",
  "H-2",
  "H-3",
  "H-4",
] as const;
export type CategoryCode = (typeof CATEGORY_CODES)[number];

/** 대상 묶음 하나의 양 */
export const QUANTITIES = ["low", "medium", "high"] as const;
export type Quantity = (typeof QUANTITIES)[number];

/** visible: 실제로 보임 / not_visible: 충분히 보여 없음을 확인 / unknown: 확인 불가·비적용 */
export const CONTENT_STATES = ["visible", "not_visible", "unknown"] as const;
export type ContentState = (typeof CONTENT_STATES)[number];

/**
 * 방향 보정 원본 사진 기준 정규화 좌표 [x1, y1, x2, y2]. 좌상단 (0,0), 우하단 (1,1).
 * 0 ≤ x1 < x2 ≤ 1, 0 ≤ y1 < y2 ≤ 1. 위치를 모르면 null (B는 전체 사진으로 안내).
 */
export type Bbox = [number, number, number, number];

/** 정리 대상 하나 (개별 물건 또는 같은 세부 품목의 가까운 묶음) */
export type Target = {
  /** 현재 응답 안에서 유일한 ID (예: "t1") */
  target_id: string;
  category_code: CategoryCode;
  quantity: Quantity;
  contents: { liquid: ContentState; food: ContentState };
  bbox: Bbox | null;
};

/** 구역명 area의 길이 제한 (앞뒤 공백 제거 후) */
export const AREA_MIN_LENGTH = 1;
export const AREA_MAX_LENGTH = 30;

/**
 * VLM 분석 결과.
 * area는 짧은 한국어 구역명 (예: "책상 위"). ok는 targets 1개 이상, 나머지는 빈 배열.
 */
export type AnalysisResult =
  | { status: "ok"; area: string; targets: Target[] }
  | { status: "no_target"; area: string; targets: [] }
  | { status: "unreadable"; area: null; targets: [] };

/** 앱 → 중계 서버 요청 본문 (POST /analyze). 구역명·방 종류·이전 사진은 보내지 않는다. */
export type AnalyzeRequest = {
  /** 방향 보정 사진을 같은 범위·비율로 축소한 JPEG의 base64 (data: 접두어 없음) */
  imageBase64: string;
};

export type AnalyzeErrorCode = "invalid_input" | "analysis_failed";

/** 중계 서버 → 앱 응답 본문. unreadable도 정상 분석 결과라 ok: true로 온다. */
export type AnalyzeResponse =
  | { ok: true; result: AnalysisResult }
  | { ok: false; error: AnalyzeErrorCode };
