// 사진 분석 데이터 계약. 앱(lib/ai)과 중계 서버(server)가 함께 import한다.
// React Native 의존성을 넣지 않는다. 선택지를 바꾸려면 팀에 먼저 묻는다.

export const AMOUNTS = ["low", "medium", "high"] as const;
export type Amount = (typeof AMOUNTS)[number];

export const AREAS = [
	"bed",
	"floor",
	"desk",
	"wardrobe",
	"sofa",
	"table",
	"sink",
	"counter",
	"shelf",
	"chair",
	"entryway",
	"bathroom",
	"other",
] as const;
export type Area = (typeof AREAS)[number];

export const OBJECT_CATEGORIES = [
	"trash",
	"recycling",
	"dishware",
	"laundry",
	"belongings",
	"hazard",
] as const;
export type ObjectCategory = (typeof OBJECT_CATEGORIES)[number];

/** 사진에서 찾은, 치워야 할 물체 하나. 이름은 VLM이 자유롭게 붙인다. */
export type DetectedObject = {
	/** 영어 이름 (예: "poker chips") */
	name: string;
	/** 화면에 보여줄 한국어 이름. 짧은 명사만 (예: "포커 칩") */
	nameKo: string;
	/** 안전한 정리 방법을 고르기 위한 종류 */
	category: ObjectCategory;
};

/** 물체 이름 하나의 최대 길이, 물체 목록의 최대 개수 */
export const MAX_OBJECT_NAME_LENGTH = 40;
export const MAX_OBJECTS = 20;
export const MAX_CLEANING_STEPS = 4;

/** VLM 분석 결과. objects는 영어 이름 기준 중복 없음, 빈 배열 허용. */
export type AnalysisResult = {
	/** 사진 속 구역을 표현한 고정 선택지 */
	area: Area;
	objects: DetectedObject[];
	amount: Amount;
};

/** 분석 결과로 앱이 만든 정리 단계. 한 단계에 실천 지침과 행동 약속을 둔다. */
export type CleaningStep = {
	title: string;
	instruction: string;
	rule: string;
	objects: string[];
};

export type CleaningPlan = {
	area: Area;
	detectedObjects: DetectedObject[];
	steps: CleaningStep[];
};

/** 앱 → 중계 서버 요청 본문 (POST /analyze) */
export type AnalyzeRequest = {
	/** 축소한 JPEG의 base64 (data: 접두어 없음) */
	imageBase64: string;
};

export type AnalyzeErrorCode = "invalid_input" | "analysis_failed";

/** 중계 서버 → 앱 응답 본문 */
export type AnalyzeResponse =
	| { ok: true; result: AnalysisResult }
	| { ok: false; error: AnalyzeErrorCode };
