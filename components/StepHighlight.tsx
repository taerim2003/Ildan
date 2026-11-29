import { useState } from "react";
import { type LayoutChangeEvent, StyleSheet, View } from "react-native";
import type { HighlightBox } from "../lib/ui/sessionHighlights";
import {
	type HighlightRect,
	type HighlightResizeMode,
	projectHighlightRect,
} from "../lib/ui/stepHighlightGeometry";
import { AppText as Text } from "./Typography";

const LABEL_HEIGHT = 26;

/**
 * 사진 위에 미션의 물체를 표시한다. 부모를 꽉 채우고 사진의 resizeMode를 따른다.
 * 안내는 스포트라이트·이름표, 비교는 사진 밝기를 유지하는 테두리만 사용한다.
 */
export function StepHighlight({
	boxes,
	photoWidth,
	photoHeight,
	resizeMode = "cover",
	variant = "spotlight",
	areaWidth,
	areaHeight,
}: {
	boxes: HighlightBox[];
	photoWidth: number;
	photoHeight: number;
	resizeMode?: HighlightResizeMode;
	variant?: "spotlight" | "outline";
	/**
	 * 부모가 이미 아는 표시 영역 크기. 넘기면 첫 onLayout을 기다리지 않고 바로 그린다.
	 * (안내 화면 첫 미션에서 측정이 늦어 완료를 누른 뒤에야 박스가 보이던 문제)
	 */
	areaWidth?: number;
	areaHeight?: number;
}) {
	const [measured, setSize] = useState({ width: 0, height: 0 });
	const size =
		areaWidth && areaHeight
			? { width: areaWidth, height: areaHeight }
			: measured;
	const [labelSizes, setLabelSizes] = useState<
		Record<string, { width: number; height: number }>
	>({});
	const onLayout = (event: LayoutChangeEvent) => {
		const { width, height } = event.nativeEvent.layout;
		setSize({ width, height });
	};

	const { width, height } = size;
	const ready =
		boxes.length > 0 &&
		width > 0 &&
		height > 0 &&
		photoWidth > 0 &&
		photoHeight > 0;
	const rects = ready
		? boxes.map((box) =>
				projectHighlightRect(
					box.bbox,
					photoWidth,
					photoHeight,
					width,
					height,
					resizeMode,
				),
			)
		: [];

	return (
		<View
			pointerEvents="none"
			style={StyleSheet.absoluteFill}
			onLayout={onLayout}
		>
			{ready &&
				variant === "spotlight" &&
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
				if (rect.right <= rect.left || rect.bottom <= rect.top) return null;
				const box = boxes[index];
				const labelSize = labelSizes[box.key];
				const labelHeight = labelSize?.height ?? LABEL_HEIGHT;
				const labelBelow = rect.bottom + labelHeight + 4 <= height;
				return (
					<View key={box.key}>
						<View
							style={[
								styles.frame,
								variant === "outline" && styles.outlineFrame,
								{
									left: rect.left,
									top: rect.top,
									width: rect.right - rect.left,
									height: rect.bottom - rect.top,
								},
							]}
						/>
						{variant === "spotlight" ? (
							<View
								style={[
									styles.labelAnchor,
									{
										top: labelBelow
											? rect.bottom + 4
											: Math.max(0, rect.top - labelHeight - 4),
									},
								]}
							>
								<View
									onLayout={({ nativeEvent: { layout } }) => {
										setLabelSizes((previous) =>
											previous[box.key]?.width === layout.width &&
											previous[box.key]?.height === layout.height
												? previous
												: {
														...previous,
														[box.key]: {
															width: layout.width,
															height: layout.height,
														},
													},
										);
									}}
									style={[
										styles.label,
										{
											maxWidth: Math.max(0, width - 12),
											marginLeft: labelSize
												? Math.min(
														rect.left,
														Math.max(0, width - labelSize.width),
													)
												: 0,
										},
									]}
								>
									<Text style={styles.labelText}>{box.label}</Text>
								</View>
							</View>
						) : null}
					</View>
				);
			})}
		</View>
	);
}

/**
 * 박스 여러 개를 뺀 나머지 영역을 직사각형들로 나눈다.
 * 박스 모서리 좌표로 격자를 만들고, 어떤 박스에도 안 들어가는 칸을 줄마다 가로로 이어 붙인다.
 */
function darkAreas(
	rects: HighlightRect[],
	width: number,
	height: number,
): HighlightRect[] {
	const xs = uniqueSorted([
		0,
		width,
		...rects.flatMap((r) => [r.left, r.right]),
	]);
	const ys = uniqueSorted([
		0,
		height,
		...rects.flatMap((r) => [r.top, r.bottom]),
	]);
	const areas: HighlightRect[] = [];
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
	labelAnchor: { position: "absolute", left: 0, right: 0 },
	label: {
		alignSelf: "flex-start",
		minHeight: LABEL_HEIGHT,
		justifyContent: "center",
		paddingHorizontal: 10,
		paddingVertical: 4,
		borderRadius: 13,
		backgroundColor: "#FFFFFF",
	},
	outlineFrame: { borderWidth: 2, borderColor: "#55A96D" },
	labelText: {
		color: "#1F1F1F",
		fontSize: 13,
		lineHeight: 18,
		fontWeight: "700",
	},
});
