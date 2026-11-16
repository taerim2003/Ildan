import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import { Directory, File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Platform } from "react-native";
import { AREAS, type Area } from "../../types/analysis";
import type { CleanSession } from "../../types/cleanSession";

const STORAGE_KEY = "ildan.clean-sessions";
const MAX_SAVED_SESSIONS = Platform.OS === "web" ? 8 : 30;

function isCleanSession(value: unknown): value is CleanSession {
	if (typeof value !== "object" || value === null) return false;
	const session = value as Partial<CleanSession>;
	return (
		typeof session.id === "string" &&
		typeof session.createdAt === "string" &&
		typeof session.area === "string" &&
		AREAS.includes(session.area as Area) &&
		typeof session.beforePhotoUri === "string" &&
		typeof session.afterPhotoUri === "string" &&
		Array.isArray(session.completedStepTitles) &&
		session.completedStepTitles.every((title) => typeof title === "string") &&
		typeof session.totalSteps === "number" &&
		typeof session.elapsedSeconds === "number"
	);
}

export async function getCleanSessions(): Promise<CleanSession[]> {
	const stored = await AsyncStorage.getItem(STORAGE_KEY);
	if (!stored) return [];

	try {
		const parsed: unknown = JSON.parse(stored);
		if (!Array.isArray(parsed)) return [];
		return parsed
			.filter(isCleanSession)
			.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
	} catch (error) {
		console.error(error);
		return [];
	}
}

export async function getCleanSession(
	id: string,
): Promise<CleanSession | null> {
	const sessions = await getCleanSessions();
	return sessions.find((session) => session.id === id) ?? null;
}

async function savePhoto(uri: string, id: string, side: "before" | "after") {
	const image = await ImageManipulator.manipulate(uri, {
		maxWidth: 720,
		maxHeight: 720,
	}).renderAsync();
	const compactPhoto = await image.saveAsync({
		format: SaveFormat.JPEG,
		compress: 0.55,
	});

	if (Platform.OS === "web") {
		const response = await fetch(compactPhoto.uri);
		const blob = await response.blob();
		return new Promise<string>((resolve, reject) => {
			const reader = new FileReader();
			reader.onload = () =>
				typeof reader.result === "string"
					? resolve(reader.result)
					: reject(new Error("기록 사진을 저장할 수 없어요."));
			reader.onerror = () => reject(reader.error);
			reader.readAsDataURL(blob);
		});
	}

	const directory = new Directory(Paths.document, "clean-sessions");
	directory.create({ idempotent: true, intermediates: true });
	const savedFile = new File(directory, `${id}-${side}.jpg`);
	await new File(compactPhoto.uri).copy(savedFile);
	return savedFile.uri;
}

export async function saveCleanSession(input: {
	area: Area;
	beforePhotoUri: string;
	afterPhotoUri: string;
	completedStepTitles: string[];
	totalSteps: number;
	elapsedSeconds: number;
}): Promise<CleanSession> {
	const id = Crypto.randomUUID();
	const [beforePhotoUri, afterPhotoUri] = await Promise.all([
		savePhoto(input.beforePhotoUri, id, "before"),
		savePhoto(input.afterPhotoUri, id, "after"),
	]);
	const session: CleanSession = {
		...input,
		id,
		createdAt: new Date().toISOString(),
		beforePhotoUri,
		afterPhotoUri,
	};
	const previous = await getCleanSessions();
	const next = [session, ...previous].slice(0, MAX_SAVED_SESSIONS);
	await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));

	if (Platform.OS !== "web") {
		const removed = previous.slice(MAX_SAVED_SESSIONS - 1);
		for (const oldSession of removed) {
			for (const uri of [oldSession.beforePhotoUri, oldSession.afterPhotoUri]) {
				try {
					await new File(uri).delete();
				} catch (error) {
					console.error(error);
				}
			}
		}
	}

	return session;
}
