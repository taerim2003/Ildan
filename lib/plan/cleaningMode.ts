import type {
	CleaningMode,
	CleaningStartOptions,
} from "../../types/cleaningMode";

export const CLEANING_MODE_OPTIONS = {
	light: {
		cleaningMode: "light",
		title: "부담없이 짧게",
		maxSteps: 3,
	},
	thorough: {
		cleaningMode: "thorough",
		title: "꼼꼼하게 차근차근",
		maxSteps: 7,
	},
} as const;

export const CLEANING_MODE_COPY = {
	title: "오늘은 얼마나 정리해볼까요?",
} as const;

export function isCleaningMode(value: string): value is CleaningMode {
	return value === "light" || value === "thorough";
}

export function getCleaningStartOptions(
	mode: CleaningMode,
): CleaningStartOptions {
	const { cleaningMode, maxSteps } = CLEANING_MODE_OPTIONS[mode];
	return { cleaningMode, maxSteps };
}
