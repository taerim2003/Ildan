// 청소 진행 계산 (MVP A-06, B-03~B-06, C-09). 화면·저장과 무관한 순수 함수다.
// 모든 함수는 세션을 고치지 않고 새 세션을 돌려준다. 원본 plan_snapshot은 바꾸지 않는다
// (예외: addExtraStep은 extra_steps의 미션 하나를 core_steps로 옮긴다).
// 시각은 호출하는 쪽이 넘긴다 (now: ISO 8601 문자열).

import type { FinishType, StepState } from "../../types/plan";
import type { CleanSession } from "../../types/session";

/** 미션에 대한 사용자 선택: 완료했어요 / 이 미션은 대상이 아니에요 / 지금은 건너뛸게요 */
export type StepAction = "completed" | "excluded" | "deferred";

/**
 * 선택 후 다음 할 일.
 * next_step: 다음 미션으로 / deferred_remaining: 남은 건 보류뿐 (보류 계속하기 또는 마무리 제안) / finish: 마무리(B-06)로
 */
export type AfterAction = "next_step" | "deferred_remaining" | "finish";

export type StepCounts = {
	original: number;
	excluded: number;
	/** 원본 − 대상 제외. 완료율의 분모 */
	effective: number;
	completed: number;
	completed_step_ids: string[];
	excluded_step_ids: string[];
	deferred_step_ids: string[];
};

function stepIds(session: CleanSession): string[] {
	return session.plan_snapshot?.core_steps.map((s) => s.step_id) ?? [];
}

function secondsBetween(fromIso: string, toIso: string): number {
	return Math.max(
		0,
		Math.floor((Date.parse(toIso) - Date.parse(fromIso)) / 1000),
	);
}

/** 열린 활동 구간을 닫고 누적한다. 열린 구간이 없으면 그대로. */
function closeInterval(session: CleanSession, now: string): CleanSession {
	const last = session.activity_intervals.at(-1);
	if (!last || last.ended_at !== null) return session;
	const elapsed = secondsBetween(last.started_at, now);
	return {
		...session,
		activity_intervals: [
			...session.activity_intervals.slice(0, -1),
			{ ...last, ended_at: now, elapsed_seconds: elapsed },
		],
		active_elapsed_seconds: session.active_elapsed_seconds + elapsed,
	};
}

function openInterval(session: CleanSession, now: string): CleanSession {
	return {
		...session,
		activity_intervals: [
			...session.activity_intervals,
			{ started_at: now, ended_at: null, elapsed_seconds: 0 },
		],
	};
}

/** 저장된 상태에서 다시 센다 (클릭마다 더하지 않는다). */
export function countSteps(session: CleanSession): StepCounts {
	const ids = stepIds(session);
	const pick = (state: StepState) =>
		ids.filter((id) => session.step_states[id] === state);
	const completed = pick("completed");
	const excluded = pick("excluded");
	return {
		original: ids.length,
		excluded: excluded.length,
		effective: ids.length - excluded.length,
		completed: completed.length,
		completed_step_ids: completed,
		excluded_step_ids: excluded,
		deferred_step_ids: pick("deferred"),
	};
}

/** 완료율(0~100, 소수 보존). 유효 미션이 0이면 null. 청결도 점수가 아니다. */
export function completionRate(counts: StepCounts): number | null {
	if (counts.effective === 0) return null;
	return (counts.completed / counts.effective) * 100;
}

/** 화면 표시용 정수 완료율. 미완료가 남았는데 반올림으로 100이 되면 99. 유효 미션 0이면 null. */
export function displayCompletionRate(counts: StepCounts): number | null {
	const rate = completionRate(counts);
	if (rate === null) return null;
	const rounded = Math.round(rate);
	return rounded === 100 && counts.completed < counts.effective ? 99 : rounded;
}

/** 지금까지의 활동 시간(초). 열린 구간은 now까지 더한다. 화면 타이머 표시용. */
export function activeSeconds(session: CleanSession, now: string): number {
	const last = session.activity_intervals.at(-1);
	const open =
		last && last.ended_at === null ? secondsBetween(last.started_at, now) : 0;
	return session.active_elapsed_seconds + open;
}

