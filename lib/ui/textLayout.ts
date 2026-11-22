import type { TextStyle } from "react-native";

const WORD_JOINER = "\u2060";
const segmenter =
	typeof Intl.Segmenter === "function"
		? new Intl.Segmenter("ko", { granularity: "grapheme" })
		: null;

/** 문자열·숫자 조합만 평문으로 묶고, 중첩된 컴포넌트는 그대로 둔다. */
export function plainTextFromChildren(children: unknown): string | null {
	if (children == null || typeof children === "boolean") return "";
	if (["string", "number", "bigint"].includes(typeof children)) {
		return String(children);
	}
	if (!Array.isArray(children)) return null;
	const parts = children.map(plainTextFromChildren);
	return parts.every((part) => part !== null) ? parts.join("") : null;
}

/** 표시할 때만 수동 개행을 공백으로 바꾼다. 저장값은 고치지 않는다. */
export function normalizeDisplayText(text: string): string {
	return text.replace(/\r\n?/g, "\n").replace(/[\t ]*\n+[\t ]*/g, " ");
}

function graphemes(word: string): string[] {
	if (segmenter)
		return [...segmenter.segment(word)].map((part) => part.segment);
	const result: string[] = [];
	let regionalCount = 0;
	for (const point of word.normalize("NFC")) {
		const code = point.codePointAt(0) ?? 0;
		const regional = code >= 0x1f1e6 && code <= 0x1f1ff;
		const last = result.length - 1;
		const extendsPrevious =
			/\p{Mark}/u.test(point) ||
			(code >= 0x1f3fb && code <= 0x1f3ff) ||
			(code >= 0xe0020 && code <= 0xe007f) ||
			point === "\u200d" ||
			result[last]?.endsWith("\u200d") ||
			(regional && regionalCount % 2 === 1);
		if (last >= 0 && extendsPrevious) result[last] += point;
		else result.push(point);
		regionalCount = regional ? regionalCount + 1 : 0;
	}
	return result;
}

/** Unicode LB11: 공백 사이의 단어를 보호한다. https://www.unicode.org/reports/tr14/#LB11 */
export function protectNativeWords(text: string): string {
	return text
		.replaceAll(WORD_JOINER, "")
		.replace(/\S+/gu, (word) => graphemes(word).join(WORD_JOINER));
}

/** 한 문장 전체가 아니라, 공백 없는 가장 긴 단어가 넘칠 때만 축소한다. */
export function wordFitScale(
	width: number,
	wordWidth: number,
	insets: number,
): number {
	const available = width - insets;
	if (available <= 0 || wordWidth <= 0 || wordWidth <= available) return 1;
	return Math.max(0.01, (available - 1) / wordWidth);
}

export function horizontalTextInsets(style: TextStyle): number {
	const size = (value: unknown) => (typeof value === "number" ? value : 0);
	return (
		size(
			style.paddingStart ??
				style.paddingLeft ??
				style.paddingHorizontal ??
				style.padding,
		) +
		size(
			style.paddingEnd ??
				style.paddingRight ??
				style.paddingHorizontal ??
				style.padding,
		) +
		size(style.borderLeftWidth ?? style.borderWidth) +
		size(style.borderRightWidth ?? style.borderWidth)
	);
}
