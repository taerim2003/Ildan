// 계획 생성 규칙·문구 설정.
// 물체별 치우는 방법은 VLM이 대상마다 준다. 여기에는 미션 제목, VLM 문장이 없을 때의 기본 문구,
// 순서, 시간표, 난이도, 후속 안내 문구를 둔다. 시간·난이도 수치는 UT 전 가정값(draft-1)이다.

import type { Action, CategoryCode, Impact, Quantity, Severity } from "../../types/analysis";
import type { MotivationLevel, OptionalTaskKind, Track } from "../../types/plan";

export const RULES_VERSION = "draft-5";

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

/**
 * 프롬프트가 고정 문구를 주는 품목 (옷, 약, 화장품). 떨어진 곳에 있어도 행동이 같으면 미션 하나로 합친다.
 * 같은 문장이 여러 미션에 되풀이되지 않게 하려는 것이다. 쓰레기·식기의 고정 문구는 MERGED_ACTIONS가 이미 합친다.
 */
export const MERGED_CATEGORIES: readonly CategoryCode[] = ["C-1", "F-3", "F-1"];

/** 개수대가 보여 실제로 설거지하는 미션. VLM 문장에 이 말이 있으면 설거지로 보고 최소 시간을 잡는다. */
export const WASH_KEYWORD = "설거지해";
export const WASH_INSTRUCTION = "개수대에서 설거지해요";
/** 설거지 미션 시간 하한(초). 식기가 몇 개 없어도 5분은 걸린다. */
export const WASH_MIN_SECONDS: readonly [min: number, max: number] = [300, 600];

/**
 * VLM 문장이 없거나 검사를 통과하지 못했을 때 쓰는 행동별 기본 문구 (80자 이내).
 * 물건 하나에도 쓰이므로 "모아" 같은 여러 개 전제 표현은 gather에만 쓴다.
 */
export const ACTION_DEFAULT_INSTRUCTIONS: Record<Action, string> = {
  discard: "종량제 쓰레기봉투에 넣어요",
  discard_food: "음식물 쓰레기봉투에 넣어요",
  recycle: "분리수거 가방에 재활용 쓰레기를 넣어요",
  to_sink: "설거지통에 넣어요",
  to_laundry: "빨래통에 넣어요",
  put_away: "원래 두는 곳으로 옮겨요",
  gather: "흩어진 것을 한곳에 모아요",
  straighten: "반듯하게 정리해요",
};

// --- 미션 수 제한: 넘으면 비슷한 것끼리 묶는다 ---

/** 기본 미션 최대 개수. 넘으면 같은 행동·품목 코드끼리, 그래도 넘으면 같은 행동끼리 묶는다. */
export const MAX_CORE_STEPS = 10;

/** 묶은 미션 제목의 최대 길이. 넘으면 "가위 외 2개"로 줄인다. */
export const MERGED_TITLE_MAX_LENGTH = 20;

/**
 * 이름 목록을 한국어 표기로 잇는다. 둘이면 "가위 및 풀", 셋 이상이면 "가위, 풀, 자".
 * 묶은 미션 제목과 화면의 미션 목록에 쓴다.
 */
export function joinNames(names: string[]): string {
  const unique = [...new Set(names)];
  return unique.length === 2 ? `${unique[0]} 및 ${unique[1]}` : unique.join(", ");
}

/** 묶은 미션 제목. 이름을 모두 잇고(joinNames), 길면 "가위 외 2개" */
export function mergedTitle(names: string[]): string {
  const unique = [...new Set(names)];
  const joined = joinNames(unique);
  return joined.length <= MERGED_TITLE_MAX_LENGTH
    ? joined
    : `${unique[0]} 외 ${unique.length - 1}개`;
}

// --- 트랙 (피그마 결정 트리, 2026-11-22). 예전 heavy 모드를 대신한다. ---

/** 버리는 행동. 트랙2의 탈출구 문구와 끝난 뒤 추천에 쓴다. */
export const TRASH_ACTIONS: readonly Action[] = ["discard_food", "discard", "recycle"];

