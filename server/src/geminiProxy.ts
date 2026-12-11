// 미국에 고정된 Durable Object에서 VLM을 부른다. 이름은 Gemini를 쓰던 때 그대로지만, 지금은 vlm.ts의 모델(Claude)을 부른다.
// VLM API는 일부 지역(예: 홍콩)에서 막혀 있을 수 있다 (Gemini에서 "User location is not supported" 확인).
// Worker는 사용자와 가까운 데이터센터에서 실행되므로, VLM 호출만 미국 안에서 실행되는 이 객체로 보낸다.
// 모든 분석이 이 객체 하나를 거치므로 하루 분석 횟수도 여기서 센다.
// 사진은 저장하지 않는다. Durable Object 저장소에는 하루 횟수(날짜·숫자)만 둔다.

import { DurableObject } from "cloudflare:workers";
import { analyzeImage, type VlmConfig } from "./vlm";

export type ProxyConfig = VlmConfig & { dailyLimit: number };

/** limited: 오늘 상한에 닿아 VLM을 부르지 않음. ok: 모델이 돌려준 JSON(검사는 호출한 쪽에서) */
export type ProxyResult =
	| { status: "limited" }
	| { status: "ok"; raw: unknown };

type DailyCount = { date: string; count: number };

const DAILY_COUNT_KEY = "daily-count";
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 한국 시간 기준 오늘 날짜 (YYYY-MM-DD) */
function todayKst(): string {
	return new Date(Date.now() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

export class GeminiProxy extends DurableObject {
	async analyze(
		config: ProxyConfig,
		imageBase64: string,
	): Promise<ProxyResult> {
		// 읽기와 쓰기 사이에 다른 I/O가 없어서, 동시에 들어온 요청도 하나씩 차례로 센다.
		// 실패한 분석도 비용이 들 수 있으므로 VLM을 부르기 전에 센다.
		const today = todayKst();
		const saved = await this.ctx.storage.get<DailyCount>(DAILY_COUNT_KEY);
		const count = saved?.date === today ? saved.count : 0;
		if (count >= config.dailyLimit) return { status: "limited" };
		await this.ctx.storage.put<DailyCount>(DAILY_COUNT_KEY, {
			date: today,
			count: count + 1,
		});

		const raw = await analyzeImage(
			{ apiKey: config.apiKey, model: config.model },
			imageBase64,
		);
		return { status: "ok", raw };
	}
}

/** 미국 jurisdiction 안의 고정 객체 하나를 쓴다. 이름을 바꾸면 새 객체가 만들어진다(하루 횟수도 새로 센다). */
export const PROXY_NAME = "gemini-us-1";
