// 계획 생성 규칙·문구 설정.
// 물체별 치우는 방법은 VLM이 대상마다 준다. 여기에는 미션 제목, VLM 문장이 없을 때의 기본 문구,
// 순서, 시간표, 난이도, 후속 안내 문구를 둔다. 시간·난이도 수치는 UT 전 가정값(draft-1)이다.

import type { Action, Quantity } from "../../types/analysis";
import type { OptionalTaskKind } from "../../types/plan";

export const RULES_VERSION = "draft-3";

/** 미션 순서 (숫자가 작을수록 먼저). 음식물 → 일반 → 재활용 → 빨래 → 제자리 → 정돈 → 설거지(항상 마지막) */
export const ACTION_ORDER: Record<Action, number> = {
  discard_food: 1,
  discard: 2,
  recycle: 3,
  to_laundry: 4,
  put_away: 5,
  gather: 6,
  straighten: 7,
  to_sink: 8,
};

/**
 * light 모드의 미션 순서 단계. 쓰레기 → (나머지: VLM이 나열한 순서) → 침구 → 설거지.
 * 나머지 물건은 VLM이 "위에 쌓인 것·바닥·작은 것 먼저" 순서로 나열한다 (프롬프트 3절).
 */
export const LIGHT_PHASE = { trash: 0, rest: 1, bedding: 2, dishes: 3 } as const;
export const BEDDING_CATEGORY = "C-4";

/** light 모드에서 대상이 몇 개든 미션 하나로 합치는 행동 (쓰레기와 설거지) */
export const MERGED_ACTIONS: readonly Action[] = ["discard_food", "discard", "recycle", "to_sink"];

/** 개수대가 보여 실제로 설거지하는 미션. VLM 문장에 이 말이 있으면 설거지로 보고 최소 시간을 잡는다. */
export const WASH_KEYWORD = "설거지해";
export const WASH_INSTRUCTION = "개수대에서 설거지해요";
/** 설거지 미션 시간 하한(초). 식기가 몇 개 없어도 5분은 걸린다. */
export const WASH_MIN_SECONDS: readonly [min: number, max: number] = [300, 600];

/**
 * 행동 기준 미션 제목. heavy 모드에서 합친 미션 제목(HEAVY_TITLES)이 없는 행동에 쓴다 (예: "개수대로 옮기기").
 * light 모드는 물체 하나가 미션 하나라 물체 이름이 제목이다.
 */
export function stepTitle(action: Action, destination: string | null): string {
  switch (action) {
    case "discard":
      return "쓰레기봉투에 버리기";
    case "discard_food":
      return "음식물 봉투에 버리기";
    case "recycle":
      return "분리배출할 것 모으기";
    case "to_sink":
      return "개수대로 옮기기";
    case "to_laundry":
      return "빨래통에 넣기";
    case "put_away":
      return destination ? `${destination}에 정리하기` : "치우기";
    case "gather":
      return destination ? `${destination}에 모아 두기` : "한곳에 모아 쌓기";
    case "straighten":
      return "그 자리에서 정돈하기";
  }
}

/**
 * VLM 문장이 없거나 검사를 통과하지 못했을 때 쓰는 행동별 기본 문구 (40자 이내).
 * 물건 하나에도 쓰이므로 "모아" 같은 여러 개 전제 표현은 gather에만 쓴다.
 */
export const ACTION_DEFAULT_INSTRUCTIONS: Record<Action, string> = {
  discard: "종량제 쓰레기봉투에 넣어요",
  discard_food: "음식물 쓰레기봉투에 넣어요",
  recycle: "분리수거 가방에 재활용 쓰레기를 넣어요",
  to_sink: "설거지통에 넣어요",
  to_laundry: "빨래통에 넣어요",
  put_away: "제자리에 둬요",
  gather: "흩어진 것을 한곳에 모아요",
  straighten: "반듯하게 정리해요",
};

// --- 미션 수 제한: 넘으면 비슷한 것끼리 묶는다 ---

/** 기본 미션 최대 개수. 넘으면 같은 행동·품목 코드끼리, 그래도 넘으면 같은 행동끼리 묶는다. */
export const MAX_CORE_STEPS = 10;

/** 묶은 미션 제목. 이름이 짧으면 나열하고(예: "가위·풀"), 길면 "가위 외 2개" */
export function mergedTitle(names: string[]): string {
  const unique = [...new Set(names)];
  const joined = unique.join("·");
  return joined.length <= 20 ? joined : `${unique[0]} 외 ${unique.length - 1}개`;
}

// --- heavy 모드: 분리 없이 크게 묶어 미션 수를 줄인다 ---

/** heavy 모드에서 행동을 합치는 방식. 버릴 것은 전부 discard, 정리할 것은 전부 put_away로 묶는다. */
export const HEAVY_ACTION: Record<Action, Action> = {
  discard: "discard",
  discard_food: "discard",
  recycle: "discard",
  to_sink: "to_sink",
  to_laundry: "to_laundry",
  put_away: "put_away",
  gather: "put_away",
  straighten: "put_away",
};

