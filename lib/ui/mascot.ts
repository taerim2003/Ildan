/** 온보딩과 분리한 선명한 쓱싹이 캐릭터의 상황별 투명 배경 포즈. */
export const MASCOT_SOURCES = {
	sweep: require("../../assets/ssukssak-hq-sweep.png"),
	cheer: require("../../assets/ssukssak-hq-cheer.png"),
	wave: require("../../assets/ssukssak-hq-wave.png"),
	thumbs: require("../../assets/ssukssak-hq-thumbs.png"),
	box: require("../../assets/ssukssak-hq-box.png"),
	star: require("../../assets/ssukssak-hq-star.png"),
} as const;

export type MascotPose = keyof typeof MASCOT_SOURCES;
