import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

type Props = {
	/** 0~100. null이면 빈 원 */
	percent: number | null;
	size: number;
	strokeWidth: number;
	/** 채운 부분 색. 기본은 앱의 진한 초록 */
	color?: string;
	/** 비어 있는 부분 색 */
	trackColor?: string;
	children?: ReactNode;
};

/**
 * 달성률만큼 채워지는 원형 막대. 네이티브 모듈 없이 반원 두 개를 돌려서 그린다.
 * 위·왼쪽 테두리만 칠한 원은 반원이 되고, 오른쪽·왼쪽 절반을 잘라 보이는 범위를 정한다.
 */
export function ProgressRing({
	percent,
	size,
	strokeWidth,
	color = "#117354",
	trackColor = "#E3EDE0",
	children,
}: Props) {
	const ratio = Math.min(Math.max((percent ?? 0) / 100, 0), 1);
	const half = size / 2;
	const ring = {
		width: size,
		height: size,
		borderRadius: half,
		borderWidth: strokeWidth,
	};
	const arc = {
		...ring,
		borderTopColor: color,
		borderLeftColor: color,
		borderRightColor: "transparent",
		borderBottomColor: "transparent",
	};
	// 오른쪽 절반(0~50%): 처음엔 왼쪽에 숨어 있던 반원을 돌려서 드러낸다
	const rightDegrees = -45 + Math.min(ratio, 0.5) * 360;
	// 왼쪽 절반(50~100%)
	const leftDegrees = 135 + Math.max(ratio - 0.5, 0) * 360;

	return (
		<View style={{ width: size, height: size }}>
			<View style={[styles.layer, ring, { borderColor: trackColor }]} />
			<View style={[styles.clip, { left: half, width: half, height: size }]}>
				<View
					style={[
						styles.layer,
						arc,
						{ left: -half, transform: [{ rotate: `${rightDegrees}deg` }] },
					]}
				/>
			</View>
			<View style={[styles.clip, { left: 0, width: half, height: size }]}>
				<View
					style={[
						styles.layer,
						arc,
						{ left: 0, transform: [{ rotate: `${leftDegrees}deg` }] },
					]}
				/>
			</View>
			<View style={[StyleSheet.absoluteFill, styles.content]}>{children}</View>
		</View>
	);
}

const styles = StyleSheet.create({
	layer: { position: "absolute", top: 0, left: 0 },
	clip: { position: "absolute", top: 0, overflow: "hidden" },
	content: { alignItems: "center", justifyContent: "center", padding: 6 },
});
