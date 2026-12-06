import { Image, Platform } from "react-native";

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

const mascotPreloads = new Map<MascotPose, Promise<void>>();

/** 선로딩은 최적화이며 실제 노출 여부는 각 Image의 로드 이벤트로 결정한다. */
export async function preloadMascots(
	poses: readonly MascotPose[] = Object.keys(MASCOT_SOURCES) as MascotPose[],
): Promise<void> {
	await Promise.all(
		poses.map((pose) => {
			const cached = mascotPreloads.get(pose);
			if (cached) return cached;
			const pending = Promise.resolve()
				.then(async () => {
					const source =
						Platform.OS === "web"
							? MASCOT_SOURCES[pose]
							: Image.resolveAssetSource(MASCOT_SOURCES[pose]);
					const uri = typeof source === "string" ? source : source?.uri;
					if (!uri || !(await Image.prefetch(uri))) {
						throw new Error(`Mascot image prefetch failed: ${pose}`);
					}
				})
				.catch((error: unknown) => {
					mascotPreloads.delete(pose);
					console.error(error);
				});
			mascotPreloads.set(pose, pending);
			return pending;
		}),
	);
}
