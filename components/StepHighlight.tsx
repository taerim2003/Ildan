import { useState } from "react";
import { type LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import type { Bbox } from "../types/analysis";

export type HighlightBox = { key: string; bbox: Bbox; label: string };

type Rect = { left: number; top: number; right: number; bottom: number };

const PADDING = 6;
const LABEL_HEIGHT = 26;

/**
 * 사진(resizeMode="cover") 위에 지금 미션의 물체들을 스포트라이트로 보여준다.
 * 박스 밖은 어둡게, 박스는 흰 테두리와 이름표로 표시한다. 부모를 꽉 채운다.
 */
export function StepHighlight({
	boxes,
	photoWidth,
	photoHeight,
}: {
	boxes: HighlightBox[];
	photoWidth: number;
	photoHeight: number;
}) {
	const [size, setSize] = useState({ width: 0, height: 0 });
	const onLayout = (event: LayoutChangeEvent) => {
		const { width, height } = event.nativeEvent.layout;
		setSize({ width, height });
	};

	const { width, height } = size;
	const ready =
		boxes.length > 0 && width > 0 && height > 0 && photoWidth > 0 && photoHeight > 0;
	const rects = ready
		? boxes.map((box) => toScreenRect(box.bbox, photoWidth, photoHeight, width, height))
		: [];

	return (
		<View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={onLayout}>
			{ready &&
				darkAreas(rects, width, height).map((area) => (
					<View
						key={`${area.left}-${area.top}`}
						style={[
							styles.dark,
							{
								left: area.left,
								top: area.top,
								width: area.right - area.left,
								height: area.bottom - area.top,
							},
						]}
					/>
				))}
			{rects.map((rect, index) => {
				const box = boxes[index];
				const labelBelow = rect.bottom + LABEL_HEIGHT + 4 <= height;
				return (
					<View key={box.key}>
						<View
							style={[
								styles.frame,
								{
									left: rect.left,
									top: rect.top,
									width: rect.right - rect.left,
									height: rect.bottom - rect.top,
								},
							]}
						/>
						<View
							style={[
								styles.label,
								{
									left: Math.min(rect.left, Math.max(0, width - 140)),
									top: labelBelow
										? rect.bottom + 4
										: Math.max(0, rect.top - LABEL_HEIGHT - 4),
								},
							]}
						>
							<Text style={styles.labelText} numberOfLines={1}>
								{box.label}
							</Text>
						</View>
					</View>
				);
			})}
		</View>
	);
}

/** 0~1 bbox → cover로 깔린 사진 위의 화면 좌표 (여백을 더하고 영역 안으로 자른다) */
function toScreenRect(
	[x1, y1, x2, y2]: Bbox,
	photoWidth: number,
	photoHeight: number,
	width: number,
	height: number,
): Rect {
	const scale = Math.max(width / photoWidth, height / photoHeight);
	const offsetX = (width - photoWidth * scale) / 2;
	const offsetY = (height - photoHeight * scale) / 2;
	const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value));
	return {
		left: clamp(offsetX + x1 * photoWidth * scale - PADDING, width),
		top: clamp(offsetY + y1 * photoHeight * scale - PADDING, height),
		right: clamp(offsetX + x2 * photoWidth * scale + PADDING, width),
		bottom: clamp(offsetY + y2 * photoHeight * scale + PADDING, height),
	};
}

/**
 * 박스 여러 개를 뺀 나머지 영역을 직사각형들로 나눈다.
 * 박스 모서리 좌표로 격자를 만들고, 어떤 박스에도 안 들어가는 칸을 줄마다 가로로 이어 붙인다.
 */
function darkAreas(rects: Rect[], width: number, height: number): Rect[] {
	const xs = uniqueSorted([0, width, ...rects.flatMap((r) => [r.left, r.right])]);
	const ys = uniqueSorted([0, height, ...rects.flatMap((r) => [r.top, r.bottom])]);
	const areas: Rect[] = [];
	for (let row = 0; row < ys.length - 1; row++) {
		const top = ys[row];
		const bottom = ys[row + 1];
		let start: number | null = null;
		for (let col = 0; col < xs.length - 1; col++) {
			const cx = (xs[col] + xs[col + 1]) / 2;
			const cy = (top + bottom) / 2;
			const inside = rects.some(
				(r) => cx > r.left && cx < r.right && cy > r.top && cy < r.bottom,
			);
			if (!inside && start === null) start = xs[col];
			if (inside && start !== null) {
				areas.push({ left: start, top, right: xs[col], bottom });
				start = null;
			}
		}
		if (start !== null) areas.push({ left: start, top, right: width, bottom });
	}
	return areas;
}

function uniqueSorted(values: number[]): number[] {
	return [...new Set(values)].sort((a, b) => a - b);
}

const styles = StyleSheet.create({
	dark: { position: "absolute", backgroundColor: "rgba(0, 0, 0, 0.55)" },
	frame: {
		position: "absolute",
		borderWidth: 3,
		borderColor: "#FFFFFF",
		borderRadius: 8,
	},
	label: {
		position: "absolute",
		height: LABEL_HEIGHT,
		maxWidth: 140,
		justifyContent: "center",
		paddingHorizontal: 10,
		borderRadius: 13,
		backgroundColor: "#FFFFFF",
	},
	labelText: { color: "#1F1F1F", fontSize: 13, fontWeight: "700" },
});