/**
 * 청소 시작 (A-06). ready에서 in_progress로 한 번만 바꾼다.
 * 이미 시작한 세션이면 그대로 돌려준다 (started_at·타이머를 초기화하지 않는다).
 */
export function startSession(session: CleanSession, now: string): CleanSession {
	if (session.state !== "ready" || session.started_at !== null) return session;
	const ids = stepIds(session);
	if (ids.length === 0) return session;
	return openInterval(
		{
			...session,
			state: "in_progress",
			started_at: now,
			current_step_id: ids[0],
			step_states: Object.fromEntries(
				ids.map((id) => [id, "pending" as StepState]),
			),
		},
		now,
	);
}

/** 현재 미션 다음의 pending 미션. 없으면 앞쪽에서 찾는다. */
function nextPending(
	session: CleanSession,
	fromId: string | null,
): string | null {
	const ids = stepIds(session);
	const start = fromId ? ids.indexOf(fromId) + 1 : 0;
	const ordered = [...ids.slice(start), ...ids.slice(0, start)];
	return ordered.find((id) => session.step_states[id] === "pending") ?? null;
}

/**
 * 현재 미션에 선택을 기록한다 (B-03). 진행 중이고 현재 미션이 pending·deferred일 때만 반영한다.
 * 연속 입력이나 이미 처리된 미션에는 아무것도 바꾸지 않는다.
 */
export function applyStepAction(
	session: CleanSession,
	stepId: string,
	action: StepAction,
): { session: CleanSession; next: AfterAction } {
	const state = session.step_states[stepId];
	const actionable =
		session.state === "in_progress" &&
		session.current_step_id === stepId &&
		(state === "pending" || state === "deferred");
	if (!actionable) return { session, next: afterActionOf(session) };

	const updated: CleanSession = {
		...session,
		step_states: { ...session.step_states, [stepId]: action },
	};
	const pendingId = nextPending(updated, stepId);
	const withCurrent: CleanSession = {
		...updated,
		current_step_id: pendingId ?? updated.current_step_id,
	};
	return { session: withCurrent, next: afterActionOf(withCurrent) };
}

function afterActionOf(session: CleanSession): AfterAction {
	const states = stepIds(session).map((id) => session.step_states[id]);
	if (states.includes("pending")) return "next_step";
	if (states.includes("deferred")) return "deferred_remaining";
	return "finish";
}

/** 보류 미션 계속하기. 첫 보류 미션을 현재 미션으로 둔다. */
export function resumeDeferred(session: CleanSession): CleanSession {
	const deferred = stepIds(session).find(
		(id) => session.step_states[id] === "deferred",
	);
	if (session.state !== "in_progress" || !deferred) return session;
	return { ...session, current_step_id: deferred };
}

/** 일시정지 (B-05). 열린 구간을 한 번 닫는다. 중복 입력은 무시. */
export function pauseSession(session: CleanSession, now: string): CleanSession {
	if (session.state !== "in_progress") return session;
	return { ...closeInterval(session, now), state: "paused", paused_at: now };
}

/** 계속하기 (B-05). 같은 현재 미션에서 새 구간만 연다. 중복 입력은 무시. */
export function resumeSession(
	session: CleanSession,
	now: string,
): CleanSession {
	if (session.state !== "paused") return session;
	return openInterval(
		{ ...session, state: "in_progress", paused_at: null },
		now,
	);
}

/** 부분 완료로 마친 세션의 기존 미완료 미션을 원래 순서대로 이어 한다. */
export function resumeUnfinishedSession(
	session: CleanSession,
	now: string,
): CleanSession {
	if (session.state !== "finished") return session;
	const counts = countSteps(session);
	if (counts.completed === 0 || counts.completed >= counts.effective)
		return session;
	const remainingIds = stepIds(session).filter(
		(id) =>
			session.step_states[id] === "pending" ||
			session.step_states[id] === "deferred",
	);
	if (remainingIds.length === 0) return session;
	const states = { ...session.step_states };
	for (const id of remainingIds) states[id] = "pending";
	return openInterval(
		{
			...session,
			state: "in_progress",
			current_step_id: remainingIds[0],
			step_states: states,
			paused_at: null,
			finish_type: null,
			finished_at: null,
			original_core_step_count: null,
			excluded_core_step_count: null,
			effective_core_step_count: null,
			completed_core_step_count: null,
			completed_step_ids: null,
			excluded_step_ids: null,
			deferred_step_ids: null,
			completion_rate: null,
			c_stage: null,
			result_saved_at: null,
		},
		now,
	);
}

