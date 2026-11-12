// VLM 호출. 제공자를 바꿀 때는 이 파일만 바꾼다. (지금: Gemini Interactions API)
// 사진과 응답 본문은 로그에 남기지 않는다.

import { buildPrompt } from "../../lib/ai/prompt";
import {
  AMOUNTS,
  AREAS_BY_ROOM,
  MAX_OBJECT_NAME_LENGTH,
  MAX_OBJECTS,
  type RoomType,
} from "../../types/analysis";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const TIMEOUT_MS = 15_000;

export type VlmConfig = { apiKey: string; model: string };

/** 방 종류에 맞춘 출력 JSON 스키마 (선택지를 enum으로 고정) */
function resultSchema(roomType: RoomType) {
  return {
    type: "object",
    properties: {
      area: { type: "string", enum: [...AREAS_BY_ROOM[roomType]] },
      objects: {
        type: "array",
        maxItems: MAX_OBJECTS,
        items: {
          type: "object",
          properties: {
            name: { type: "string", maxLength: MAX_OBJECT_NAME_LENGTH },
            nameKo: { type: "string", maxLength: MAX_OBJECT_NAME_LENGTH },
          },
          required: ["name", "nameKo"],
        },
      },
      amount: { type: "string", enum: [...AMOUNTS] },
    },
    required: ["area", "objects", "amount"],
  };
}

/** 응답에서 모델이 쓴 마지막 텍스트를 꺼낸다. */
function extractText(data: unknown): string | null {
  if (typeof data !== "object" || data === null) return null;
  const { output_text, steps } = data as {
    output_text?: unknown;
    steps?: unknown;
  };
  if (typeof output_text === "string") return output_text;
  if (!Array.isArray(steps)) return null;

  const last = [...steps]
    .reverse()
    .find((step) => step?.type === "model_output");
  if (!Array.isArray(last?.content)) return null;
  const text = last.content
    .filter((part: { type?: unknown }) => part?.type === "text")
    .map((part: { text?: unknown }) => part.text)
    .join("");
  return text || null;
}

/** 사진을 분석해 모델이 돌려준 JSON을 그대로 반환한다. 검사는 호출한 쪽에서 한다. */
export async function analyzeImage(
  config: VlmConfig,
  roomType: RoomType,
  imageBase64: string,
): Promise<unknown> {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "x-goog-api-key": config.apiKey,
      "Content-Type": "application/json",
      "Api-Revision": "2026-05-20",
    },
    body: JSON.stringify({
      model: config.model,
      // 대화를 Gemini 쪽에 저장하지 않는다 (이어 묻기 기능을 쓰지 않음)
      store: false,
      input: [
        { type: "text", text: buildPrompt(roomType) },
        { type: "image", data: imageBase64, mime_type: "image/jpeg" },
      ],
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: resultSchema(roomType),
      },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`VLM HTTP ${res.status}`);
  }
  const text = extractText(await res.json());
  if (text === null) throw new Error("VLM 응답에 텍스트가 없음");
  return JSON.parse(text);
}
