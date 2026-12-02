/** 같은 쓱싹이 캐릭터의 상황별 투명 배경 포즈. */
export const MASCOT_SOURCES = {
	sweep: require("../../assets/ssukssak-v2-sweep.png"),
	cheer: require("../../assets/ssukssak-v2-cheer.png"),
	wave: require("../../assets/ssukssak-v2-wave.png"),
	thumbs: require("../../assets/ssukssak-v2-thumbs.png"),
	box: require("../../assets/ssukssak-v2-box.png"),
	star: require("../../assets/ssukssak-v2-star.png"),
} as const;

export type MascotPose = keyof typeof MASCOT_SOURCES;
