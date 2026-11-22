// 사진 분석. 화면은 이 함수만 부른다. (중계 서버·VLM을 직접 부르지 않는다)
// 실패하면 AnalyzeError를 던진다. 화면은 이를 잡아 재시도·재촬영을 제공한다. (분석 성공 후에만 청소 진행)
// 판독 불가(status: "unreadable")는 오류가 아니라 정상 결과로 돌려준다. 화면이 재촬영을 안내한다.

import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import type { AnalysisResult, AnalyzeRequest } from "../../types/analysis";
import { analyzePhotoMock } from "./analyzePhoto.mock";
import { parseAnalysisResult } from "./validate";

const MAX_SIDE_PX = 1024;
const JPEG_QUALITY = 0.7;
// 분석 대기 제한 (A 명세 A-02): 요청 시작부터 응답 검증까지 30초 (물건이 많으면 서버 응답만 12초 넘게 걸려 15초에서 늘림)
const TIMEOUT_MS = 30_000;
// 배포된 분석 중계 서버. 비밀값이 아니다. 다른 서버를 쓸 때만 .env의 EXPO_PUBLIC_ANALYZE_URL로 바꾼다.
const DEFAULT_ANALYZE_URL = "https://ildan-analyze.ildan.workers.dev";

export type AnalyzeErrorReason =
  | "image" // 사진을 읽거나 줄이지 못함
  | "network" // 오프라인 등으로 서버에 닿지 못함
  | "timeout" // 30초 안에 응답이 없음
  | "server" // 서버가 실패 응답을 줌
  | "invalid_result"; // 응답이 데이터 계약과 맞지 않음

export class AnalyzeError extends Error {
  readonly reason: AnalyzeErrorReason;
  readonly cause: unknown;

  constructor(reason: AnalyzeErrorReason, options?: { cause?: unknown }) {
    super(`사진 분석 실패: ${reason}`);
    this.name = "AnalyzeError";
    this.reason = reason;
    this.cause = options?.cause;
  }
}

/** 긴 변이 1024px 이하가 되도록 줄인 JPEG의 base64 */
async function toSmallJpegBase64(uri: string): Promise<string> {
  try {
    const image = await ImageManipulator.manipulate(uri, {
      maxWidth: MAX_SIDE_PX,
      maxHeight: MAX_SIDE_PX,
    }).renderAsync();
    const saved = await image.saveAsync({
      base64: true,
      compress: JPEG_QUALITY,
      format: SaveFormat.JPEG,
    });
    if (!saved.base64) throw new Error("base64가 비어 있음");
    return saved.base64;
  } catch (cause) {
    throw new AnalyzeError("image", { cause });
  }
}

async function postToServer(body: AnalyzeRequest): Promise<unknown> {
  const baseUrl = process.env.EXPO_PUBLIC_ANALYZE_URL || DEFAULT_ANALYZE_URL;

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(`${baseUrl.replace(/\/$/, "")}/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (cause) {
    throw new AnalyzeError(timedOut ? "timeout" : "network", { cause });
  } finally {
    clearTimeout(timer);
  }

  let data: unknown;
  try {
    data = await res.json();
  } catch (cause) {
    throw new AnalyzeError("server", { cause });
  }
  const { ok, result } = (data ?? {}) as { ok?: unknown; result?: unknown };
  if (!res.ok || ok !== true) {
    throw new AnalyzeError("server", { cause: data });
  }
  return result;
}

/**
 * 사진 한 장을 분석한다.
 * @param uri 촬영한 사진의 로컬 URI
 */
export async function analyzePhoto(uri: string): Promise<AnalysisResult> {
  if (process.env.EXPO_PUBLIC_USE_MOCK_AI === "1") {
    return analyzePhotoMock(uri);
  }

  try {
    const imageBase64 = await toSmallJpegBase64(uri);
    const raw = await postToServer({ imageBase64 });
    const result = parseAnalysisResult(raw);
    if (!result) throw new AnalyzeError("invalid_result", { cause: raw });
    return result;
  } catch (error) {
    console.error(error);
    throw error instanceof AnalyzeError
      ? error
      : new AnalyzeError("server", { cause: error });
  }
}
