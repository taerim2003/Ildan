// VLM 호출. 제공자를 바꿀 때는 이 파일만 바꾼다. (지금: Claude, Anthropic Messages API)
// 사진과 응답 본문은 로그에 남기지 않는다.

import Anthropic from "@anthropic-ai/sdk";
import { buildPrompt } from "../../lib/ai/prompt";
import {
  ACTIONS,
  ANALYSIS_STATUSES,
  CATEGORY_CODES,
  CONTENT_STATES,
  IMPACTS,
  QUANTITIES,
  SEVERITIES,
} from "../../types/analysis";

// 앱의 대기 제한(30초)보다 조금 짧게 두어, 앱이 먼저 포기하기 전에 서버가 실패를 돌려준다.
const TIMEOUT_MS = 28_000;
// 2048이면 물건이 13개쯤일 때 응답이 잘려 분석 전체가 실패했다 (2026-11-22). 쓴 만큼만 과금된다.
const MAX_TOKENS = 8192;

export type VlmConfig = { apiKey: string; model: string };

const contentState = { type: "string", enum: [...CONTENT_STATES] };

/**
 * 출력 JSON 스키마 (A 명세 v0.3, 3절 + severity·물체별 치우는 방법). 선택지는 types/analysis.ts에서 가져와 enum으로 고정한다.
 * Claude 구조화 출력 형식: 객체마다 additionalProperties: false, null 허용은 anyOf로 쓴다.
 * bbox 길이(4)·범위와 이름·문장 길이는 lib/ai/validate.ts가 검사한다.
 */
const RESULT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    status: { type: "string", enum: [...ANALYSIS_STATUSES] },
    area: { anyOf: [{ type: "string" }, { type: "null" }] },
    severity: {
      anyOf: [{ type: "string", enum: [...SEVERITIES] }, { type: "null" }],
    },
    targets: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          target_id: { type: "string" },
          category_code: { type: "string", enum: [...CATEGORY_CODES] },
          quantity: { type: "string", enum: [...QUANTITIES] },
          contents: {
            type: "object",
            additionalProperties: false,
            properties: { liquid: contentState, food: contentState },
            required: ["liquid", "food"],
          },
          bbox: {
            anyOf: [{ type: "array", items: { type: "number" } }, { type: "null" }],
          },
          name: { type: "string" },
          action: { type: "string", enum: [...ACTIONS] },
          destination: { anyOf: [{ type: "string" }, { type: "null" }] },
          instruction: { type: "string" },
          impact: { type: "string", enum: [...IMPACTS] },
        },
        required: [
          "target_id",
          "category_code",
          "quantity",
          "contents",
          "bbox",
          "name",
          "action",
          "destination",
          "instruction",
          "impact",
        ],
      },
    },
  },
  required: ["status", "area", "severity", "targets"],
};

/** 사진을 분석해 모델이 돌려준 JSON을 그대로 반환한다. 검사는 호출한 쪽에서 한다. */
export async function analyzeImage(
  config: VlmConfig,
  imageBase64: string,
): Promise<unknown> {
  // 재시도는 하지 않는다 (앱이 사용자 선택으로 재시도). 28초 안에 끝나지 않으면 실패.
  const client = new Anthropic({
    apiKey: config.apiKey,
    maxRetries: 0,
    timeout: TIMEOUT_MS,
  });

  const response = await client.beta.messages.create({
    model: config.model,
    max_tokens: MAX_TOKENS,
    // 안전 분류기가 거절하면 같은 요청을 다른 모델로 자동 재시도한다 (거절 사유별 기본 경로).
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    // 정해진 코드를 고르는 분류라 생각(thinking)은 끈다. 노력 수준은 low였으나 같은 장면에서도
    // 매번 다른 물건 몇 개가 빠져서 medium으로 올렸다 (2026-11-19).
    thinking: { type: "between_tools" },
    output_config: {
      effort: "medium",
      format: { type: "json_schema", schema: RESULT_SCHEMA },
    },
    // 프롬프트는 모든 요청에 같으므로 system에 두고 캐시한다. 사진은 그 뒤(messages)에 둔다.
    system: [
      { type: "text", text: buildPrompt(), cache_control: { type: "ephemeral" } },
    ],
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: "image/jpeg", data: imageBase64 },
          },
        ],
      },
    ],
  });

  if (response.stop_reason !== "end_turn") {
    throw new Error(`VLM 응답 중단: ${response.stop_reason}`);
  }
  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
  if (!text) throw new Error("VLM 응답에 텍스트가 없음");
  return JSON.parse(text);
}
