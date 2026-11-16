// 기본 계획 생성 (MVP B 명세 v0.3, B-01). AI를 부르지 않는 순수 함수다.
// 같은 입력이면 항상 같은 계획을 만든다 (A-05 재시도 시 같은 계획).

import type { Target } from "../../types/analysis";
import type {
  CoreStep,
  OptionalTask,
  PlanInput,
  PlanSnapshot,
  StepCategoryCode,
} from "../../types/plan";
import {
  DIFFICULTY_MINUTE_BOUNDS,
  type Difficulty,
  DISCARD_GROUP,
  KITCHEN_GROUP,
  OPTIONAL_TASK_SOURCES,
  ORDER_RANK_BY_GROUP,
  ORGANIZE_RATIO_BUMP,
  RULES_VERSION,
  STEP_INSTRUCTIONS,
  TIME_RULES,
  validateRules,
} from "./rules";

/**
 * no_applicable_targets: 계획에 적용할 대상이 없음 (미시작 안내, 재생성 반복 금지)
 * invalid_input: 대상 ID 중복·알 수 없는 코드 등 입력 오류
 * rules_error: 규칙 설정 누락·오류
 */
export type BuildPlanError = "no_applicable_targets" | "invalid_input" | "rules_error";

export type BuildPlanResult =
  | { ok: true; plan: PlanSnapshot }
  | { ok: false; error: BuildPlanError };

const CONTENT_CHECK_CODE: StepCategoryCode = "A-5";

function groupOf(code: StepCategoryCode): string {
  return code.slice(0, 1);
}

function compareCodes(a: StepCategoryCode, b: StepCategoryCode): number {
  const rank = ORDER_RANK_BY_GROUP[groupOf(a)] - ORDER_RANK_BY_GROUP[groupOf(b)];
  return rank !== 0 ? rank : a.localeCompare(b);
}

function byTargetId(a: Target, b: Target): number {
  return a.target_id.localeCompare(b.target_id, undefined, { numeric: true });
}

function stepFor(code: StepCategoryCode, targets: Target[]): CoreStep {
  return {
    step_id: `step-${code}`,
    category_code: code,
    target_ids: [...targets].sort(byTargetId).map((t) => t.target_id),
    instruction: STEP_INSTRUCTIONS[code],
  };
}

/** 미션 하나의 시간 범위(초) = 연결 대상 묶음별 범위의 합 */
function stepSeconds(code: StepCategoryCode, targets: Target[]): [number, number] {
  let min = 0;
  let max = 0;
  for (const target of targets) {
    const [tMin, tMax] = TIME_RULES[code][target.quantity];
    min += tMin;
    max += tMax;
  }
  return [min, max];
}

function difficultyOf(
  minMinutes: number,
  maxMinutes: number,
  steps: CoreStep[],
): Difficulty {
  const middle = (minMinutes + maxMinutes) / 2;
  let difficulty: Difficulty =
    middle <= DIFFICULTY_MINUTE_BOUNDS.easyMax
      ? "easy"
      : middle <= DIFFICULTY_MINUTE_BOUNDS.normalMax
        ? "normal"
        : "hard";

  // 정리 미션 비율 N3 / (N1 + N2 + N3). 내용물 확인(A-5)은 실제 미션이므로 버릴 것(N1)으로 센다.
  const organize = steps.filter((s) => {
    const group = groupOf(s.category_code);
    return group !== DISCARD_GROUP && group !== KITCHEN_GROUP;
  }).length;
  if (difficulty === "normal" && organize / steps.length >= ORGANIZE_RATIO_BUMP) {
    difficulty = "hard";
  }
  return difficulty;
}

function optionalTasksFor(targets: Target[]): OptionalTask[] {
  const tasks: OptionalTask[] = [];
  for (const [kind, codes] of Object.entries(OPTIONAL_TASK_SOURCES)) {
    const matched = targets.filter((t) => {
      if (!codes.includes(t.category_code)) return false;
      // 음식물 배출: A-3 외에는 음식이 보이거나 확인이 필요한 경우만 후보로 둔다.
      if (kind === "food_waste" && t.category_code !== "A-3") {
        return t.contents.food !== "not_visible";
      }
      return true;
    });
    if (matched.length > 0) {
      tasks.push({
        kind: kind as OptionalTask["kind"],
        target_ids: matched.sort(byTargetId).map((t) => t.target_id),
      });
    }
  }
  return tasks;
}

/**
 * A의 분석 대상(targets)으로 기본 계획을 만든다.
 * - 1미션 = 같은 세부 품목(같은 행동·목적지)의 대상 묶음. 같은 대상을 두 미션에 넣지 않는다.
 * - 액체가 실제로 보이는 대상에만 내용물 확인(A-5) 미션을 해당 대상의 첫 미션 바로 앞에 둔다.
 * - 후속 안내(optional_tasks)는 기본 시간·난이도·완료율에 넣지 않는다.
 */
export function buildPlan(input: PlanInput): BuildPlanResult {
  if (validateRules().length > 0) return { ok: false, error: "rules_error" };

  const ids = new Set<string>();
  for (const target of input.targets) {
    if (ids.has(target.target_id) || !TIME_RULES[target.category_code]) {
      return { ok: false, error: "invalid_input" };
    }
    ids.add(target.target_id);
  }
  if (input.targets.length === 0) {
    return { ok: false, error: "no_applicable_targets" };
  }

  // 세부 품목별로 묶어 기본 순서대로 미션을 만든다.
  const byCode = new Map<StepCategoryCode, Target[]>();
  for (const target of input.targets) {
    const list = byCode.get(target.category_code) ?? [];
    list.push(target);
    byCode.set(target.category_code, list);
  }
  const codes = [...byCode.keys()].sort(compareCodes);
  const steps: CoreStep[] = codes.map((code) => stepFor(code, byCode.get(code) ?? []));

  // 내용물 확인(A-5) 선행 미션
  const liquidTargets = input.targets.filter((t) => t.contents.liquid === "visible");
  if (liquidTargets.length > 0) {
    const liquidIds = new Set(liquidTargets.map((t) => t.target_id));
    const firstIndex = steps.findIndex((s) => s.target_ids.some((id) => liquidIds.has(id)));
    steps.splice(firstIndex, 0, stepFor(CONTENT_CHECK_CODE, liquidTargets));
  }

  // 예상 시간
  let minSeconds = 0;
  let maxSeconds = 0;
  for (const code of codes) {
    const [min, max] = stepSeconds(code, byCode.get(code) ?? []);
    minSeconds += min;
    maxSeconds += max;
  }
  if (liquidTargets.length > 0) {
    const [min, max] = stepSeconds(CONTENT_CHECK_CODE, liquidTargets);
    minSeconds += min;
    maxSeconds += max;
  }
  const estimatedMin = Math.max(1, Math.floor(minSeconds / 60));
  const estimatedMax = Math.max(estimatedMin, Math.ceil(maxSeconds / 60));

  return {
    ok: true,
    plan: {
      plan_id: `plan-${input.analysis_request_id}`,
      rules_version: RULES_VERSION,
      core_steps: steps,
      optional_tasks: optionalTasksFor(input.targets),
      difficulty: difficultyOf(estimatedMin, estimatedMax, steps),
      estimated_minutes_min: estimatedMin,
      estimated_minutes_max: estimatedMax,
    },
  };
}
