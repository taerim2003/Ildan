import type { CleanSession } from "../../types/session";
import { countSteps } from "./progress";

// 최초 모드의 상한(light 3 / thorough 7)과 독립적인 추가 제안 기준이다.
export const ADDITIONAL_CLEANING_LIMIT = 6;

export function getAdditionalCleaningAvailability() {
	// TODO(additional-cleaning-api): AI가 검증한 미수행 작업 여부와 연동한다.
	// 기존 /analyze 응답에는 이 값이 없다. extra_steps나 의지 레벨로 추정하지 않는다.
	return { hasRemainingTasks: false };
}

export function getAdditionalCleaningState(
	session: CleanSession,
	hasRemainingTasks: boolean,
) {
	const counts = countSteps(session);
	const completedSteps = counts.completed;
	const totalSteps = counts.effective;
	// 현재 저장 모델은 세션의 모든 수행 단계를 core_steps / step_states에 보관한다.
	const totalCompletedSteps = counts.completed;
	const canSuggestAdditionalCleaning =
		completedSteps === totalSteps &&
		totalCompletedSteps < ADDITIONAL_CLEANING_LIMIT &&
		hasRemainingTasks;
	const availableAdditionalSteps = Math.max(
		0,
		Math.min(2, ADDITIONAL_CLEANING_LIMIT - totalCompletedSteps),
	);
	return {
		completedSteps,
		totalSteps,
		totalCompletedSteps,
		remainingSteps: Math.max(0, totalSteps - completedSteps),
		isGoalComplete: totalSteps > 0 && completedSteps === totalSteps,
		canSuggestAdditionalCleaning:
			session.state === "finished" &&
			completedSteps > 0 &&
			canSuggestAdditionalCleaning,
		availableAdditionalSteps,
	};
}

/** 향후 별도 지시 생성 API에 연결할 프런트엔드 컨텍스트. 현재 API에는 전송하지 않는다. */
export function prepareAdditionalCleaningRequest(
	session: CleanSession,
	hasRemainingTasks: boolean,
) {
	const state = getAdditionalCleaningState(session, hasRemainingTasks);
	if (!state.canSuggestAdditionalCleaning) return null;
	const completedIds = new Set(countSteps(session).completed_step_ids);
	const existingIds = new Set(
		session.plan_snapshot?.core_steps.map((step) => step.step_id),
	);
	return {
		sessionId: session.session_id,
		beforePhotoUri: session.before_photo_uri,
		completedTaskIds: [...completedIds],
		completedTasks:
			session.plan_snapshot?.core_steps.filter((step) =>
				completedIds.has(step.step_id),
			) ?? [],
		// 후보 컨텍스트일 뿐, 유효한 잔여 작업이라는 판정이나 새 지시로 사용하지 않는다.
		remainingCandidates:
			session.plan_snapshot?.extra_steps?.filter(
				(step) => !existingIds.has(step.step_id),
			) ?? [],
		totalCompletedSteps: state.totalCompletedSteps,
		requestAdditionalCleaning: true,
		maxAdditionalSteps: state.availableAdditionalSteps,
	};
}
