import type { MotivationLevel } from "../db/cleaningMotivation";

export const MOTIVATION_QUESTIONS = [
	{
		question: "청소에 대한 나의 생각은",
		options: [
			"청소는 생각만 해도 부담스럽고, 지금은 하고 싶지 않아요.",
			"해야 한다고 생각하지만 자주 미루게 돼요.",
			"청소로 공간을 바꾸고 싶고, 적극적으로 해보고 싶어요.",
		],
	},
	{
		question: "내가 지금 청소한다면,",
		options: [
			"시작할 마음이 잘 생기지 않아, 아주 작은 계기가 필요해요.",
			"필요성은 느끼지만 혼자서는 미루게 돼요. 구체적인 안내가 있으면 해볼 수 있어요.",
			"시작할 마음이 있고, 안내에 따라 여러 단계를 이어가고 싶어요.",
		],
	},
	{
		question: "쓱싹에게 바라는 청소 제안은",
		options: [
			"부담 없이 해볼 수 있는 아주 작은 행동 하나",
			"미루지 않도록 도와주는 짧고 구체적인 단계",
			"공간의 변화를 느낄 수 있는 단계별 계획",
		],
	},
] as const;

export const MOTIVATION_GUIDE_PROMPT: Record<MotivationLevel, string> = {
	low: "지금은 이 작은 행동 하나면 충분해요.\n부담 없이 시작해봐요.",
	medium:
		"미루지 않도록 이 단계만 차근차근 해봐요.\n필요한 행동을 구체적으로 안내할게요.",
	high: "공간의 변화를 떠올리며 이 단계를 마쳐봐요.\n다음 단계도 이어가봐요.",
};

export const MOTIVATION_ONBOARDING_COPY = {
	description: (nickname: string) => `${nickname}님을 위한 청소 단계를 추천해드릴게요.`,
	next: "다음",
	finish: "답변 완료",
	selectOption: "선택지를 골라주세요.",
	saveFailed: "답변을 저장하지 못했어요. 다시 시도해 주세요.",
	privacyTitle: "쓱싹과 함께라면 걱정없어요",
	privacyMessage: (nickname: string) =>
		`모든 촬영 사진은 ${nickname}님만 볼 수 있어요.`,
	privacyContinue: "확인했어요",
} as const;
