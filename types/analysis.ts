// 사진 분석 데이터 계약 (MVP A 명세 v0.3, 3절 + 물체별 문구·심각도 확장 2026-11-16). 앱(lib/ai)과 중계 서버(server)가 함께 import한다.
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

/** 세부 품목 코드의 한국어 이름 (프롬프트, 물체 이름 대체에 쓴다) */
export const CATEGORY_NAMES: Record<CategoryCode, string> = {
  "A-1": "일반 쓰레기",
  "A-2": "재활용품",
  "A-3": "음식물 쓰레기",
  "A-4": "빈 용기와 포장재",
  "B-1": "식기와 조리도구",
  "B-2": "음식이 남은 용기",
  "B-3": "식재료와 식품",
  "B-4": "주방 소형 물건",
  "C-1": "옷",
  "C-3": "수건과 패브릭",
  "C-4": "침구",
  "C-5": "신발",
  "C-6": "가방과 패션 소품",
  "D-1": "책과 잡지",
  "D-2": "문서와 종이",
  "D-3": "문구류",
  "D-4": "장난감",
  "D-5": "취미와 운동용품",
  "E-1": "전자기기",
  "E-2": "전선과 충전기",
  "F-1": "화장품",
  "F-2": "세면과 위생용품",
  "F-3": "약과 의료용품",
  "G-1": "청소용품",
  "G-2": "세제와 관리용품",
  "G-3": "공구와 수리용품",
  "H-1": "반려동물용품",
  "H-2": "식물과 원예용품",
  "H-3": "장식품과 소품",
  "H-4": "생활 잡화",
};

/** 방 전체 정리 상태. heavy면 분리 없이 "일단 담기" 식으로 미션을 줄인다. */
export const SEVERITIES = ["light", "heavy"] as const;
export type Severity = (typeof SEVERITIES)[number];

/**
 * 대상을 치우는 행동. 미션은 같은 행동(+목적지)끼리 묶는다.
 * discard: 일반 쓰레기봉투 / discard_food: 음식물 / recycle: 분리배출 / to_sink: 개수대로 /
 * to_laundry: 빨래통으로 / put_away: 제자리·수납 / gather: 한곳에 모아 쌓기 / straighten: 그 자리에서 정돈
 */
export const ACTIONS = [
  "discard",
  "discard_food",
  "recycle",
  "to_sink",
  "to_laundry",
  "put_away",
  "gather",
  "straighten",
] as const;
export type Action = (typeof ACTIONS)[number];

/** 물체 이름·목적지·문장의 최대 길이 (앞뒤 공백 제거 후) */
export const NAME_MAX_LENGTH = 20;
export const DESTINATION_MAX_LENGTH = 20;
export const INSTRUCTION_MAX_LENGTH = 80;

/** visible: 실제로 보임 / not_visible: 충분히 보여 없음을 확인 / unknown: 확인 불가·비적용 */
export const CONTENT_STATES = ["visible", "not_visible", "unknown"] as const;
export type ContentState = (typeof CONTENT_STATES)[number];

/**
 * 방향 보정 원본 사진 기준 정규화 좌표 [x1, y1, x2, y2]. 좌상단 (0,0), 우하단 (1,1).
 * 0 ≤ x1 < x2 ≤ 1, 0 ≤ y1 < y2 ≤ 1. 위치를 모르면 null (B는 전체 사진으로 안내).
 */
export type Bbox = [number, number, number, number];

/**
 * 치웠을 때 사진이 얼마나 달라 보이는지 (VLM 판단). 청소 의지가 낮은 트랙이 할 일을 몇 개만 고를 때 쓴다.
 * 값이 없거나 틀리면 medium으로 본다.
 */
export const IMPACTS = ["high", "medium", "low"] as const;
export type Impact = (typeof IMPACTS)[number];

/** 정리 대상 하나 (개별 물건 또는 같은 세부 품목의 가까운 묶음) */
export type Target = {
  /** 현재 응답 안에서 유일한 ID (예: "t1") */
  target_id: string;
  category_code: CategoryCode;
  quantity: Quantity;
  contents: { liquid: ContentState; food: ContentState };
  bbox: Bbox | null;
  /** 화면에 보여줄 짧은 한국어 이름 (예: "바나나 껍질"). VLM 값이 틀리면 품목 이름으로 대체 */
  name: string;
  action: Action;
  /**
   * 옮길 곳의 짧은 한국어 이름. 사진에 보이는 곳(예: "펜꽂이")이나
   * 어디나 있는 여섯 곳(쓰레기봉투·음식물 봉투·분리배출함·개수대·빨래통·옷장)만. 그 외에는 null
   */
  destination: string | null;
  /** 이 물체를 치우는 방법, 해요체 한 문장. VLM 값이 틀리면 null이고 앱이 행동별 기본 문구를 쓴다 */
  instruction: string | null;
  /** 치웠을 때 사진이 얼마나 달라 보이는지 */
  impact: Impact;
};

/** 구역명 area의 길이 제한 (앞뒤 공백 제거 후) */
export const AREA_MIN_LENGTH = 1;
export const AREA_MAX_LENGTH = 30;

/**
 * VLM 분석 결과.
 * area는 짧은 한국어 구역명 (예: "책상 위"). ok는 targets 1개 이상, 나머지는 빈 배열.
 * severity는 방 전체 정리 상태. unreadable이면 null.
 */
export type AnalysisResult =
  | { status: "ok"; area: string; severity: Severity; targets: Target[] }
  | { status: "no_target"; area: string; severity: Severity; targets: [] }
  | { status: "unreadable"; area: null; severity: null; targets: [] };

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
