import AsyncStorage from "@react-native-async-storage/async-storage";

export const MOTIVATION_LEVELS = ["low", "medium", "high"] as const;
export type MotivationLevel = (typeof MOTIVATION_LEVELS)[number];
export type MotivationAnswers = [number, number, number];

export type CleaningMotivation = {
	answers: MotivationAnswers;
	level: MotivationLevel;
};

const CLEANING_MOTIVATION_STORAGE_KEY = "ildan.cleaningMotivation";

export function getMotivationLevel(answers: MotivationAnswers): MotivationLevel {
	const sorted = [...answers].sort((a, b) => a - b);
	const majorityAnswer = sorted[1];
	if (majorityAnswer === 1) return "low";
	if (majorityAnswer === 3) return "high";
	return "medium";
}

export async function getCleaningMotivation(): Promise<CleaningMotivation | null> {
	const raw = await AsyncStorage.getItem(CLEANING_MOTIVATION_STORAGE_KEY);
	if (!raw) return null;
	try {
		const value = JSON.parse(raw) as Partial<CleaningMotivation>;
		if (
			Array.isArray(value.answers) &&
			value.answers.length === 3 &&
			value.answers.every(
				(answer) => Number.isInteger(answer) && answer >= 1 && answer <= 3,
			) &&
			MOTIVATION_LEVELS.includes(value.level as MotivationLevel)
		) {
			return {
				answers: value.answers as MotivationAnswers,
				level: value.level as MotivationLevel,
			};
		}
	} catch (error) {
		console.error(error);
	}
	return null;
}

export async function saveCleaningMotivation(answers: MotivationAnswers): Promise<void> {
	const value: CleaningMotivation = {
		answers,
		level: getMotivationLevel(answers),
	};
	await AsyncStorage.setItem(CLEANING_MOTIVATION_STORAGE_KEY, JSON.stringify(value));
}
