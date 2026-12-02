export const PHOTO_FLOW_COPY = {
	afterCaptureHint: "청소 전 사진과 비슷한 구도로 촬영해 주세요",
	afterCaptureTitle: "청소가 끝난 구역을 촬영해 주세요",
	afterCaptureScreenTitle: "청소 완료 구역을 촬영해주세요",
	afterPhotoContinueButton: "전후 모습 비교하기",
	saveAfterPhotoButton: "사진 저장하기",
	recordAfterPhotoButton: "청소 후 사진 추가하기",
	recordAfterPhotoChangeButton: "청소 후 사진 변경하기",
	photoSourceTitle: "사진을 어떻게 추가할까요?",
	photoSourceChangeTitle: "사진을 어떻게 변경할까요?",
	takeAfterPhoto: "카메라로 촬영하기",
	chooseAfterPhoto: "사진첩에서 선택하기",
	cancelPhotoSource: "취소",
	addAfterPhotoFailed: "사진을 추가하지 못했어요. 다시 시도해 주세요.",
	changeAfterPhotoFailed:
		"사진을 변경하지 못했어요. 기존 사진은 유지돼요. 다시 시도해 주세요.",
	afterPhotoSkipButton: "다음에 할게요",
	retakeAfterButton: "다시 촬영하기",
	afterPhotoSubtitle: "정리한 구역을 같은 위치에서 찍어주세요",
	afterPreviewTitle: "청소 후 사진 확인",
	captureHint: "원하는 구역을 프레임에 맞춰 촬영해 주세요",
	captureTitle: "작은 구역 하나면 충분해요",
	captureSubtitle: "지금 정리하고 싶은 곳을 비춰주세요",
	continueButton: "청소 시작하기",
	previewHint: "사진이 흐리거나 구역이 잘리지 않았는지 확인해주세요",
	previewTitle: "사진 미리보기",
	previewSubtitle: "촬영한 사진을 확인해 주세요",
	retakeButton: "다시 촬영",
	permissionLoading: "카메라를 준비하고 있어요",
	permissionTitle: "카메라 권한이 필요해요",
	permissionDescription:
		"치우고 싶은 구역을 촬영하려면 카메라 접근을 허용해 주세요",
	webPermissionHint:
		"브라우저 주소창의 사이트 설정에서 카메라를 허용한 뒤 다시 열어주세요",
	permissionAction: "카메라 사용 허용",
	permissionSettings: "설정 열기",
	permissionBack: "처음 화면으로",
	captureFailed: "사진을 찍지 못했어요 다시 시도해 주세요",
	backAccessibilityLabel: "처음 화면으로 돌아가기",
	captureAccessibilityLabel: "사진 찍기",
} as const;

