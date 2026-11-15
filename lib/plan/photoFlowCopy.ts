import type { AnalyzeErrorReason } from "../ai/analyzePhoto";

export const PHOTO_FLOW_COPY = {
	continueButton: "사진으로 청소 단계 만들기",
	analyzingButton: "사진을 살펴보고 있어요...",
	analyzingHint: "사진에서 정리할 물건을 찾고 있어요. 잠시만 기다려 주세요.",
	unknownError: "사진을 분석하지 못했어요. 다시 시도해 주세요.",
	analysisErrors: {
		config: "사진 분석 서버가 설정되지 않았어요.",
		image: "사진을 읽지 못했어요. 다시 촬영해 주세요.",
		network: "분석 서버에 연결할 수 없어요. 인터넷 연결을 확인해 주세요.",
		timeout: "사진 분석이 오래 걸리고 있어요. 다시 시도해 주세요.",
		server: "사진 분석에 실패했어요. 잠시 후 다시 시도해 주세요.",
		invalid_result: "사진 분석 결과를 확인할 수 없어요. 다시 촬영해 주세요.",
	} satisfies Record<AnalyzeErrorReason, string>,
} as const;

export const GUIDE_COPY = {
	areaLabel: "사진 속 구역",
	areas: {
		bed: "침대 위",
		floor: "바닥",
		desk: "책상 위",
		wardrobe: "옷장 주변",
		sofa: "소파 위",
		table: "테이블 위",
		sink: "싱크대 주변",
		counter: "조리대 위",
		shelf: "선반 주변",
		chair: "의자 위",
		entryway: "현관 주변",
		bathroom: "욕실 주변",
		other: "정리할 구역",
	},
	objectsLabel: "사진에서 찾은 물건",
	actionRuleLabel: "오늘의 행동 약속",
	missingPlan: "청소 단계를 불러오지 못했어요. 사진을 다시 찍어주세요.",
	unknownObjects: "분석된 물건이 없어요",
} as const;
