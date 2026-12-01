// 기본 계획 생성 (MVP B 명세 v0.3 B-01 + 물체별 문구·트랙 확장). AI를 부르지 않는 순수 함수다.
// 같은 입력이면 항상 같은 계획을 만든다 (A-05 재시도 시 같은 계획).
// 미션은 물체 하나 = 미션 하나이고, 쓰레기와 설거지는 행동별로, 옷, 약, 화장품은 품목별로 합친다.
// 트랙(청소 레벨 × 방 상태)에 따라 track2는 치웠을 때 티가 많이 나는 미션만 몇 개 고른다.

import type { Action, Target } from "../../types/analysis";
import {
  type CoreStep,
  OPTIONAL_TASK_KINDS,
  type OptionalTask,
  type OptionalTaskKind,
  type PlanInput,
  type PlanSnapshot,
  type StepItem,
  type Track,
} from "../../types/plan";
import {
  ACTION_DEFAULT_INSTRUCTIONS,
  ACTION_ORDER,
  BEDDING_CATEGORY,
  DIFFICULTY_MINUTE_BOUNDS,
  type Difficulty,
  IMPACT_RANK,
  LIGHT_PHASE,
  MAX_CORE_STEPS,
  MAX_STEPS_BY_LEVEL,
  MERGED_ACTIONS,
  MERGED_CATEGORIES,
  mergedTitle,
  OPTIONAL_TASK_SOURCES,
  RULES_VERSION,
  TIME_RULES,
  TRACK_RULES,
  TRACK_TABLE,
  TRACK2_LARGE_HINT,
  TRACK2_LARGE_TIME_QUANTITY,
  TRACK2_TRASH_HINT,
  TRASH_ACTIONS,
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

/** 미션 순서: 쓰레기(행동 순) → 나머지 → 침구 → 설거지. 같은 단계 안에서는 대상 ID(VLM이 나열한 순서) 순. */
function orderRank(target: Target): number {
  if (target.action === "to_sink") return LIGHT_PHASE.dishes * 10;
  if (TRASH_ACTIONS.includes(target.action)) {
    return LIGHT_PHASE.trash * 10 + ACTION_ORDER[target.action];
  }
  if (target.category_code === BEDDING_CATEGORY) return LIGHT_PHASE.bedding * 10;
  return LIGHT_PHASE.rest * 10;
}

/**
 * 대상을 미션 단위로 묶는다. 물체(대상) 하나 = 미션 하나이고, 쓰레기와 설거지는 행동별로(MERGED_ACTIONS),
 * 고정 문구를 받는 옷, 약, 화장품은 행동·품목별로(MERGED_CATEGORIES) 미션 하나로 합친다.
 * 같은 종류 여러 개(예: 볼펜들)는 VLM이 이미 한 대상으로 묶어 준다.
 * 미션이 MAX_CORE_STEPS를 넘으면 비슷한 것끼리 묶는다 (limitSteps).
 */
function groupTargets(targets: Target[]): Group[] {
  const sorted = [...targets].sort((a, b) => orderRank(a) - orderRank(b) || byTargetId(a, b));
  const single: Group[] = [];
  const mergedByKey = new Map<string, Group>();
  for (const target of sorted) {
    const key = MERGED_ACTIONS.includes(target.action)
      ? target.action
      : MERGED_CATEGORIES.includes(target.category_code)
        ? `${target.action}|${target.category_code}`
        : null;
    const merged = key ? mergedByKey.get(key) : undefined;
    if (merged) {
      merged.targets.push(target);
      continue;
    }
    const group = { action: target.action, targets: [target] };
    if (key) mergedByKey.set(key, group);
    single.push(group);
  }
  const byCategory = limitSteps(single, (t) => `${t.action}|${t.category_code}`);
  return limitSteps(byCategory, (t) => t.action);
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

/** 미션 안의 물체 하나. VLM 문장을 쓰고, 없으면 행동별 기본 문구를 쓴다. */
function itemFor(target: Target): StepItem {
  return {
    target_id: target.target_id,
    name: target.name,
    instruction: target.instruction ?? ACTION_DEFAULT_INSTRUCTIONS[target.action],
  };
}

/** 개수대가 보여 실제로 설거지하는 대상인가 (VLM 문장으로 판단) */
function isWash(target: Target): boolean {
  return target.action === "to_sink" && (target.instruction ?? "").includes(WASH_KEYWORD);
}

function stepFor(group: Group, index: number): CoreStep {
  const items = group.targets.map(itemFor);
  const groupInstruction = group.targets.some(isWash) ? WASH_INSTRUCTION : undefined;
  // 묶은 물체들의 문장이 모두 같으면(옷, 약, 화장품의 고정 문구 등) 그 문장을 한 번만 쓴다
  const sameInstruction = items.every((item) => item.instruction === items[0].instruction)
    ? items[0].instruction
    : undefined;
  return {
    step_id: `step-${index + 1}-${group.action}`,
    category_code: group.targets[0].category_code,
    action: group.action,
    target_ids: group.targets.map((t) => t.target_id),
    // 물체 이름(예: "계산기"), 묶었으면 이름 나열(예: "가위 및 풀", "가위, 풀, 자")
    title: mergedTitle(group.targets.map((t) => t.name)),
    items,
    instruction:
      groupInstruction ?? sameInstruction ?? ACTION_DEFAULT_INSTRUCTIONS[group.action],
  };
}

/**
 * 양이 많은 대상이 들어 있는 미션인가. track2는 이런 미션을 뒤로 미루고, 고르면 "조금씩" 문구를 붙인다.
 * 묶은 미션(예: 옷 더미 + 티셔츠)도 하나라도 양이 많으면 큰 미션이다.
 */
function isLarge(group: Group): boolean {
  return group.targets.some((t) => t.quantity === "high");
}

function bboxArea(target: Target): number {
  if (!target.bbox) return 0;
  const [x1, y1, x2, y2] = target.bbox;
  return (x2 - x1) * (y2 - y1);
}

/**
 * track2: 양이 많지 않은 미션 중 치웠을 때 티가 많이 나는 미션(impact)부터 maxSteps개를 고른다.
 * 양이 많은 미션(옷 더미 전체 등)은 뒤로 미룬다. "작은 행동 하나"보다 커지기 때문이다.
 * 같으면 쓰레기 먼저, 그다음 사진에서 넓게 차지하는 것 먼저.
 * 고른 미션은 원래 순서를 유지하고, 남은 미션은 고른 순서대로 둔다 ("하나 더"가 앞에서부터 꺼낸다).
 */
function pickByImpact(
  groups: Group[],
  maxSteps: number,
): { picked: Group[]; rest: Group[] } {
  if (groups.length <= maxSteps) return { picked: groups, rest: [] };
  const score = (group: Group) => ({
    large: isLarge(group) ? 1 : 0,
    impact: Math.min(...group.targets.map((t) => IMPACT_RANK[t.impact] ?? IMPACT_RANK.medium)),
    trash: TRASH_ACTIONS.includes(group.action) ? 0 : 1,
    area: group.targets.reduce((sum, t) => sum + bboxArea(t), 0),
  });
  const ranked = groups
    .map((group, index) => ({ index, ...score(group) }))
    .sort(
      (a, b) =>
        a.large - b.large ||
        a.impact - b.impact ||
        a.trash - b.trash ||
        b.area - a.area ||
        a.index - b.index,
    );
  const keep = new Set(ranked.slice(0, maxSteps).map((r) => r.index));
  return {
    picked: groups.filter((_, index) => keep.has(index)),
    rest: ranked.slice(maxSteps).map((r) => groups[r.index]),
  };
}

function difficultyOf(minMinutes: number, maxMinutes: number): Difficulty {
  const middle = (minMinutes + maxMinutes) / 2;
  if (middle <= DIFFICULTY_MINUTE_BOUNDS.easyMax) return "easy";
  if (middle <= DIFFICULTY_MINUTE_BOUNDS.normalMax) return "normal";
  return "hard";
}

/** 청소를 마친 뒤 보여줄 후속 안내 후보. 계획에 그 행동의 미션이 있을 때만 만든다 (트랙별). */
function optionalTasksFor(targets: Target[], track: Track): OptionalTask[] {
  const byKind = new Map<OptionalTaskKind, Target[]>();
  for (const [kind, actions] of Object.entries(OPTIONAL_TASK_SOURCES[track])) {
    const matched = targets.filter((t) => actions?.includes(t.action));
    if (matched.length > 0) byKind.set(kind as OptionalTaskKind, matched);
  }
  return OPTIONAL_TASK_KINDS.filter((kind) => byKind.has(kind)).map((kind) => ({
    kind,
    target_ids: (byKind.get(kind) ?? []).sort(byTargetId).map((t) => t.target_id),
  }));
}

/** 예상 시간 = 대상마다 행동 × 양의 시간 범위 합. 설거지를 실제로 하면 식기 시간은 최소 5분. */
function estimateSeconds(targets: Target[]): [number, number] {
  let minSeconds = 0;
  let maxSeconds = 0;
  let sinkMin = 0;
  let sinkMax = 0;
  for (const target of targets) {
    const [min, max] = TIME_RULES[target.action][target.quantity];
    if (target.action === "to_sink") {
      sinkMin += min;
      sinkMax += max;
    } else {
      minSeconds += min;
      maxSeconds += max;
    }
  }
  if (targets.some(isWash)) {
    sinkMin = Math.max(sinkMin, WASH_MIN_SECONDS[0]);
    sinkMax = Math.max(sinkMax, WASH_MIN_SECONDS[1]);
  }
  return [minSeconds + sinkMin, maxSeconds + sinkMax];
}

/**
 * A의 분석 대상(targets)으로 기본 계획을 만든다.
 * - 트랙은 청소 레벨 × 방 상태로 정한다 (TRACK_TABLE).
 * - track2는 티 나는 미션만 골라 core_steps에 두고, 나머지는 extra_steps("하나 더 해볼까요?")로 둔다.
 *   청소 의지가 낮으면 하나만 고른다 (MAX_STEPS_BY_LEVEL).
 *   양이 많은 미션에는 "조금씩" 문구를, 쓰레기 미션이 두 종류 이상이면 첫 쓰레기 미션에 탈출구 문구(hint)를 붙인다.
 * - 시간·난이도·후속 안내는 core_steps의 대상으로만 계산한다. "조금씩" 미션은 줄인 양으로 계산한다.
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

  const track = TRACK_TABLE[input.motivation_level][input.severity];
  const groups = groupTargets(input.targets);
  const steps = groups.map((group, index) => stepFor(group, index));
  const maxSteps = Math.min(
    TRACK_RULES[track].maxSteps,
    MAX_STEPS_BY_LEVEL[input.motivation_level] ?? Number.POSITIVE_INFINITY,
  );
  const { picked, rest } = pickByImpact(groups, maxSteps);
  const coreSteps = steps.filter((_, index) => picked.includes(groups[index]));
  const extraSteps = rest.map((group) => steps[groups.indexOf(group)]);
  const capLarge = track === "track2";

  if (capLarge) {
    groups.forEach((group, index) => {
      if (isLarge(group)) steps[index].hint = TRACK2_LARGE_HINT;
    });
    const trashSteps = coreSteps.filter((step) => TRASH_ACTIONS.includes(step.action));
    if (trashSteps.length >= 2 && !trashSteps[0].hint) trashSteps[0].hint = TRACK2_TRASH_HINT;
  }

  const coreTargets = picked.flatMap((group) => group.targets);
  const timedTargets = picked.flatMap((group) =>
    capLarge && isLarge(group)
      ? group.targets.map((t) =>
          t.quantity === "high" ? { ...t, quantity: TRACK2_LARGE_TIME_QUANTITY } : t,
        )
      : group.targets,
  );
  const [minSeconds, maxSeconds] = estimateSeconds(timedTargets);
  const estimatedMin = Math.max(1, Math.floor(minSeconds / 60));
  const estimatedMax = Math.max(estimatedMin, Math.ceil(maxSeconds / 60));

  return {
    ok: true,
    plan: {
      plan_id: `plan-${input.analysis_request_id}`,
      rules_version: RULES_VERSION,
      core_steps: coreSteps,
      optional_tasks: optionalTasksFor(coreTargets, track),
      difficulty: difficultyOf(estimatedMin, estimatedMax),
      estimated_minutes_min: estimatedMin,
      estimated_minutes_max: estimatedMax,
      track,
      extra_steps: extraSteps,
    },
  };
}
