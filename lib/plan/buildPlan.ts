// 기본 계획 생성 (MVP B 명세 v0.3 B-01 + 물체별 문구·심각도 확장). AI를 부르지 않는 순수 함수다.
// 같은 입력이면 항상 같은 계획을 만든다 (A-05 재시도 시 같은 계획).
// 미션은 같은 행동(+목적지)끼리 묶는다. heavy면 버릴 것·정리할 것을 크게 합쳐 미션 수를 줄인다.

import type { Action, Target } from "../../types/analysis";
import {
  type CoreStep,
  OPTIONAL_TASK_KINDS,
  type OptionalTask,
  type OptionalTaskKind,
  type PlanInput,
  type PlanSnapshot,
  type StepItem,
} from "../../types/plan";
import {
  ACTION_DEFAULT_INSTRUCTIONS,
  ACTION_ORDER,
  DIFFICULTY_MINUTE_BOUNDS,
  type Difficulty,
  HEAVY_ACTION,
  HEAVY_INSTRUCTIONS,
  HEAVY_ITEM_INSTRUCTIONS,
  HEAVY_TITLES,
  OPTIONAL_TASK_SOURCES,
  RULES_VERSION,
  stepTitle,
  TIME_RULES,
  validateRules,
} from "./rules";

/**
 * no_applicable_targets: 계획에 적용할 대상이 없음 (미시작 안내, 재생성 반복 금지)
 * invalid_input: 대상 ID 중복 등 입력 오류
 * rules_error: 규칙 설정 누락·오류
 */
export type BuildPlanError = "no_applicable_targets" | "invalid_input" | "rules_error";

export type BuildPlanResult =
  | { ok: true; plan: PlanSnapshot }
  | { ok: false; error: BuildPlanError };

/** 목적지가 미션을 가르는 행동. 나머지는 행동 자체에 목적지가 정해져 있다 (예: to_sink → 개수대). */
const DESTINATION_ACTIONS: readonly Action[] = ["put_away", "gather"];

type Group = { action: Action; destination: string | null; targets: Target[] };

function byTargetId(a: Target, b: Target): number {
  return a.target_id.localeCompare(b.target_id, undefined, { numeric: true });
}

/** 대상을 미션 단위로 묶는다. 순서는 행동 순서 → 목적지 이름 순. */
function groupTargets(targets: Target[], heavy: boolean): Group[] {
  const groups = new Map<string, Group>();
  for (const target of [...targets].sort(byTargetId)) {
    const action = heavy ? HEAVY_ACTION[target.action] : target.action;
    const destination = !heavy && DESTINATION_ACTIONS.includes(action) ? target.destination : null;
    const key = `${action}|${destination ?? ""}`;
    const group = groups.get(key) ?? { action, destination, targets: [] };
    group.targets.push(target);
    groups.set(key, group);
  }
  return [...groups.values()].sort(
    (a, b) =>
      ACTION_ORDER[a.action] - ACTION_ORDER[b.action] ||
      (a.destination ?? "").localeCompare(b.destination ?? ""),
  );
}

/**
 * 미션 안의 물체 하나. heavy에서 원래 행동과 다른 미션에 합쳐졌거나 "한곳에 모아 두기" 미션이면
 * 합친 미션에 맞는 짧은 문구를 쓴다 (제자리를 정하지 않는 미션이라 VLM의 목적지 문장과 어긋나므로).
 */
function itemFor(target: Target, groupAction: Action, heavy: boolean): StepItem {
  const merged = heavy && (target.action !== groupAction || groupAction === "put_away");
  const instruction = merged
    ? (HEAVY_ITEM_INSTRUCTIONS[groupAction] ?? ACTION_DEFAULT_INSTRUCTIONS[groupAction])
    : (target.instruction ?? ACTION_DEFAULT_INSTRUCTIONS[target.action]);
  // heavy에서는 장소 고민을 줄이려고 힌트를 보여주지 않는다.
  const hint = heavy ? null : target.hint;
  return { target_id: target.target_id, name: target.name, instruction, hint };
}

