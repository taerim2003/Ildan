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
  BEDDING_CATEGORY,
  DIFFICULTY_MINUTE_BOUNDS,
  type Difficulty,
  HEAVY_ACTION,
  HEAVY_INSTRUCTIONS,
  HEAVY_ITEM_INSTRUCTIONS,
  HEAVY_TITLES,
  LIGHT_PHASE,
  MAX_CORE_STEPS,
  MERGED_ACTIONS,
  mergedTitle,
  OPTIONAL_TASK_SOURCES,
  RULES_VERSION,
  stepTitle,
  TIME_RULES,
  validateRules,
  WASH_INSTRUCTION,
  WASH_KEYWORD,
  WASH_MIN_SECONDS,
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

type Group = { action: Action; targets: Target[] };

function byTargetId(a: Target, b: Target): number {
  return a.target_id.localeCompare(b.target_id, undefined, { numeric: true });
}

/** light 모드 순서: 쓰레기(행동 순) → 나머지 → 침구 → 설거지. 같은 단계 안에서는 대상 ID(VLM이 나열한 순서) 순. */
function lightRank(target: Target): number {
  if (target.action === "to_sink") return LIGHT_PHASE.dishes * 10;
  if (target.action === "discard_food" || target.action === "discard" || target.action === "recycle") {
    return LIGHT_PHASE.trash * 10 + ACTION_ORDER[target.action];
  }
  if (target.category_code === BEDDING_CATEGORY) return LIGHT_PHASE.bedding * 10;
  return LIGHT_PHASE.rest * 10;
}

/**
 * 대상을 미션 단위로 묶는다.
 * light: 물체(대상) 하나 = 미션 하나. 단, 쓰레기와 설거지는 행동별로 미션 하나로 합친다 (MERGED_ACTIONS).
 *        같은 종류 여러 개(예: 볼펜들)는 VLM이 이미 한 대상으로 묶어 준다.
 *        미션이 MAX_CORE_STEPS를 넘으면 비슷한 것끼리 묶는다 (limitSteps).
 * heavy: 버릴 것·정리할 것을 크게 합쳐 미션 수를 줄인다. 순서는 행동 순서 → 대상 ID 순.
 */
function groupTargets(targets: Target[], heavy: boolean): Group[] {
  if (!heavy) {
    const sorted = [...targets].sort((a, b) => lightRank(a) - lightRank(b) || byTargetId(a, b));
    const single: Group[] = [];
    const mergedByAction = new Map<Action, Group>();
    for (const target of sorted) {
      const merged = mergedByAction.get(target.action);
      if (merged) {
        merged.targets.push(target);
        continue;
      }
      const group = { action: target.action, targets: [target] };
      if (MERGED_ACTIONS.includes(target.action)) mergedByAction.set(target.action, group);
      single.push(group);
    }
    const byCategory = limitSteps(single, (t) => `${t.action}|${t.category_code}`);
    return limitSteps(byCategory, (t) => t.action);
  }

  const sorted = [...targets].sort(
    (a, b) => ACTION_ORDER[a.action] - ACTION_ORDER[b.action] || byTargetId(a, b),
  );
  const groups = new Map<Action, Group>();
  for (const target of sorted) {
    const action = HEAVY_ACTION[target.action];
    const group = groups.get(action) ?? { action, targets: [] };
    group.targets.push(target);
    groups.set(action, group);
  }
  return [...groups.values()].sort((a, b) => ACTION_ORDER[a.action] - ACTION_ORDER[b.action]);
}

/**
 * 미션이 MAX_CORE_STEPS를 넘는 동안, 같은 key의 미션이 가장 많은 묶음을 미션 하나로 합친다.
 * 합친 미션은 그 묶음의 첫 미션 자리에 둔다. 같은 key가 2개 이상인 묶음이 없으면 멈춘다.
 */
function limitSteps(groups: Group[], keyOf: (target: Target) => string): Group[] {
  let result = groups;
  while (result.length > MAX_CORE_STEPS) {
    const counts = new Map<string, number>();
    for (const group of result) {
      const key = keyOf(group.targets[0]);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    let best: string | null = null;
    for (const [key, count] of counts) {
      if (count >= 2 && (best === null || count > (counts.get(best) ?? 0))) best = key;
    }
    if (best === null) break;

    const merged: Group[] = [];
    let target: Group | null = null;
    for (const group of result) {
      if (keyOf(group.targets[0]) !== best) {
        merged.push(group);
      } else if (target === null) {
        target = { action: group.action, targets: [...group.targets] };
        merged.push(target);
      } else {
        target.targets.push(...group.targets);
      }
    }
    result = merged;
  }
  return result;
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
  return { target_id: target.target_id, name: target.name, instruction };
}

/**
 * 미션 제목. light는 물체 이름(예: "계산기"), 묶었으면 이름 나열(예: "가위·풀"),
 * heavy는 합친 미션 제목(예: "보이는 쓰레기를 큰 봉투 하나에 담기").
 */
function titleFor(group: Group, heavy: boolean): string {
  if (!heavy) return mergedTitle(group.targets.map((t) => t.name));
  return HEAVY_TITLES[group.action] ?? stepTitle(group.action, null);
}

/** 개수대가 보여 실제로 설거지하는 대상인가 (VLM 문장으로 판단) */
function isWash(target: Target): boolean {
  return target.action === "to_sink" && (target.instruction ?? "").includes(WASH_KEYWORD);
}

function stepFor(group: Group, index: number, heavy: boolean): CoreStep {
  const items = group.targets.map((t) => itemFor(t, group.action, heavy));
  const groupInstruction = heavy
    ? HEAVY_INSTRUCTIONS[group.action]
    : group.targets.some(isWash)
      ? WASH_INSTRUCTION
      : undefined;
  return {
    step_id: `step-${index + 1}-${group.action}`,
    category_code: group.targets[0].category_code,
    action: group.action,
    target_ids: group.targets.map((t) => t.target_id),
    title: titleFor(group, heavy),
    items,
    instruction:
      items.length === 1
        ? items[0].instruction
        : (groupInstruction ?? ACTION_DEFAULT_INSTRUCTIONS[group.action]),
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
    stepFor(group, index, heavy),
  );

  // 예상 시간 = 대상마다 원래 행동 × 양의 시간 범위 합. 설거지를 실제로 하면 식기 시간은 최소 5분.
  let minSeconds = 0;
  let maxSeconds = 0;
  let sinkMin = 0;
  let sinkMax = 0;
  for (const target of input.targets) {
    const [min, max] = TIME_RULES[target.action][target.quantity];
    if (target.action === "to_sink") {
      sinkMin += min;
      sinkMax += max;
    } else {
      minSeconds += min;
      maxSeconds += max;
    }
  }
  if (input.targets.some(isWash)) {
    sinkMin = Math.max(sinkMin, WASH_MIN_SECONDS[0]);
    sinkMax = Math.max(sinkMax, WASH_MIN_SECONDS[1]);
  }
  minSeconds += sinkMin;
  maxSeconds += sinkMax;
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