export const FLOW_COPY = {
	areaPrompt: "사진에 담긴 구역이 맞는지 확인해 주세요",
	retake: "다시 촬영",
	confirmArea: "이대로 할게요",
	areaInputLabel: "사진에서 찾은 구역",
	areaInputHint: "구역 이름은 1~30자로 입력해 주세요",
	noTargetNotSaved:
		"사진에서 정리할 대상을 찾지 못했어요 이번 활동은 기록에 저장하지 않았어요",
	todayArea: "오늘 정리할 구역",
	missionPreviewTitle: "오늘의 쓱싹 미션",
	/** 시작 전에 알려 주는 실제 기본 미션 수 */
	plannedSteps: (count: number) => `${count}단계`,
	missionStepUnit: "단계",
	oneSmallStep: "딱 한 걸음만 함께해요!",
	stepByStep: "한 단계씩 차근차근 함께해요!",
	startNow: "지금 시작하기",
	startingCleaning: "청소 단계를 준비하고 있어요",
	estimatedRange: (min: number, max: number) => `${min}–${max}분 예상`,
	pauseTitle: "잠시 멈출까요?",
	pauseDescription: "지금까지도 충분히 잘하고 있어요",
	continueCleaning: "계속하기",
	finishHere: "여기서 마무리하기",
	compareTitle: (nickname: string) =>
		nickname
			? `오늘도 수고한 ${nickname}님,\n정말 멋진걸요?`
			: "오늘도 수고한 당신,\n정말 멋진걸요?",
	compareDescription: "정리 전후의 모습을 한눈에 확인해 봐요",
	before: "청소 전",
	after: "청소 후",
	achievementDescription: "작은 정리로 더 편안한 공간이 됐어요",
	completed: "단계 완료",
	stepCompletion: "달성",
	stepCount: (completed: number, total: number) => `${completed}/${total}단계`,
	doneButton: "완료했어요",
	skipStep: "넘어갈래요",
	saveRecord: "기록 저장하기",
	savingRecord: "기록을 저장하고 있어요",
	finishToday: "오늘은 여기까지",
	finishCleaningHere: "여기서 마무리하기",
	noApplicableMissions: "적용할 미션 없음",
	recordTitle: "오늘의 기록을 남겨보세요",
	recordDescription: "해낸 순간을 이미지로 간직해요",
	myRecord: "나의 청소 기록",
	logTitleForDate: (year: number, month: number, day: number) =>
		`${String(year).slice(-2)}.${String(month).padStart(2, "0")}.${String(
			day,
		).padStart(2, "0")}. 청소로그`,
	logTitleAccessibility: "청소 기록 제목",
	todayLog: "오늘 해낸 일",
	allStepsDone: "모두 해냈어요",
	allDone: "오늘은 여기까지 해냈어요",
	noSteps: "오늘은 쉬어가기로 한 것도 괜찮아요",
	elapsedMinutes: (minutes: number) => `${minutes}분`,
	loadingRecord: "청소 기록을 불러오고 있어요",
	recordNotFound: "저장된 기록을 찾을 수 없어요",
	recordsTitle: "나의 청소 기록",
	recordsEyebrowFor: (nickname: string) =>
		nickname
			? `🧺 차곡차곡 모인 ${nickname}의 이야기`
			: "🧺 차곡차곡 모인 순간",
	recordsDescription: "조금씩 해낸 순간들이 포근하게 모였어요",
	noRecords: "아직 저장된 청소 기록이 없어요",
	calendarView: "달력으로 보기",
	cardView: "카드로 보기",
	favoritesView: "하트 모음",
	noFavoriteRecords: "하트를 눌러 간직한 기록이 여기에 모여요",
	addFavoriteRecord: "즐겨찾기 기록으로 표시",
	removeFavoriteRecord: "즐겨찾기 기록에서 해제",
	openRecords: "지난 청소 기록",
	recordFinishToday: "돌아가기",
	recordReturnHome: "처음으로",
	saveFailed: "청소 기록을 저장하지 못했어요 다시 시도해 주세요",
} as const;

export const GUIDE_COPY = {
	zeroCompletionThanks: "오늘도 접속해줘서 고마워요",
	goalProgress: (completed: number, total: number, complete: boolean) =>
		`오늘의 목표 ${completed}/${total}단계 완료${complete ? "!" : ""}`,
	partialCompletionTitle: (completed: number) =>
		`오늘도 ${completed}단계나 해냈어요!`,
	partialCompletionDescription: [
		"모두 끝내지 않아도 괜찮아요.",
		"오늘의 노력도 소중해요.",
	],
	fullCompletionTitle: "오늘의 청소를 완료했어요!",
	fullCompletionDescription: "여기까지 해낸 것만으로도 충분해요.",
	completionHome: "🏠 메인 화면으로",
	todayRecord: "🔖 오늘의 기록",
	resumeRemainingSteps: (remaining: number) =>
		`🧹 남은 ${remaining}단계 이어하기`,
	additionalCleaningTitle: "조금 더 정리해보고 싶나요?",
	additionalCleaningDescription: "여유가 있다면 조금만 더 도전할 수 있어요.",
	additionalCleaningButton: (steps: number) => `+ ${steps}단계 더 도전하기`,
	additionalCleaningNotReady:
		"추가 청소 안내를 준비 중이에요. 오늘 해낸 청소는 그대로 남아 있어요.",
	resumeFailed: "남은 청소 단계를 불러오지 못했어요. 다시 시도해 주세요.",
	finishedStepCount: (completed: number, total: number) =>
		`${completed}/${total}단계 완료!`,
	stepCheerMessages: [
		"멋진데요?",
		"조금만 더 힘내요",
		"거의 다 왔어요",
		"한 걸음만 더!",
	],
	/** track2는 매 미션 응원하므로 짧고 담백하게 */
	stepCheerMessagesTrack2: ["좋아요!", "하나 끝냈어요!", "잘하고 있어요!"],
	/** 마친 뒤 남은 미션(extra_steps)을 하나 더 꺼내는 버튼 */
	oneMoreStep: "조금 더 해볼까요?",
} as const;
