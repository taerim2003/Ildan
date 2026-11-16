// VLM 호출. 제공자를 바꿀 때는 이 파일만 바꾼다. (지금: Gemini Interactions API)
// 사진과 응답 본문은 로그에 남기지 않는다.

import { buildPrompt } from "../../lib/ai/prompt";
import {
  ANALYSIS_STATUSES,
  CATEGORY_CODES,
  CONTENT_STATES,
  QUANTITIES,
} from "../../types/analysis";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const TIMEOUT_MS = 15_000;

export type VlmConfig = { apiKey: string; model: string };

const contentState = { type: "string", enum: [...CONTENT_STATES] };

/** 출력 JSON 스키마 (A 명세 v0.3, 3절). 선택지는 types/analysis.ts에서 가져와 enum으로 고정한다. */
const RESULT_SCHEMA = {
  type: "object",
  properties: {
    status: { type: "string", enum: [...ANALYSIS_STATUSES] },
    area: { type: ["string", "null"] },
    targets: {
      type: "array",
      items: {
        type: "object",
        properties: {
          target_id: { type: "string" },
          category_code: { type: "string", enum: [...CATEGORY_CODES] },
          quantity: { type: "string", enum: [...QUANTITIES] },
          contents: {
            type: "object",
            properties: { liquid: contentState, food: contentState },
            required: ["liquid", "food"],
          },
          bbox: {
            type: ["array", "null"],
            items: { type: "number" },
            minItems: 4,
            maxItems: 4,
          },
        },
        required: ["target_id", "category_code", "quantity", "contents", "bbox"],
      },
    },
  },
  required: ["status", "area", "targets"],
};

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

/**
 * Gemini는 bbox를 0~1000 정수 좌표로 돌려준다. 계약은 0~1이므로 네 값이 모두 0~1000이고
 * 하나라도 1보다 크면 1000으로 나눈다. 그 밖의 값은 건드리지 않고 검사(validate)에 맡긴다.
 */
export function normalizeBboxes(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null) return raw;
  const { targets } = raw as { targets?: unknown };
  if (!Array.isArray(targets)) return raw;
  for (const target of targets) {
    const bbox = (target as { bbox?: unknown } | null)?.bbox;
    if (!Array.isArray(bbox) || bbox.length !== 4) continue;
    const inThousandScale = bbox.every(
      (n) => typeof n === "number" && n >= 0 && n <= 1000,
    );
    if (inThousandScale && bbox.some((n) => n > 1)) {
      (target as { bbox: number[] }).bbox = bbox.map((n) => n / 1000);
    }
  }
  return raw;
}

/** 사진을 분석해 모델이 돌려준 JSON을 반환한다 (bbox 단위만 0~1로 맞춤). 검사는 호출한 쪽에서 한다. */
export async function analyzeImage(
  config: VlmConfig,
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
        { type: "text", text: buildPrompt() },
        { type: "image", data: imageBase64, mime_type: "image/jpeg" },
      ],
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: RESULT_SCHEMA,
      },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`VLM HTTP ${res.status}`);
  }
  const text = extractText(await res.json());
  if (text === null) throw new Error("VLM 응답에 텍스트가 없음");
  return normalizeBboxes(JSON.parse(text));
}
