import type { MotivationLevel } from "../db/cleaningMotivation";

type CompletionMessage = string | ((nickname: string) => string);

const COMPLETION_MESSAGES: Record<
	"under80" | "atLeast80",
	Record<MotivationLevel, readonly CompletionMessage[]>
> = {
	atLeast80: {
		low: [
			"여기까지 해낸 것만으로도 정말 대단해요!",
			"이만큼 해낸 나를 마음껏 칭찬해줘도 좋아요",
			"지금까지 해낸 것만으로도 충분히 뿌듯해해도 돼요",
		],
		medium: [
			"오늘 목표의 대부분을 해냈어요, 정말 수고했어요",
			"하나씩 해낸 시간이 모여 여기까지 왔어요, 정말 잘했어요",
			"오늘의 목표에 가까워졌어요, 차근차근 잘하고 있어요",
		],
		high: [
			"꾸준히 쌓아온 노력이 멋진 변화로 이어지고 있어요",
			"오늘의 공간에 큰 변화를 만들었네요, 멋져요!",
			"쓱싹이도 깜짝 놀랐어요! 오늘 정말 많이 해냈네요",
			"와, 이만큼이나 해냈어요! 오늘의 나에게 박수 보내요",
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
	"딱 1분만 해볼까요? 마음이 바뀌면 언제든 멈춰도 괜찮아요.",
	"부담이 느껴지면 잠깐 쉬어도 괜찮아요.",
	"작은 시작도 충분히 의미 있어요.",
	"다시 시작할 때 쓱싹이가 함께할게요",
] as const;

function stableIndex(value: string, length: number): number {
	let hash = 0;
	for (let index = 0; index < value.length; index += 1) {
		hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
	}
	return hash % length;
}

export function getCompletionMessage(
	nickname: string,
	motivationLevel: MotivationLevel,
	completionRate: number | null,
	sessionId: string,
	screen: "compare" | "result",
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

	let first = 0;
	let second = messages.length > 1 ? 1 : 0;
	let bestOverlap = Number.POSITIVE_INFINITY;
	const tieStart = stableIndex(`${sessionId}:pair`, messages.length * messages.length);
	let bestTieRank = Number.POSITIVE_INFINITY;
	for (let left = 0; left < messages.length; left += 1) {
		for (let right = left + 1; right < messages.length; right += 1) {
			const leftWords = words(messages[left]);
			const overlap = [...words(messages[right])].filter((word) =>
				leftWords.has(word),
			).length;
			const pairIndex = left * messages.length + right;
			const pairTieRank =
				(pairIndex - tieStart + messages.length ** 2) % messages.length ** 2;
			if (
				overlap < bestOverlap ||
				(overlap === bestOverlap && pairTieRank < bestTieRank)
			) {
				first = left;
				second = right;
				bestOverlap = overlap;
				bestTieRank = pairTieRank;
			}
		}
	}

	const message = messages[screen === "compare" ? first : second];
	return message.replace(/([,.])\s+(?=\S)/g, "$1\n");
}
