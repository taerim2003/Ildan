// 미국에 고정된 Durable Object에서 VLM을 부른다.
// Gemini API는 일부 지역(예: 홍콩)에서 "User location is not supported"로 막혀 있다.
// Worker는 사용자와 가까운 데이터센터에서 실행되므로, VLM 호출만 미국 안에서 실행되는 이 객체로 보낸다.
// 사진은 저장하지 않는다 (Durable Object 저장소를 쓰지 않는다).

import { DurableObject } from "cloudflare:workers";
import { analyzeImage, type VlmConfig } from "./vlm";

export class GeminiProxy extends DurableObject {
  /** 사진을 분석해 모델이 돌려준 JSON을 그대로 반환한다. 검사는 호출한 쪽에서 한다. */
  async analyze(config: VlmConfig, imageBase64: string): Promise<unknown> {
    return analyzeImage(config, imageBase64);
  }
}

/** 미국 jurisdiction 안의 고정 객체 하나를 쓴다. 이름을 바꾸면 새 객체가 만들어진다. */
export const PROXY_NAME = "gemini-us-1";
