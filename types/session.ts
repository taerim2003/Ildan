// 기기에 저장하는 기록 데이터 계약 (A 명세 5절 로컬 저장 항목, B 명세 3절, C 명세 C-06~C-09).
// 필드 이름은 명세서와 같게 snake_case로 쓴다. 시각은 ISO 8601 문자열이다.

import type { Target } from "./analysis";
import type {
  ActivityInterval,
  FinishType,
  PlanSnapshot,
  StepState,
} from "./plan";

/** A-04에서 확정할 때 함께 저장하는 공통 항목 */
type ConfirmedPhoto = {
  record_id: string;
  /** 확정 사진의 기록용 경로. ok·no_target 모두 필수 */
  before_photo_uri: string;
  /** 방향 보정 사진의 크기 (bbox 좌표의 기준) */
  photo_width: number;
  photo_height: number;
  /** VLM이 붙인 원래 구역명 */
  ai_area_name: string;
  /** 사용자가 확인·수정한 구역명. 화면 표시와 기록의 기준 */
  confirmed_area_name: string;
  captured_at: string;
  confirmed_at: string;
  analysis_request_id: string;
  prompt_version: string;
};

/** 정리 대상 없음 기록. 청소 세션이 아니라 B·C로 넘어가지 않는다. */
export type NoTargetRecord = ConfirmedPhoto & {
  analysis_status: "no_target";
  targets: [];
};

/** ready: 계획 준비됨 / in_progress: 청소 중 / paused: 일시정지 / finished: 기본 청소 종료 확정 */
export const SESSION_STATES = [
  "ready",
  "in_progress",
  "paused",
  "finished",
] as const;
export type SessionState = (typeof SESSION_STATES)[number];

/** 청소 후 사진: 촬영해 확정함 / 건너뜀 */
export type AfterPhotoStatus = "captured" | "skipped";

/** 청소 세션 기록 (analysis_status=ok). 단계마다 채워지는 필드는 그 전에는 null이다. */
export type CleanSession = ConfirmedPhoto & {
  analysis_status: "ok";
  /** record_id와 같은 세션의 식별자 */
  session_id: string;
  targets: Target[];

  // A-05: 계획 준비
  plan_snapshot: PlanSnapshot | null;
  state: SessionState | null;

  // A-06: 최초 시작 시각. 다시 시작해도 바꾸지 않는다.
  started_at: string | null;

  // B: 실행 상태 (plan_snapshot 원본은 바꾸지 않는다)
  current_step_id: string | null;
  step_states: Record<string, StepState>;
  activity_intervals: ActivityInterval[];
  active_elapsed_seconds: number;
  paused_at: string | null;

  // B-06: 기본 청소 종료 (한 번만 확정)
  finish_type: FinishType | null;
  finished_at: string | null;
  /**
   * 완료 기본 미션 ÷ 유효 기본 미션(원본 − 대상 제외) × 100. 0~100이며 소수점을 보존하고 화면에서만 반올림한다.
   * 유효 미션이 0이면 null. 청결도 점수가 아니다.
   */
  completion_rate: number | null;

  // C-07~C-09: 청소 후 촬영과 결과 저장
  after_photo_uri: string | null;
  after_captured_at: string | null;
  after_photo_status: AfterPhotoStatus | null;
  result_saved_at: string | null;
};

/** 기기에 저장되는 기록 하나 */
export type CleanRecord = CleanSession | NoTargetRecord;
