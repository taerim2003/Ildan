export const HOME_COPY = {
	greetingWithName: (nickname: string) =>
		`${nickname}님 반가워요!\n오늘은 한 곳만 쓱싹해볼까요?`,
	completionWithName: (nickname: string) =>
		`오늘도 한 걸음 나아간 ${nickname || "당신"},\n정말 수고했어요.`,
	nicknameTitle: "어떻게 불러드릴까요?",
	nicknameDescription: "닉네임을 저장하면 다음에도 기억할게요.",
	nicknamePlaceholder: "닉네임을 입력해 주세요",
	inputNickname: "닉네임을 입력해 주세요.",
	saveAndContinue: "저장하고 시작하기",
	saveFailed: "닉네임을 저장하지 못했어요. 다시 시도해 주세요.",
	loadFailed: "저장된 닉네임을 불러오지 못했어요.",
	cancel: "취소",
	save: "저장",
} as const;