/** 완료한 미션이 있는 세션을 후속 촬영 없이 닫고 기록을 보존한다. */
export function closeCompletedSession(
	session: CleanSession,
	now: string,
): CleanSession {
	if (session.state !== "finished" || countSteps(session).completed === 0)
		return session;
	const afterPhotoStatus = session.after_photo_uri ? "captured" : "skipped";
	const savedAt = session.result_saved_at ?? now;
	if (
		session.c_stage === "closed" &&
		session.result_saved_at === savedAt &&
		session.after_photo_status === afterPhotoStatus
	)
		return session;
	return {
		...session,
		c_stage: "closed",
		after_photo_status: afterPhotoStatus,
		result_saved_at: savedAt,
	};
}

/**
 * "하나 더 해볼까요?" 종료된 세션에서 extra_steps의 첫 미션을 core_steps 끝에 붙이고 다시 진행한다.
 * 종료 집계는 지우고, 다음 종료(finishSession) 때 다시 확정한다. 남은 미션이 없으면 그대로 돌려준다.
 */
export function addExtraStep(session: CleanSession, now: string): CleanSession {
	const plan = session.plan_snapshot;
	const next = plan?.extra_steps?.[0];
	if (session.state !== "finished" || !plan || !next) return session;
	return openInterval(
		{
			...session,
			plan_snapshot: {
				...plan,
				core_steps: [...plan.core_steps, next],
				extra_steps: (plan.extra_steps ?? []).slice(1),
			},
			state: "in_progress",
			current_step_id: next.step_id,
			step_states: { ...session.step_states, [next.step_id]: "pending" },
			finish_type: null,
			finished_at: null,
			original_core_step_count: null,
			excluded_core_step_count: null,
			effective_core_step_count: null,
			completed_core_step_count: null,
			completed_step_ids: null,
			excluded_step_ids: null,
			deferred_step_ids: null,
			completion_rate: null,
		},
		now,
	);
}

/**
 * 기본 청소 종료 확정 (B-06). 한 번만 확정하고, 이미 종료됐으면 그대로 돌려준다.
 * 유효 미션 전부 완료 → completed / 남은 미션 있음 → finished_early / 전부 제외 → no_applicable_steps
 */
export function finishSession(
	session: CleanSession,
	now: string,
): CleanSession {
	if (session.state !== "in_progress" && session.state !== "paused")
		return session;
	const closed = closeInterval(session, now);
	const counts = countSteps(closed);
	const finishType: FinishType =
		counts.effective === 0
			? "no_applicable_steps"
			: counts.completed === counts.effective
				? "completed"
				: "finished_early";
	return {
		...closed,
		state: "finished",
		paused_at: null,
		finish_type: finishType,
		finished_at: now,
		original_core_step_count: counts.original,
		excluded_core_step_count: counts.excluded,
		effective_core_step_count: counts.effective,
		completed_core_step_count: counts.completed,
		completed_step_ids: counts.completed_step_ids,
		excluded_step_ids: counts.excluded_step_ids,
		deferred_step_ids: counts.deferred_step_ids,
		completion_rate: completionRate(counts),
		c_stage: counts.completed === 0 ? "closed" : closed.c_stage,
		after_photo_uri: counts.completed === 0 ? null : closed.after_photo_uri,
		after_captured_at: counts.completed === 0 ? null : closed.after_captured_at,
		after_photo_status:
			counts.completed === 0 ? null : closed.after_photo_status,
		result_saved_at: counts.completed === 0 ? null : closed.result_saved_at,
	};
}