function stepFor(group: Group, index: number, heavy: boolean, area: string): CoreStep {
  const items = group.targets.map((t) => itemFor(t, group.action, heavy));
  const heavyTitle = heavy ? HEAVY_TITLES[group.action] : undefined;
  const heavyInstruction = heavy ? HEAVY_INSTRUCTIONS[group.action] : undefined;
  return {
    step_id: `step-${index + 1}-${group.action}`,
    category_code: group.targets[0].category_code,
    action: group.action,
    target_ids: group.targets.map((t) => t.target_id),
    title: heavyTitle ?? stepTitle(group.action, group.destination, area),
    items,
    instruction:
      items.length === 1
        ? items[0].instruction
        : (heavyInstruction ?? ACTION_DEFAULT_INSTRUCTIONS[group.action]),
  };
}

function difficultyOf(minMinutes: number, maxMinutes: number, heavy: boolean): Difficulty {
  const middle = (minMinutes + maxMinutes) / 2;
  const base: Difficulty =
    middle <= DIFFICULTY_MINUTE_BOUNDS.easyMax
      ? "easy"
      : middle <= DIFFICULTY_MINUTE_BOUNDS.normalMax
        ? "normal"
        : "hard";
  if (!heavy) return base;
  return base === "easy" ? "normal" : "hard";
}

/** 청소를 마친 뒤 보여줄 후속 안내 후보. 물체의 원래 행동으로 만든다. */
function optionalTasksFor(targets: Target[], heavy: boolean): OptionalTask[] {
  const byKind = new Map<OptionalTaskKind, Target[]>();
  const add = (kind: OptionalTaskKind, matched: Target[]) => {
    if (matched.length > 0) byKind.set(kind, matched);
  };

  for (const [kind, actions] of Object.entries(OPTIONAL_TASK_SOURCES)) {
    // heavy에서는 분리배출·음식물을 따로 안내하지 않고 sort_later 하나로 미룬다.
    if (heavy && (kind === "recycling" || kind === "food_waste")) continue;
    add(
      kind as OptionalTaskKind,
      targets.filter((t) => actions?.includes(t.action)),
    );
  }
  if (heavy) {
    add(
      "sort_later",
      targets.filter((t) => HEAVY_ACTION[t.action] === "discard"),
    );
  }
  add(
    "medicine_disposal",
    targets.filter((t) => t.category_code === "F-3"),
  );

  return OPTIONAL_TASK_KINDS.filter((kind) => byKind.has(kind)).map((kind) => ({
    kind,
    target_ids: (byKind.get(kind) ?? []).sort(byTargetId).map((t) => t.target_id),
  }));
}

/**
 * A의 분석 대상(targets)으로 기본 계획을 만든다.
 * - 1미션 = 같은 행동(+목적지)의 대상 묶음. 같은 대상을 두 미션에 넣지 않는다.
 * - 물체별 문장은 VLM 값을 쓰고, 없으면 행동별 기본 문구를 쓴다.
 * - 후속 안내(optional_tasks)는 기본 시간·난이도·완료율에 넣지 않는다.
 */
export function buildPlan(input: PlanInput): BuildPlanResult {
  if (validateRules().length > 0) return { ok: false, error: "rules_error" };

  const ids = new Set<string>();
  for (const target of input.targets) {
    if (ids.has(target.target_id) || !TIME_RULES[target.action]) {
      return { ok: false, error: "invalid_input" };
    }
    ids.add(target.target_id);
  }
  if (input.targets.length === 0) {
    return { ok: false, error: "no_applicable_targets" };
  }

  const heavy = input.severity === "heavy";
  const steps = groupTargets(input.targets, heavy).map((group, index) =>
    stepFor(group, index, heavy, input.confirmed_area_name),
  );

  // 예상 시간 = 대상마다 원래 행동 × 양의 시간 범위 합
  let minSeconds = 0;
  let maxSeconds = 0;
  for (const target of input.targets) {
    const [min, max] = TIME_RULES[target.action][target.quantity];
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
      optional_tasks: optionalTasksFor(input.targets, heavy),
      difficulty: difficultyOf(estimatedMin, estimatedMax, heavy),
      estimated_minutes_min: estimatedMin,
      estimated_minutes_max: estimatedMax,
    },
  };
}
