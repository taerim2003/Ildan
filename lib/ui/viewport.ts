// Expo Go에서 만든 휴대폰 화면을 모든 플랫폼의 공통 좌표로 쓴다.
export const APP_VIEWPORT = { width: 390, height: 844 } as const;

export const VIEWPORT_COLORS = {
	background: "#E6EFD9",
	screen: "#FFF9F0",
} as const;

export function fitAppViewport(width: number, height: number) {
	const scale = Math.max(
		0,
		Math.min(width / APP_VIEWPORT.width, height / APP_VIEWPORT.height, 1),
	);
	return {
		scale,
		width: APP_VIEWPORT.width * scale,
		height: APP_VIEWPORT.height * scale,
	};
}
