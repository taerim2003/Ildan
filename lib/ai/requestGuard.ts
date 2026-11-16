// 분석 요청 ID와 늦은 응답 무시 (MVP A-02).
// 재촬영·취소·시간 초과 뒤에 도착한 이전 요청의 결과가 새 사진의 결과를 덮어쓰지 않게 한다.

import { randomUUID } from "expo-crypto";

let currentRequestId: string | null = null;

export type GuardedResult<T> =
  | { status: "current"; requestId: string; value: T }
  | { status: "stale"; requestId: string };

/**
 * 새 분석 요청을 시작한다. 이전 요청은 자동으로 무효가 된다.
 * task가 끝났을 때 그 사이 다른 요청이 시작됐거나 취소됐으면 "stale"을 돌려준다 (결과를 쓰지 않는다).
 * task가 던진 오류도 현재 요청일 때만 다시 던진다.
 *
 * 예: const r = await runGuarded(() => analyzePhoto(uri));
 *     if (r.status === "stale") return; // 무시
 *     // r.requestId를 analysis_request_id로 저장
 */
export async function runGuarded<T>(
  task: (requestId: string) => Promise<T>,
): Promise<GuardedResult<T>> {
  const requestId = randomUUID();
  currentRequestId = requestId;
  try {
    const value = await task(requestId);
    return currentRequestId === requestId
      ? { status: "current", requestId, value }
      : { status: "stale", requestId };
  } catch (error) {
    if (currentRequestId !== requestId) return { status: "stale", requestId };
    throw error;
  }
}

/** 진행 중인 요청을 무효로 한다 (다시 촬영·화면 나가기·시간 초과 시). */
export function cancelCurrentRequest(): void {
  currentRequestId = null;
}

/** 이 요청 ID가 아직 현재 요청인지 */
export function isCurrentRequest(requestId: string): boolean {
  return currentRequestId === requestId;
}
