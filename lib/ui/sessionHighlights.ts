import type { Bbox } from "../../types/analysis";
import type { CoreStep } from "../../types/plan";
import type { CleanSession } from "../../types/session";

export type HighlightBox = { key: string; bbox: Bbox; label: string };

/** 안내와 비교 화면이 같은 대상·이름·원본 bbox를 사용한다. */
export function getStepHighlightBoxes(
	session: CleanSession,
	steps: CoreStep[],
): HighlightBox[] {
	const targets = new Map(
		session.targets.map((target) => [target.target_id, target]),
	);
	const boxes = new Map<string, HighlightBox>();
	for (const step of steps) {
		for (const item of step.items) {
			const bbox = targets.get(item.target_id)?.bbox;
			if (bbox && !boxes.has(item.target_id)) {
				boxes.set(item.target_id, {
					key: item.target_id,
					bbox,
					label: item.name,
				});
			}
		}
	}
	return [...boxes.values()];
}

/** 완료·보류·제외한 미션과 마지막으로 안내 중이던 미션의 구역을 모은다. */
export function getComparisonHighlightBoxes(
	session: CleanSession,
): HighlightBox[] {
	const shownSteps = (session.plan_snapshot?.core_steps ?? []).filter(
		(step) => {
			const state = session.step_states[step.step_id];
			return (
				state === "completed" ||
				state === "deferred" ||
				state === "excluded" ||
				step.step_id === session.current_step_id
			);
		},
	);
	return getStepHighlightBoxes(session, shownSteps);
}
