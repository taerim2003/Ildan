import type { MotivationLevel } from "../db/cleaningMotivation";

type CompletionMessage = string | ((nickname: string) => string);

const COMPLETION_MESSAGES: Record<
	"under80" | "atLeast80",
	Record<MotivationLevel, readonly CompletionMessage[]>
> = {
	atLeast80: {
		low: [
			"오늘의 나를 마음껏 칭찬해요!",
			"지금까지 해낸 나 참 멋져요!",
			"여기까지 해낸 나 참 대단해요!",
			"천천히 해낸 나도 참 소중해요!",
			"작은 시작을 한 나도 대단해요!",
			"오늘의 한 걸음도 참 소중해요!",
		],
		medium: [
			"오늘 목표 대부분을 해냈어요!",
			"하나씩 해낸 나 정말 잘했어요!",
			"오늘 목표에 가까워지고 있어요!",
			"차근차근 오늘 할 일을 해냈어요!",
			"오늘 할 일을 차근차근 해냈어요!",
			"오늘도 목표에 한 발 다가갔어요!",
		],
		high: [
			"꾸준한 노력이 변화를 만들어요!",
			"쓱싹이도 깜짝 놀랐어요 멋져요!",
			"와 오늘 정말 많이 해냈어요!",
			"공간에 큰 변화를 만들었어요!",
			"오늘도 멋진 변화를 만들었어요!",
			"오늘의 공간이 정말 멋져졌어요!",
		],
	},
	under80: {
		low: [
			"오늘도 한 걸음 나아갔어요, 정말 수고했어요",
			(nickname) =>
				nickname
					? `조금씩 달라지는 공간처럼, ${nickname}님도 차근차근 해내고 있어요`
					: "조금씩 달라지는 공간처럼, 차근차근 해내고 있어요",
			"오늘 해낸 만큼이면 충분해요, 잘했어요!",
			"천천히 해도 괜찮아요, 꾸준히 해보려는 마음이 참 소중해요",
			"어제보다 조금 달라진 오늘, 그걸로 충분히 잘하고 있어요",
			"지금까지 해온 것만으로도 정말 대단해요",
			"한 번에 다 하지 않아도 괜찮아요, 오늘의 한 조각을 해냈네요!",
			"오늘은 여기까지 해도 충분해요, 정말 수고했어요",
			"잠깐 쉬어가도 괜찮아요, 오늘 해낸 걸 기억해요",
			"청소를 멈춰도 괜찮아요, 오늘 시작한 것만으로도 의미 있어요",
			"내일 이어가도 괜찮아요, 쓱싹이는 여기서 기다릴게요",
		],
		medium: [
			"작은 손길이 모여 멋진 변화를 만들고 있어요",
			"쓱싹이는 오늘의 작은 변화도 알아봤어요, 정말 멋져요!",
			"오늘도 함께해줘서 고마워요, 쓱싹이는 뿌듯해요",
			"작은 한 번도 큰 시작이에요, 쓱싹이가 응원해요!",
		],
		high: [
			"오늘도 쓱싹이와 한 걸음, 같이 해냈어요",
			"쓱싹이가 옆에서 응원할게요, 우리 천천히 해봐요!",
			"조금씩 쓱싹쓱싹, 우리만의 속도로 가요",
			"쓱싹이랑 함께하니 공간이 조금 더 가벼워졌어요!",
		],
	},
};

const ZERO_COMPLETION_MESSAGES = [
	"괜찮아요. 준비되면 쓱싹이와 함께해요.",
	"오늘은 시작을 고민한 것만으로도 충분해요.",
	"걱정말아요. 작은 일부터 천천히 해봐요.",
	"준비됐을 때 다시 와줘요. 쓱싹이가 기다릴게요.",
	"언제든 멈춰도 괜찮아요",
	"잠깐 쉬어도 괜찮아요",
	"작은 시작도 충분히 의미 있어요",
	"다시 시작할 때 쓱싹이가 함께할게요",
] as const;

function stableIndex(value: string, length: number): number {
	let hash = 0;
	for (let index = 0; index < value.length; index += 1) {
		hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
	}
	return hash % length;
}

function formatCompletionMessage(message: string): string {
	const segments =
		message.match(/[^,.!?]+[,.!?]?/g)?.map((part) => part.trim()) ?? [message];
	const lines: string[] = [];
	let line = "";
	for (const segment of segments) {
		const candidate = line ? `${line} ${segment}` : segment;
		if (line && Array.from(candidate).length > 18) {
			lines.push(line);
			line = segment;
		} else {
			line = candidate;
		}
	}
	if (line) lines.push(line);
	return lines.join("\n");
}

export function getCompletionMessage(
	nickname: string,
	motivationLevel: MotivationLevel,
	completionRate: number | null,
	sessionId: string,
	screen: "afterPhoto" | "compare" | "result",
): string {
	const bucket = (completionRate ?? 0) >= 80 ? "atLeast80" : "under80";
	const messages =
		completionRate === 0
			? [...ZERO_COMPLETION_MESSAGES]
			: COMPLETION_MESSAGES[bucket][motivationLevel].map((entry) =>
					typeof entry === "function" ? entry(nickname) : entry,
				);
	const words = (message: string) =>
		new Set(
			message
				.toLowerCase()
				.replace(/[^가-힣a-z0-9\s]/g, " ")
				.split(/\s+/)
				.filter(Boolean),
		);

	let selected = [0, 1, 2];
	let bestOverlap = Number.POSITIVE_INFINITY;
	const tripleCount =
		(messages.length * (messages.length - 1) * (messages.length - 2)) / 6;
	const tieStart = stableIndex(`${sessionId}:triple`, tripleCount);
	let bestTieRank = Number.POSITIVE_INFINITY;
	let tripleIndex = 0;
	for (let first = 0; first < messages.length; first += 1) {
		for (let second = first + 1; second < messages.length; second += 1) {
			for (let third = second + 1; third < messages.length; third += 1) {
				const firstWords = words(messages[first]);
				const secondWords = words(messages[second]);
				const thirdWords = words(messages[third]);
				const overlap =
					[...secondWords].filter((word) => firstWords.has(word)).length +
					[...thirdWords].filter((word) => firstWords.has(word)).length +
					[...thirdWords].filter((word) => secondWords.has(word)).length;
				const tieRank = (tripleIndex - tieStart + tripleCount) % tripleCount;
				if (
					overlap < bestOverlap ||
					(overlap === bestOverlap && tieRank < bestTieRank)
				) {
					selected = [first, second, third];
					bestOverlap = overlap;
					bestTieRank = tieRank;
				}
				tripleIndex += 1;
			}
		}
	}

	const selectedIndex =
		screen === "compare"
			? selected[0]
			: screen === "result"
				? selected[1]
				: selected[2];
	return formatCompletionMessage(messages[selectedIndex]);
}
