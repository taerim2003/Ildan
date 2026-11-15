// 서버 없이 화면 작업을 할 때 쓰는 가짜 분석 결과. EXPO_PUBLIC_USE_MOCK_AI=1이면 analyzePhoto가 이걸 쓴다.

import type { AnalysisResult } from "../../types/analysis";

const MOCK_DELAY_MS = 800;

export async function analyzePhotoMock(_uri: string): Promise<AnalysisResult> {
	await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
	return {
		area: "desk",
		objects: [
			{
				name: "plastic water bottle",
				nameKo: "플라스틱 물병",
				category: "recycling",
			},
			{ name: "hoodie", nameKo: "후드티", category: "laundry" },
			{
				name: "instant noodle cup",
				nameKo: "컵라면 용기",
				category: "trash",
			},
		],
		amount: "medium",
	};
}
