/** 프런트엔드에서 선택하는 청소량. 방 상태의 light나 안내 트랙과 별개다. */
export type CleaningMode = "light" | "thorough";

/** 향후 지시 생성 요청에 사용할 시작 선택값. 기존 API·저장 세션에는 추가하지 않는다. */
export type CleaningStartOptions = {
	cleaningMode: CleaningMode;
	maxSteps: 3 | 7;
};
