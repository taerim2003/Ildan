// 계획 생성 규칙·문구 설정 (MVP B 명세 v0.3, 4절).
// 시간표·난이도 수치는 UT 전 가정값(draft-0)이다. 실제 소요 시간을 검증한 값이 아니다.

import type { Quantity } from "../../types/analysis";
import type { OptionalTaskKind, StepCategoryCode } from "../../types/plan";

export const RULES_VERSION = "draft-0";

/** 품목별 안내 문구 (B 명세 4절 표 원문). I-1은 미션을 만들지 않으므로 없다. */
export const STEP_INSTRUCTIONS: Record<StepCategoryCode, string> = {
  "A-1":
    "일반 쓰레기로 확인한 것은 쓰레기봉투에 담아주세요. 분류가 애매한 것은 따로 모아 확인해도 괜찮아요.",
  "A-2":
    "재활용품은 분리수거용 바구니에 모아주세요. 내용물과 분리배출 방법이 애매하면 먼저 확인해요.",
  "A-3":
    "음식물로 배출할 것은 전용 봉투나 수거통에 모아주세요. 품목과 배출 방법은 생활하시는 곳의 기준을 확인해요.",
  "A-4":
    "비었는지 확인한 뒤 용기와 포장재를 소재·오염 상태에 맞게 모아주세요. 배출 구분이 애매하면 따로 두고 확인해요.",
  "A-5":
    "음식 용기의 내용물을 확인해요. 남은 액체가 있다면 고형물과 구분해 생활하시는 곳의 기준에 맞게 비워주세요.",
  "B-1":
    "내용물을 먼저 확인하고, 정리할 식기와 조리도구를 설거지할 곳에 모아주세요.",
  "B-2":
    "내용물을 확인하고 남은 음식·액체가 있으면 먼저 처리해요. 재사용할 용기는 설거지할 곳에, 일회용 용기는 소재·오염 상태를 확인해 배출할 곳에 모아주세요.",
  "B-3":
    "표시된 보관 방법과 기한을 직접 확인해요. 보관할 식품은 알맞은 곳에, 버리기로 확인한 내용물·포장재는 배출 기준에 맞게 나누어 모아주세요. 판단이 어려우면 따로 두고 확인해요.",
  "B-4":
    "주방 소형 물건은 평소 두는 곳에 모아주세요. 정해진 곳이 없으면 이번에 모아둘 한 곳을 정해도 괜찮아요.",
  "C-1":
    "세탁할 옷은 세탁 바구니에, 다시 입거나 보관할 옷은 평소 두는 곳에 모아주세요. 아직 정하지 못했다면 한 곳에 모아두어도 괜찮아요.",
  "C-2": "직접 세탁할 것으로 확인한 옷과 패브릭은 세탁 바구니에 모아주세요.",
  "C-3":
    "세탁할 수건·패브릭은 세탁 바구니에, 계속 사용할 것은 평소 두는 곳에 모아주세요.",
  "C-4":
    "사용할 이불과 베개를 편하게 정돈해주세요. 세탁할 침구는 따로 모아두어도 괜찮아요.",
  "C-5": "신발은 현관이나 신발을 두기로 한 곳에 가지런히 모아주세요.",
  "C-6":
    "가방과 소품은 평소 두는 곳에 모아주세요. 정해진 곳이 없으면 이번에 모아둘 한 곳을 정해요.",
  "D-1":
    "책과 잡지는 책장처럼 평소 두는 곳에 모아주세요. 둘 곳이 없으면 한 곳에 모아두어도 괜찮아요.",
  "D-2":
    "보관할 문서는 서류함이나 서랍에 모아주세요. 버릴지 애매한 문서는 따로 모아 나중에 확인해요.",
  "D-3": "문구류는 연필꽂이나 서랍처럼 모아둘 한 곳에 넣어주세요.",
  "D-4": "장난감은 장난감 바구니나 정해둔 한 곳에 모아주세요.",
  "D-5":
    "취미·운동용품은 전용 수납함이나 모아둘 한 곳에 가져다 놓아주세요.",
  "E-1":
    "전자기기는 평소 두는 곳에 모아주세요. 사용 중인 기기는 그대로 두어도 괜찮아요.",
  "E-2":
    "연결하지 않은 전선과 충전기는 정리함이나 서랍에 모아주세요. 연결됐거나 상태를 모르겠는 전선은 그대로 두세요.",
  "F-1":
    "화장품은 화장대 정리함처럼 평소 두는 곳에 모아주세요. 정해진 곳이 없으면 한 곳을 정해요.",
  "F-2":
    "세면·위생용품은 평소 두는 곳에 모아주세요. 사용 중인 물건은 그대로 두어도 괜찮아요.",
  "F-3":
    "보관할 약과 의료용품을 한 곳에 모아주세요. 기한·사용 여부를 모르겠는 약은 버리지 말고 따로 두어 확인해요. 폐기하기로 확인한 약은 다른 쓰레기와 섞지 말고 수거 방법을 확인해요.",
  "G-1":
    "청소용품은 청소도구함처럼 모아둘 한 곳에 가져다 놓아주세요. 작동 중인 기기는 그대로 두세요.",
  "G-2":
    "세제와 관리용품은 평소 두는 곳에 모아주세요. 새거나 열린 제품은 옮기지 마세요.",
  "G-3":
    "공구는 공구함처럼 모아둘 한 곳에 가져다 놓아주세요. 날카로운 물건은 맨손으로 잡지 마세요.",
  "H-1":
    "반려동물용품은 평소 두는 곳에 모아주세요. 사용 중인 사료 그릇이나 물건은 그대로 두어도 괜찮아요.",
  "H-2":
    "원예 도구는 모아둘 한 곳에 가져다 놓아주세요. 화분과 식물은 옮기지 않아도 괜찮아요.",
  "H-3":
    "소품은 선반처럼 모아둘 한 곳에 놓아주세요. 깨지기 쉬운 물건은 조심해서 다뤄주세요.",
  "H-4":
    "정리할 작은 물건을 평소 두는 곳에 모아주세요. 용도나 보관할 곳을 모르겠다면 따로 한 곳에 모아두어도 괜찮아요.",
};

