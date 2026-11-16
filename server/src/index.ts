// 사진 분석 중계 함수 (Cloudflare Worker). POST /analyze 하나만 처리한다.
// API 키는 여기에만 있다. 사진은 저장하거나 로그에 남기지 않는다.

import { parseAnalysisResult } from "../../lib/ai/validate";
import type { AnalyzeResponse } from "../../types/analysis";
import { type GeminiProxy, PROXY_NAME } from "./geminiProxy";

export { GeminiProxy } from "./geminiProxy";

interface Env {
  ANTHROPIC_API_KEY?: string;
  ANTHROPIC_MODEL: string;
  GEMINI_PROXY: DurableObjectNamespace<GeminiProxy>;
}

// 긴 변 1024px JPEG면 수백 KB. base64 약 2MB를 넘으면 거절한다.
const MAX_BASE64_LENGTH = 2_000_000;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

/**
 * 미국 jurisdiction의 Durable Object 네임스페이스.
 * 로컬 개발 서버(wrangler dev, workerd)는 jurisdiction을 지원하지 않아서, 그때는 지역 고정 없이 쓴다.
 */
function usNamespace(
  ns: DurableObjectNamespace<GeminiProxy>,
): DurableObjectNamespace<GeminiProxy> {
  try {
    return ns.jurisdiction("us");
  } catch {
    console.error("jurisdiction 미지원(로컬 개발): 지역 고정 없이 실행");
    return ns;
  }
}

function reply(body: AnalyzeResponse, status: number): Response {
  return Response.json(body, { status, headers: CORS_HEADERS });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (new URL(request.url).pathname !== "/analyze" || request.method !== "POST") {
      return new Response("Not Found", { status: 404, headers: CORS_HEADERS });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return reply({ ok: false, error: "invalid_input" }, 400);
    }
    const { imageBase64 } = (body ?? {}) as Record<string, unknown>;
    if (
      typeof imageBase64 !== "string" ||
      imageBase64.length === 0 ||
      imageBase64.length > MAX_BASE64_LENGTH
    ) {
      return reply({ ok: false, error: "invalid_input" }, 400);
    }

    if (!env.ANTHROPIC_API_KEY) {
      console.error("ANTHROPIC_API_KEY가 설정되지 않음");
      return reply({ ok: false, error: "analysis_failed" }, 500);
    }

    try {
      // VLM 호출은 미국에 고정된 Durable Object에서 한다 (geminiProxy.ts 참고).
      const proxy = usNamespace(env.GEMINI_PROXY).getByName(PROXY_NAME, {
        locationHint: "wnam",
      });
      const raw = await proxy.analyze(
        { apiKey: env.ANTHROPIC_API_KEY, model: env.ANTHROPIC_MODEL },
        imageBase64,
      );
      const result = parseAnalysisResult(raw);
      if (!result) {
        console.error("VLM 출력이 데이터 계약과 맞지 않음");
        return reply({ ok: false, error: "analysis_failed" }, 502);
      }
      return reply({ ok: true, result }, 200);
    } catch (error) {
      console.error("분석 실패:", error instanceof Error ? error.message : error);
      return reply({ ok: false, error: "analysis_failed" }, 502);
    }
  },
};
