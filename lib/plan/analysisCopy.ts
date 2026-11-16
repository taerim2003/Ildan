// 사진 분석·계획 연결 화면 문구 (촬영 → 분석 → 미션). 화면은 여기서만 문구를 가져온다.

import type { AnalyzeErrorReason } from "../ai/analyzePhoto";

export const ANALYSIS_COPY = {
  // A-02 명세 초안 문구
  analyzing: "사진 속 작은 구역을 확인하고 있어요.",
  // A-04 명세 초안 문구 (no_target)
  noTarget: "사진에서 정리할 대상을 확인하지 못했어요.",
  unreadable: "사진이 어둡거나 흐려서 확인하기 어려워요. 다시 촬영해 주세요.",
  planFailed: "청소 계획을 만들지 못했어요. 다시 시도해 주세요.",
  retry: "다시 시도",
  retake: "다시 촬영",
  /** 미션 화면 위쪽에 보여줄 구역·시간 요약 */
  planSummary: (area: string, minMinutes: number, maxMinutes: number) =>
    `${area} · 예상 ${minMinutes}~${maxMinutes}분`,
  /** 청소를 마친 뒤 후속 안내 목록의 제목 */
  tipsTitle: "해당한다면 이것도 해 보세요",
} as const;

/** analyzePhoto 실패 이유별 안내 */
export const ANALYZE_ERROR_COPY: Record<AnalyzeErrorReason, string> = {
  config: "분석 서버 주소가 설정되지 않았어요.",
  image: "사진을 준비하지 못했어요. 다시 촬영해 주세요.",
  network: "인터넷 연결을 확인하고 다시 시도해 주세요.",
  timeout: "분석이 오래 걸리고 있어요. 다시 시도해 주세요.",
  server: "분석 중 문제가 생겼어요. 다시 시도해 주세요.",
  invalid_result: "분석 결과를 확인하지 못했어요. 다시 시도해 주세요.",
};
