// 청소 계획과 실행 상태 데이터 계약 (MVP B 명세 v0.3, 3절·5절).
// 필드 이름은 명세서와 같게 snake_case로 쓴다. 시각은 ISO 8601 문자열이다.

import type { Action, CategoryCode, Severity, Target } from "./analysis";

/**
 * 미션에 붙는 품목 코드. VLM 출력 코드에 파생 안내 코드를 더한 것.
 * A-5(액체류)는 내용물 확인 선행 미션, C-2(세탁물)는 세탁 확인 안내에 쓴다. I-1은 미션을 만들지 않는다.
 */
export type StepCategoryCode = CategoryCode | "A-5" | "C-2";

/** 미션 안의 물체 하나. 화면에 이름(굵게)과 치우는 방법(작게)을 보여준다. */
export type StepItem = {
  target_id: string;
  name: string;
  /** VLM 문장, 없으면 행동별 기본 문구 */
  instruction: string;
};

/** 기본 미션 하나. 1미션 = 행동과 목적지가 같은 대상 묶음. */
export type CoreStep = {
  /** 계획 안에서 유일하고 변하지 않는 ID */
  step_id: string;
  /** 묶음의 첫 대상 품목 코드 (참고용. 미션은 action으로 묶는다) */
  category_code: StepCategoryCode;
  action: Action;
  /** A 분석 결과의 실제 target_id 목록 */
  target_ids: string[];
  /** 미션 제목 (예: "개수대로 옮기기"). lib/plan의 템플릿에서 만든다 */
  title: string;
  /** 물체별 이름과 치우는 방법 */
  items: StepItem[];
  /** 한 줄 안내. 물체가 하나면 그 물체의 문장, 여럿이면 모두 같은 문장일 때 그 문장, 아니면 행동별 기본 문구 */
  instruction: string;
  /** 할 일 아래에 작게 보여 줄 보조 안내 (예: 트랙2 쓰레기 탈출구). 없으면 생략 */
  hint?: string;
};

/** 청소 의지 레벨 (온보딩 설문). low = 1단계, medium = 2단계, high = 3단계 */
export const MOTIVATION_LEVELS = ["low", "medium", "high"] as const;
export type MotivationLevel = (typeof MOTIVATION_LEVELS)[number];

/**
 * 안내 방식 트랙. 청소 레벨 × 방 상태로 정한다 (lib/plan/rules.ts의 TRACK_TABLE).
 * track1: 지금 기본 안내(전부, 종류별 분리) / track2: 티 나는 것 몇 개만, 매 단계 응원
 */
export const TRACKS = ["track1", "track2"] as const;
export type Track = (typeof TRACKS)[number];

/** 후속 안내 종류 (B 명세 4절 "후속 안내 후보") */
export const OPTIONAL_TASK_KINDS = [
  "trash_disposal", // 일반 쓰레기 배출
  "recycling", // 분리수거
  "food_waste", // 음식물 배출
  "dishwashing", // 설거지
  "medicine_disposal", // 폐의약품 처리
  "laundry", // 빨래
  "sort_later", // heavy 모드에서 미룬 분리배출
] as const;
export type OptionalTaskKind = (typeof OPTIONAL_TASK_KINDS)[number];

/** 후속 안내 후보. C 결과에서 조건부로 보여주며 완료 버튼·시간·수행 상태를 만들지 않는다. */
export type OptionalTask = {
  kind: OptionalTaskKind;
  target_ids: string[];
};

/**
 * A-05에서 보여주고 B가 그대로 실행하는 계획. 시작 후 바꾸지 않는다.
 * 예외: "하나 더 해볼까요?"를 누르면 extra_steps의 첫 미션을 core_steps 끝으로 옮긴다 (addExtraStep).
 */
export type PlanSnapshot = {
  plan_id: string;
  rules_version: string;
  /** 고정 순서의 기본 미션. 비어 있으면 시작하지 않는다. */
  core_steps: CoreStep[];
  optional_tasks: OptionalTask[];
  /** 난이도. 값 목록은 B의 UT로 확정한다. */
  difficulty: string;
  estimated_minutes_min: number;
  estimated_minutes_max: number;
  /** 안내 트랙. 2026-11-22 이전에 저장된 계획에는 없으며, 없으면 track1로 본다 */
  track?: Track;
  /**
   * 트랙2에서 고르지 않은 미션 (고른 순서대로). 끝난 뒤 "하나 더 해볼까요?"를 누르면 앞에서부터 하나씩 core_steps로 옮긴다.
   * 옮기기 전에는 완료율·시간에 넣지 않는다
   */
  extra_steps?: CoreStep[];
};

/** buildPlan의 입력 (A → 계획 생성). 구역명은 표시용이며 규칙 해석에 쓰지 않는다. */
export type PlanInput = {
  session_id: string;
  confirmed_area_name: string;
  /** AI가 본 방 상태. 청소 레벨과 함께 트랙을 정한다 */
  severity: Severity;
  /** 온보딩 설문의 청소 의지 레벨. 저장된 값이 없으면 medium */
  motivation_level: MotivationLevel;
  targets: Target[];
  analysis_request_id: string;
};

/** pending: 아직 안 함 / completed: 완료 / excluded: 대상 아님(분모에서 뺌) / deferred: 보류(분모 유지) */
export const STEP_STATES = [
  "pending",
  "completed",
  "excluded",
  "deferred",
] as const;
export type StepState = (typeof STEP_STATES)[number];

/** completed: 유효 미션 전부 완료 / finished_early: 남은 미션이 있음 / no_applicable_steps: 전부 대상 제외 */
export const FINISH_TYPES = [
  "completed",
  "finished_early",
  "no_applicable_steps",
] as const;
export type FinishType = (typeof FINISH_TYPES)[number];

/** 활동 구간 하나. 명시적 일시정지와 기본 종료에서만 닫는다. */
export type ActivityInterval = {
  started_at: string;
  /** 열려 있는 구간이면 null */
  ended_at: string | null;
  /** 닫힌 구간의 실제 누적 초 */
  elapsed_seconds: number;
};