export const HEAVY_TITLES: Partial<Record<Action, string>> = {
  discard: "보이는 쓰레기를 큰 봉투 하나에 담기",
  put_away: "남은 물건은 한곳에 모아 두기",
};

export const HEAVY_INSTRUCTIONS: Partial<Record<Action, string>> = {
  discard: "분리는 나중에 해도 괜찮아요 일단 큰 봉투에 전부 담아요",
  put_away: "자리를 정하지 말고 일단 한곳에 모아 둬요",
};

/** heavy 모드에서 원래 행동이 다른 물체(예: 음식물)를 합친 미션에 넣을 때의 물체 문구 */
export const HEAVY_ITEM_INSTRUCTIONS: Partial<Record<Action, string>> = {
  discard: "큰 봉투에 담아요",
  put_away: "한곳에 모아 둬요",
};

// --- 시간표 (draft-1, 가정값). 대상 묶음 하나당 [최소초, 최대초]. ---

type SecondsRange = readonly [min: number, max: number];
type QuantityTimes = Record<Quantity, SecondsRange>;

const QUICK: QuantityTimes = { low: [30, 60], medium: [60, 180], high: [180, 420] };
const DISCARD: QuantityTimes = { low: [30, 90], medium: [60, 180], high: [180, 480] };
const KITCHEN: QuantityTimes = { low: [60, 120], medium: [120, 300], high: [300, 600] };
const FABRIC: QuantityTimes = { low: [60, 120], medium: [120, 300], high: [300, 720] };
const PUT_AWAY: QuantityTimes = { low: [30, 90], medium: [90, 240], high: [240, 480] };
const STRAIGHTEN: QuantityTimes = { low: [60, 180], medium: [120, 300], high: [300, 600] };

/** 행동 × quantity → 대상 묶음 하나의 시간 범위(초). 미션 시간 = 연결 대상들의 합. */
export const TIME_RULES: Record<Action, QuantityTimes> = {
  discard: DISCARD,
  discard_food: DISCARD,
  recycle: DISCARD,
  to_sink: KITCHEN,
  to_laundry: FABRIC,
  put_away: PUT_AWAY,
  gather: QUICK,
  straighten: STRAIGHTEN,
};

// --- 난이도 (draft-1) ---

export const DIFFICULTIES = ["easy", "normal", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** 화면 표시 문구 */
export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: "쉬움",
  normal: "보통",
  hard: "어려움",
};

/**
 * 예상 시간 범위의 가운데 값(분)으로 난이도를 정한다.
 * 10분 이하 / 10분 초과 30분 이하 / 30분 초과 (B 명세가 시험 구간으로 제시한 경계). heavy면 한 단계 올린다.
 */
export const DIFFICULTY_MINUTE_BOUNDS = { easyMax: 10, normalMax: 30 } as const;

// --- 후속 안내 (청소를 마친 뒤 보여주는 팁) ---

/** 원래 행동별로 후보를 만든다. heavy에서는 버릴 것이 있으면 sort_later를 더한다. */
export const OPTIONAL_TASK_SOURCES: Partial<Record<OptionalTaskKind, readonly Action[]>> = {
  trash_disposal: ["discard"],
  recycling: ["recycle"],
  food_waste: ["discard_food"],
  dishwashing: ["to_sink"],
  laundry: ["to_laundry"],
};

/** 후속 안내 문구. "해당한다면" 조건부로 안내한다. */
export const OPTIONAL_TASK_COPY: Record<OptionalTaskKind, string> = {
  trash_disposal: "모아 둔 쓰레기는 배출 날짜에 맞춰 내놓아 주세요",
  recycling: "모아 둔 재활용품은 분리배출 날짜에 맞춰 내놓아 주세요",
  food_waste: "음식물을 모았다면 생활하시는 곳의 기준에 맞게 배출해 주세요",
  dishwashing: "설거지할 식기가 쌓였다면 편한 때에 설거지까지 해 주세요",
  medicine_disposal: "폐기할 약이 있다면 거주 지역의 수거 방법을 확인해 주세요",
  laundry: "빨래통이 찼다면 여유 있을 때 빨래를 돌려 주세요",
  sort_later: "담아 둔 봉투는 여유 있을 때 분리배출해도 괜찮아요",
};

/** 설정 오류 목록. 비어 있으면 정상. 시간 범위가 뒤집혔거나 high < low인 것을 찾는다. */
export function validateRules(): string[] {
  const errors: string[] = [];
  for (const [action, times] of Object.entries(TIME_RULES)) {
    if (!ACTION_DEFAULT_INSTRUCTIONS[action as Action]) {
      errors.push(`${action}: 기본 문구 없음`);
    }
    for (const [quantity, [min, max]] of Object.entries(times)) {
      if (!(Number.isFinite(min) && Number.isFinite(max) && min > 0 && min <= max)) {
        errors.push(`${action} ${quantity}: 시간 범위가 잘못됨 [${min}, ${max}]`);
      }
    }
    if (times.high[0] < times.low[0] || times.high[1] < times.low[1]) {
      errors.push(`${action}: high 범위가 low보다 작음`);
    }
  }
  return errors;
}