/**
 * 기본 순서 (B 명세 4절). 숫자가 작을수록 먼저.
 * 버릴 것 → 식사·주방 → 의류·패브릭 → 종이·취미 → 전자제품 → 욕실·생활용품 → 청소·관리 → 기타 생활용품
 */
export const ORDER_RANK_BY_GROUP: Record<string, number> = {
  A: 1,
  B: 2,
  C: 3,
  D: 4,
  E: 5,
  F: 6,
  G: 7,
  H: 8,
};

/** 난이도 계산에서 "정리 미션"(N3)에 들지 않는 그룹. A=버릴 것(N1), B=식사·주방(N2). */
export const DISCARD_GROUP = "A";
export const KITCHEN_GROUP = "B";

type SecondsRange = readonly [min: number, max: number];
type QuantityTimes = Record<Quantity, SecondsRange>;

// --- draft-0 시간표 (가정값). 대상 묶음 하나당 [최소초, 최대초]. ---
const QUICK: QuantityTimes = {
  low: [30, 60],
  medium: [60, 180],
  high: [180, 420],
};
const DISCARD: QuantityTimes = {
  low: [30, 90],
  medium: [60, 180],
  high: [180, 480],
};
const KITCHEN: QuantityTimes = {
  low: [60, 120],
  medium: [120, 300],
  high: [300, 600],
};
const FABRIC: QuantityTimes = {
  low: [60, 120],
  medium: [120, 300],
  high: [300, 720],
};
const BEDDING: QuantityTimes = {
  low: [60, 180],
  medium: [120, 300],
  high: [300, 600],
};
const PAPER_SORTING: QuantityTimes = {
  low: [60, 180],
  medium: [180, 420],
  high: [420, 900],
};
const PUT_AWAY: QuantityTimes = {
  low: [30, 90],
  medium: [90, 240],
  high: [240, 480],
};
const CHECK_CONTENTS: QuantityTimes = {
  low: [30, 90],
  medium: [60, 180],
  high: [120, 300],
};

/** 품목 코드 × quantity → 대상 묶음 하나의 시간 범위(초). 미션 시간 = 연결 대상들의 합. */
export const TIME_RULES: Record<StepCategoryCode, QuantityTimes> = {
  "A-1": DISCARD,
  "A-2": DISCARD,
  "A-3": DISCARD,
  "A-4": DISCARD,
  "A-5": CHECK_CONTENTS,
  "B-1": KITCHEN,
  "B-2": KITCHEN,
  "B-3": KITCHEN,
  "B-4": PUT_AWAY,
  "C-1": FABRIC,
  "C-2": FABRIC,
  "C-3": FABRIC,
  "C-4": BEDDING,
  "C-5": QUICK,
  "C-6": PUT_AWAY,
  "D-1": PUT_AWAY,
  "D-2": PAPER_SORTING,
  "D-3": QUICK,
  "D-4": PUT_AWAY,
  "D-5": PUT_AWAY,
  "E-1": QUICK,
  "E-2": PUT_AWAY,
  "F-1": PUT_AWAY,
  "F-2": PUT_AWAY,
  "F-3": PUT_AWAY,
  "G-1": PUT_AWAY,
  "G-2": PUT_AWAY,
  "G-3": PUT_AWAY,
  "H-1": PUT_AWAY,
  "H-2": QUICK,
  "H-3": PUT_AWAY,
  "H-4": PUT_AWAY,
};

// --- 난이도 (draft-0) ---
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

/**
 * 정리 미션 비율 N3/(N1+N2+N3)이 이 값 이상이고 시간이 "보통"이면 한 단계 올린다.
 * 정리 미션은 판단·이동 부담이 커서 비율만으로 쉬움을 주지 않는다는 B 명세 취지를 반영한 가정값.
 */
export const ORGANIZE_RATIO_BUMP = 0.7;

/** 후속 안내 후보를 만드는 품목 (B 명세 4절 "후속 안내 후보") */
export const OPTIONAL_TASK_SOURCES: Record<OptionalTaskKind, readonly StepCategoryCode[]> = {
  trash_disposal: ["A-1"],
  recycling: ["A-2", "A-4"],
  food_waste: ["A-3", "B-1", "B-2", "B-3"],
  dishwashing: ["B-1", "B-2"],
  medicine_disposal: ["F-3"],
};

/** 설정 오류 목록. 비어 있으면 정상. 빠진 조합·순서가 뒤집힌 범위·high < low를 찾는다. */
export function validateRules(): string[] {
  const errors: string[] = [];
  for (const [code, times] of Object.entries(TIME_RULES)) {
    if (!STEP_INSTRUCTIONS[code as StepCategoryCode]) {
      errors.push(`${code}: 안내 문구 없음`);
    }
    for (const [quantity, [min, max]] of Object.entries(times)) {
      if (!(Number.isFinite(min) && Number.isFinite(max) && min > 0 && min <= max)) {
        errors.push(`${code} ${quantity}: 시간 범위가 잘못됨 [${min}, ${max}]`);
      }
    }
    if (times.high[0] < times.low[0] || times.high[1] < times.low[1]) {
      errors.push(`${code}: high 범위가 low보다 작음`);
    }
  }
  return errors;
}
