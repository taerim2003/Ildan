// 사진 분석 중계 함수 (Cloudflare Worker). POST /analyze 하나만 처리한다.
// API 키는 여기에만 있다. 사진은 저장하거나 로그에 남기지 않는다.
// 주소가 앱에 들어 있어 누구나 부를 수 있으므로, IP당 요청 수와 하루 전체 횟수를 제한한다.

import { parseAnalysisResult } from "../../lib/ai/validate";
import type { AnalyzeResponse } from "../../types/analysis";
import { type GeminiProxy, PROXY_NAME, type ProxyResult } from "./geminiProxy";

export { GeminiProxy } from "./geminiProxy";

interface Env {
	ANTHROPIC_API_KEY?: string;
	ANTHROPIC_MODEL: string;
	DAILY_LIMIT: string;
	ALLOWED_ORIGINS: string;
	ANALYZE_LIMITER: RateLimit;
	GEMINI_PROXY: DurableObjectNamespace<GeminiProxy>;
}

// 긴 변 1024px JPEG면 수백 KB. base64 약 2MB를 넘으면 거절한다.
const MAX_BASE64_LENGTH = 2_000_000;

// 앱은 항상 JPEG를 보낸다. JPEG의 base64는 이 문자로 시작한다.
const JPEG_BASE64_PREFIX = "/9j/";

/**
 * 허용된 웹 주소에서 온 요청에만 CORS 헤더를 붙인다.
 * 네이티브 앱은 Origin을 보내지 않고 CORS 검사도 받지 않아서 헤더가 없어도 된다.
 */
function corsHeaders(request: Request, env: Env): Record<string, string> {
	const origin = request.headers.get("Origin");
	const allowed = env.ALLOWED_ORIGINS.split(",").map((o) => o.trim());
	if (!origin || !allowed.includes(origin)) return { Vary: "Origin" };
	return {
		"Access-Control-Allow-Origin": origin,
		"Access-Control-Allow-Methods": "POST, OPTIONS",
		"Access-Control-Allow-Headers": "Content-Type",
		Vary: "Origin",
	};
}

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

function reply(
	body: AnalyzeResponse,
	status: number,
	headers: Record<string, string>,
): Response {
	return Response.json(body, { status, headers });
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const cors = corsHeaders(request, env);
		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers: cors });
		}
		if (
			new URL(request.url).pathname !== "/analyze" ||
			request.method !== "POST"
		) {
			return new Response("Not Found", { status: 404, headers: cors });
		}

		// 본문을 읽기 전에 IP당 요청 수부터 본다. 응답 본문은 데이터 계약(AnalyzeResponse)을 그대로 쓴다.
		const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
		const { success } = await env.ANALYZE_LIMITER.limit({ key: ip });
		if (!success) {
			return reply({ ok: false, error: "analysis_failed" }, 429, cors);
		}

		let body: unknown;
		try {
			body = await request.json();
		} catch {
			return reply({ ok: false, error: "invalid_input" }, 400, cors);
		}
		const { imageBase64 } = (body ?? {}) as Record<string, unknown>;
		if (
			typeof imageBase64 !== "string" ||
			imageBase64.length === 0 ||
			imageBase64.length > MAX_BASE64_LENGTH ||
			!imageBase64.startsWith(JPEG_BASE64_PREFIX)
		) {
			return reply({ ok: false, error: "invalid_input" }, 400, cors);
		}

		if (!env.ANTHROPIC_API_KEY) {
			console.error("ANTHROPIC_API_KEY가 설정되지 않음");
			return reply({ ok: false, error: "analysis_failed" }, 500, cors);
		}

		try {
			// VLM 호출은 미국에 고정된 Durable Object에서 한다 (geminiProxy.ts 참고).
			const proxy = usNamespace(env.GEMINI_PROXY).getByName(PROXY_NAME, {
				locationHint: "wnam",
			});
			// RPC 반환 타입은 unknown 필드(raw)를 지워 버려서, 원래 타입으로 되돌린다.
			const proxyResult = (await proxy.analyze(
				{
					apiKey: env.ANTHROPIC_API_KEY,
					model: env.ANTHROPIC_MODEL,
					dailyLimit: Number(env.DAILY_LIMIT),
				},
				imageBase64,
			)) as ProxyResult;
			if (proxyResult.status === "limited") {
				console.error("하루 분석 상한 도달");
				return reply({ ok: false, error: "analysis_failed" }, 429, cors);
			}
			const result = parseAnalysisResult(proxyResult.raw);
			if (!result) {
				console.error("VLM 출력이 데이터 계약과 맞지 않음");
				return reply({ ok: false, error: "analysis_failed" }, 502, cors);
			}
			return reply({ ok: true, result }, 200, cors);
		} catch (error) {
			console.error(
				"분석 실패:",
				error instanceof Error ? error.message : error,
			);
			return reply({ ok: false, error: "analysis_failed" }, 502, cors);
		}
	},
};