/** 청소 레벨 × 방 상태(AI 판단) → 트랙 */
export const TRACK_TABLE: Record<MotivationLevel, Record<Severity, Track>> = {
  low: { light: "track2", heavy: "track2" },
  medium: { light: "track1", heavy: "track2" },
  high: { light: "track1", heavy: "track1" },
};

/**
 * 트랙별 미션 수 상한과 응원 간격(완료한 미션 수 기준, 1이면 매 미션).
 * track2는 치웠을 때 티가 많이 나는 미션(impact)만 골라 적게 보여 주고 자주 응원한다.
 */
export const TRACK_RULES: Record<Track, { maxSteps: number; cheerEvery: number }> = {
  // track1은 고르지 않고 전부 보여 준다 (10개가 넘으면 비슷한 것끼리 묶는 일은 buildPlan이 먼저 한다)
  track1: { maxSteps: Number.POSITIVE_INFINITY, cheerEvery: 2 },
  track2: { maxSteps: 3, cheerEvery: 1 },
};

/**
 * 청소 의지별 미션 수 상한. 트랙 상한보다 작으면 이 값을 쓴다.
 * 의지가 낮으면 한 번에 하나만 보여 주고, 끝나면 "하나 더 해볼까요?"로 extra_steps에서 하나씩 꺼낸다 (멘토 피드백 2026-11-25).
 */
export const MAX_STEPS_BY_LEVEL: Partial<Record<MotivationLevel, number>> = { low: 1 };

/** track2가 미션을 고를 때의 우선순위 (작을수록 먼저) */
export const IMPACT_RANK: Record<Impact, number> = { high: 0, medium: 1, low: 2 };

/** track2에서 쓰레기 미션이 두 종류 이상일 때, 첫 쓰레기 미션 아래에 한 번 보여 주는 문구 */
export const TRACK2_TRASH_HINT = "나누기 힘들면 일단 큰 쓰레기봉투 하나에 모아 두어도 괜찮아요";

/**
 * track2에서 대상이 모두 양이 많은(quantity high) 미션에 붙이는 문구.
 * track2는 양이 적은 미션부터 고르지만, 방 전체가 그런 미션뿐이면 일부만 하도록 안내한다.
 */
export const TRACK2_LARGE_HINT = "다 하지 않아도 돼요. 손에 잡히는 것만 조금씩 해 봐요";
/** TRACK2_LARGE_HINT가 붙은 미션의 시간은 이 양으로 계산한다 (일부만 하므로) */
export const TRACK2_LARGE_TIME_QUANTITY: Quantity = "medium";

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
 * 10분 이하 / 10분 초과 30분 이하 / 30분 초과 (B 명세가 시험 구간으로 제시한 경계).
 */
export const DIFFICULTY_MINUTE_BOUNDS = { easyMax: 10, normalMax: 30 } as const;

// --- 후속 안내 (청소를 마친 뒤 보여주는 팁) ---

/**
 * 트랙별로, 계획에 그 행동의 미션이 있을 때만 후보를 만든다 (피그마 결정 트리).
 * track1: 버린 것이 있으면 쓰레기 봉투 배출 / track2: 거기에 재활용·식기가 있으면 분리수거·설거지 도전.
 */
export const OPTIONAL_TASK_SOURCES: Record<
  Track,
  Partial<Record<OptionalTaskKind, readonly Action[]>>
> = {
  track1: { trash_disposal: TRASH_ACTIONS },
  track2: { trash_disposal: TRASH_ACTIONS, recycling: ["recycle"], dishwashing: ["to_sink"] },
};

/** 후속 안내 문구 */
export const OPTIONAL_TASK_COPY: Record<OptionalTaskKind, string> = {
  trash_disposal: "쓰레기 봉투가 다 찼다면 수거 공간으로 가져다 놓으세요!",
  recycling: "분리수거를 도전해보세요!",
  food_waste: "음식물을 모았다면 생활하시는 곳의 기준에 맞게 배출해 주세요",
  dishwashing: "설거지를 도전해보세요",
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
