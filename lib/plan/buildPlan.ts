import {
	type AnalysisResult,
	type CleaningPlan,
	type CleaningStep,
	type DetectedObject,
	MAX_CLEANING_STEPS,
} from "../../types/analysis";

function objectNames(objects: DetectedObject[]): string {
	return [...new Set(objects.map((object) => object.nameKo))].join("·");
}

function buildWasteStep(
	objects: DetectedObject[],
	amount: AnalysisResult["amount"],
): CleaningStep {
	const names = objectNames(objects);
	return {
		title: "쓰레기와 재활용품 나누기",
		instruction:
			amount === "high"
				? `한 번에 다 하지 않아도 괜찮아요. ${names}를 한 종류씩 모아 내용물과 재질 표시를 확인해요.`
				: `${names}를 모아 내용물을 비우고 재질 표시를 확인해 종류별로 나눠요.`,
		rule: "개인정보가 있는 종이나 종류가 헷갈리는 물건은 버리지 말고 따로 둬요.",
		objects: [...new Set(objects.map((object) => object.nameKo))],
	};
}

function buildDishwareStep(objects: DetectedObject[]): CleaningStep {
	const names = objectNames(objects);
	return {
		title: "컵과 식기를 싱크대로 옮기기",
		instruction: `${names}를 하나씩 모아 싱크대로 옮기고, 남은 음식물은 버릴 수 있는 것만 비워요.`,
		rule: "깨지기 쉬운 식기는 양손으로 옮기고, 무거우면 한 번에 하나씩 들어요.",
		objects: [...new Set(objects.map((object) => object.nameKo))],
	};
}

function buildLaundryStep(objects: DetectedObject[]): CleaningStep {
	const names = objectNames(objects);
	return {
		title: "옷과 천을 세탁 바구니에 담기",
		instruction: `사진에 보이는 ${names} 중 빨래할 것만 한 장씩 바구니에 담아요.`,
		rule: "깨끗한 옷처럼 보이는 것은 빨래와 섞지 말고 따로 둬요.",
		objects: [...new Set(objects.map((object) => object.nameKo))],
	};
}

function buildSafeItemsStep(
	belongings: DetectedObject[],
	hazards: DetectedObject[],
): CleaningStep {
	const names = objectNames(belongings);
	const hazardNames = objectNames(hazards);
	const hasHazards = hazards.length > 0;
	return {
		title: hasHazards ? "물건을 안전하게 확인하기" : "물건을 제자리로 옮기기",
		instruction: hasHazards
			? names
				? `위험해 보이는 ${hazardNames}는 만지지 말고, ${names}는 원래 둘 곳으로 옮겨요.`
				: `사진 속 ${hazardNames}는 만지지 말고 주변을 비워요. 혼자 치우지 말고 도움을 요청해요.`
			: `사진 속 ${names}를 원래 둘 곳으로 옮겨요. 자리가 떠오르지 않으면 한곳에 모아둬요.`,
		rule: hasHazards
			? "날카롭거나 뜨겁거나 새거나 곰팡이가 보이는 물건은 혼자 치우지 않아요."
			: "중요하거나 용도를 모르는 물건은 버리지 말고 확인해요.",
		objects: [
			...new Set([...belongings, ...hazards].map((object) => object.nameKo)),
		],
	};
}

function buildEmptySceneStep(): CleaningStep {
	return {
		title: "사진 속 한 가지부터 정리하기",
		instruction: "눈에 띄는 작은 물건 하나를 골라 원래 둘 곳에 옮겨요.",
		rule: "무엇인지 모르거나 위험해 보이는 물건은 만지거나 버리지 않아요.",
		objects: [],
	};
}

/** 사진 분석 결과를 종류별로 묶어 안전하고 작은 청소 행동으로 만든다. */
export function buildPlan(analysis: AnalysisResult): CleaningPlan {
	const byCategory = (category: DetectedObject["category"]) =>
		analysis.objects.filter((object) => object.category === category);

	const waste = [...byCategory("trash"), ...byCategory("recycling")];
	const belongings = byCategory("belongings");
	const hazards = byCategory("hazard");
	const steps = [
		...(waste.length ? [buildWasteStep(waste, analysis.amount)] : []),
		...(byCategory("dishware").length
			? [buildDishwareStep(byCategory("dishware"))]
			: []),
		...(byCategory("laundry").length
			? [buildLaundryStep(byCategory("laundry"))]
			: []),
		...(belongings.length || hazards.length
			? [buildSafeItemsStep(belongings, hazards)]
			: []),
	].slice(0, MAX_CLEANING_STEPS);

	return {
		area: analysis.area,
		detectedObjects: analysis.objects,
		steps: steps.length > 0 ? steps : [buildEmptySceneStep()],
	};
}
