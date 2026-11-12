// 사진 분석. 화면은 이 함수만 부른다. (중계 서버·VLM을 직접 부르지 않는다)
// 실패하면 AnalyzeError를 던진다. 화면은 이를 잡아 "구역 직접 선택"으로 넘어간다.

import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import type {
  AnalysisResult,
  AnalyzeRequest,
  RoomType,
} from "../../types/analysis";
import { analyzePhotoMock } from "./analyzePhoto.mock";
import { parseAnalysisResult } from "./validate";

const MAX_SIDE_PX = 1024;
const JPEG_QUALITY = 0.7;
const TIMEOUT_MS = 20_000;

export type AnalyzeErrorReason =
  | "config" // 서버 주소가 설정되지 않음
  | "image" // 사진을 읽거나 줄이지 못함
  | "network" // 오프라인 등으로 서버에 닿지 못함
  | "timeout" // 20초 안에 응답이 없음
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
  const baseUrl = process.env.EXPO_PUBLIC_ANALYZE_URL;
  if (!baseUrl) throw new AnalyzeError("config");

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
 * @param uri 촬영하거나 고른 사진의 로컬 URI
 * @param roomType 사용자가 촬영 전에 고른 방 종류
 */
export async function analyzePhoto(
  uri: string,
  roomType: RoomType,
): Promise<AnalysisResult> {
  if (process.env.EXPO_PUBLIC_USE_MOCK_AI === "1") {
    return analyzePhotoMock(uri, roomType);
  }

  try {
    const imageBase64 = await toSmallJpegBase64(uri);
    const raw = await postToServer({ roomType, imageBase64 });
    const result = parseAnalysisResult(raw, roomType);
    if (!result) throw new AnalyzeError("invalid_result", { cause: raw });
    return result;
  } catch (error) {
    console.error(error);
    throw error instanceof AnalyzeError
      ? error
      : new AnalyzeError("server", { cause: error });
  }
}
