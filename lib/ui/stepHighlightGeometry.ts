import type { Bbox } from "../../types/analysis";

export type HighlightRect = {
	left: number;
	top: number;
	right: number;
	bottom: number;
};

export type HighlightResizeMode = "cover" | "contain";

const BOX_PADDING = 6;
const CHEER_GAP = 8;
// 응원 애니메이션의 확대·상하 이동에도 사진 가장자리에서 잘리지 않게 둔다.
const CHEER_INSET = 14;
const CHEER_MIN_WIDTH = 72;
const CHEER_MAX_WIDTH = 144;
const MASCOT_MAX_SIZE = 104;

const clamp = (value: number, min: number, max: number) =>
	Math.max(min, Math.min(Math.max(min, max), value));

/** 사진과 같은 배율·중앙 크롭(cover) 또는 여백(contain)을 적용한다. */
export function projectHighlightRect(
	[x1, y1, x2, y2]: Bbox,
	photoWidth: number,
	photoHeight: number,
	width: number,
	height: number,
	resizeMode: HighlightResizeMode = "cover",
): HighlightRect {
	const scale =
		resizeMode === "contain"
			? Math.min(width / photoWidth, height / photoHeight)
			: Math.max(width / photoWidth, height / photoHeight);
	const offsetX = (width - photoWidth * scale) / 2;
	const offsetY = (height - photoHeight * scale) / 2;
	return {
		left: clamp(offsetX + x1 * photoWidth * scale - BOX_PADDING, 0, width),
		top: clamp(offsetY + y1 * photoHeight * scale - BOX_PADDING, 0, height),
		right: clamp(offsetX + x2 * photoWidth * scale + BOX_PADDING, 0, width),
		bottom: clamp(offsetY + y2 * photoHeight * scale + BOX_PADDING, 0, height),
	};
}

/** 여러 대상 중 사진에 가장 크게 보이는 박스 옆에 응원 묶음을 놓는다. */
export function getStepCheerLayout(
	rects: HighlightRect[],
	width: number,
	height: number,
	cheerHeight: number,
) {
	const inset = Math.min(CHEER_INSET, width / 4, height / 4);
	const maxWidth = Math.min(CHEER_MAX_WIDTH, width - inset * 2);
	const minWidth = Math.min(CHEER_MIN_WIDTH, maxWidth);
	const area = (rect: HighlightRect) =>
		(rect.right - rect.left) * (rect.bottom - rect.top);
	const anchor = rects
		.filter((rect) => rect.right > rect.left && rect.bottom > rect.top)
		.reduce<HighlightRect | null>(
			(largest, rect) =>
				!largest || area(rect) > area(largest) ? rect : largest,
			null,
		);
	let cheerWidth = maxWidth;
	let left = width - cheerWidth - inset;
	let top = height - cheerHeight - inset;
	let mascotAlign: "flex-start" | "flex-end" | "center" = "center";

	if (anchor) {
		const rightSpace = width - inset - anchor.right - CHEER_GAP;
		const leftSpace = anchor.left - inset - CHEER_GAP;
		if (Math.max(rightSpace, leftSpace) >= minWidth) {
			const onRight = rightSpace >= leftSpace;
			cheerWidth = Math.min(maxWidth, onRight ? rightSpace : leftSpace);
			left = onRight
				? anchor.right + CHEER_GAP
				: anchor.left - CHEER_GAP - cheerWidth;
			top = (anchor.top + anchor.bottom - cheerHeight) / 2;
			mascotAlign = onRight ? "flex-start" : "flex-end";
		} else {
			left = (anchor.left + anchor.right - cheerWidth) / 2;
			const below = height - inset - anchor.bottom;
			const above = anchor.top - inset;
			top =
				below >= above
					? anchor.bottom + CHEER_GAP
					: anchor.top - CHEER_GAP - cheerHeight;
		}
	}

	return {
		left: clamp(left, inset, width - cheerWidth - inset),
		top: clamp(top, inset, height - cheerHeight - inset),
		width: cheerWidth,
		mascotSize: Math.min(MASCOT_MAX_SIZE, cheerWidth),
		mascotAlign,
	};
}
