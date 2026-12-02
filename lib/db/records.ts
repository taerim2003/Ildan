// 청소 기록 로컬 저장 (MVP A-04~A-06, B, C-09). 화면은 이 파일의 함수로만 저장한다.
// 기록은 AsyncStorage에 기록 하나당 JSON 하나로, 사진은 앱 문서 폴더에 보관한다.
// 웹에는 문서 폴더가 없어서 사진을 줄인 data URL로 기록에 함께 저장한다 (브라우저 저장소 용량 때문).

import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import { Directory, File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Platform } from "react-native";
import type { CleanRecord, CleanSession } from "../../types/session";

const RECORD_KEY_PREFIX = "ildan.record.";
const RECORD_TITLE_KEY = "ildan.record-titles";
const FAVORITE_RECORDS_KEY = "ildan.favorite-records";
const PHOTO_DIR_NAME = "photos";
// 웹에서 기록에 넣는 사진 크기. 브라우저 저장소(보통 5MB 안팎)에 기록이 여러 개 들어가도록 줄인다.
const WEB_PHOTO_MAX_SIDE_PX = 1024;
const WEB_PHOTO_QUALITY = 0.6;

async function getRecordTitleMap(): Promise<Record<string, string>> {
	const json = await AsyncStorage.getItem(RECORD_TITLE_KEY);
	if (!json) return {};
	try {
		const value: unknown = JSON.parse(json);
		if (typeof value !== "object" || value === null || Array.isArray(value))
			return {};
		return Object.fromEntries(
			Object.entries(value).filter(
				(entry): entry is [string, string] => typeof entry[1] === "string",
			),
		);
	} catch (error) {
		console.error(error);
		return {};
	}
}

export async function getFavoriteRecordIds(): Promise<string[]> {
	try {
		const json = await AsyncStorage.getItem(FAVORITE_RECORDS_KEY);
		if (!json) return [];
		const value: unknown = JSON.parse(json);
		return Array.isArray(value)
			? [
					...new Set(
						value.filter(
							(recordId): recordId is string => typeof recordId === "string",
						),
					),
				]
			: [];
	} catch (error) {
		console.error(error);
		return [];
	}
}

export async function setRecordFavorite(
	recordId: string,
	favorite: boolean,
): Promise<string[]> {
	const ids = new Set(await getFavoriteRecordIds());
	if (favorite) ids.add(recordId);
	else ids.delete(recordId);
	const next = [...ids];
	await AsyncStorage.setItem(FAVORITE_RECORDS_KEY, JSON.stringify(next));
	return next;
}

export class RecordSaveError extends Error {
	readonly cause: unknown;
	constructor(message: string, cause?: unknown) {
		super(message);
		this.name = "RecordSaveError";
		this.cause = cause;
	}
}

function recordKey(recordId: string): string {
	return `${RECORD_KEY_PREFIX}${recordId}`;
}

/** 새 기록·세션 ID */
export function newRecordId(): string {
	return randomUUID();
}

/** 웹: 사진을 줄여 data URL로 돌려준다. 기록 JSON에 그대로 들어가 새로고침해도 남는다. */
async function toWebPhotoDataUrl(uri: string): Promise<string> {
	const image = await ImageManipulator.manipulate(uri, {
		maxWidth: WEB_PHOTO_MAX_SIDE_PX,
		maxHeight: WEB_PHOTO_MAX_SIDE_PX,
	}).renderAsync();
	const saved = await image.saveAsync({
		base64: true,
		compress: WEB_PHOTO_QUALITY,
		format: SaveFormat.JPEG,
	});
	if (!saved.base64) throw new Error("base64가 비어 있음");
	return `data:image/jpeg;base64,${saved.base64}`;
}

/**
 * 임시 사진을 앱 문서 폴더로 복사해 영구 경로를 돌려준다.
 * 기본은 같은 기록·종류로 다시 부르면 덮어쓴다.
 * unique는 기존 사진을 보존한 채 별도 경로에 복사한다.
 * 웹은 문서 폴더가 없으므로 줄인 data URL을 돌려준다.
 */
export async function keepPhoto(
	tempUri: string,
	recordId: string,
	kind: "before" | "after",
	options: { unique?: boolean } = {},
): Promise<string> {
	if (Platform.OS === "web") return toWebPhotoDataUrl(tempUri);
	const dir = new Directory(Paths.document, PHOTO_DIR_NAME);
	dir.create({ intermediates: true, idempotent: true });
	const unique = options.unique === true;
	const suffix = unique ? `-${randomUUID()}` : "";
	const target = new File(dir, `${recordId}-${kind}${suffix}.jpg`);
	const targetExisted = unique && target.exists;
	try {
		await new File(tempUri).copy(target, { overwrite: !unique });
	} catch (error) {
		if (unique && !targetExisted) deletePhoto(target.uri);
		throw error;
	}
	return target.uri;
}

/** 보관한 사진 삭제. 없으면 무시한다. 웹은 사진이 기록 안에 있어 지울 파일이 없다. */
export function deletePhoto(uri: string): void {
	if (Platform.OS === "web") return;
	try {
		const file = new File(uri);
		if (file.exists) file.delete();
	} catch (error) {
		console.error(error);
	}
}

export async function getRecord(recordId: string): Promise<CleanRecord | null> {
	const json = await AsyncStorage.getItem(recordKey(recordId));
	return json ? (JSON.parse(json) as CleanRecord) : null;
}

/** 최신 순으로 저장 기록을 반환한다. */
export async function getRecords(): Promise<CleanRecord[]> {
	const keys = await AsyncStorage.getAllKeys();
	const recordKeys = keys.filter((key) => key.startsWith(RECORD_KEY_PREFIX));
	const entries = await AsyncStorage.multiGet(recordKeys);
	const records: CleanRecord[] = [];
	for (const [, json] of entries) {
		if (!json) continue;
		try {
			records.push(JSON.parse(json) as CleanRecord);
		} catch (error) {
			console.error(error);
		}
	}
	return records.sort((a, b) => b.captured_at.localeCompare(a.captured_at));
}

/** 사용자가 바꾼 기록 제목은 세션 데이터 계약을 건드리지 않는 보조 키에 저장한다. */
export async function getRecordTitle(recordId: string): Promise<string | null> {
	const titles = await getRecordTitleMap();
	return titles[recordId] ?? null;
}

export async function saveRecordTitle(
	recordId: string,
	title: string,
): Promise<void> {
	const [titles, records] = await Promise.all([
		getRecordTitleMap(),
		getRecords(),
	]);
	const savedIds = new Set(records.map((record) => record.record_id));
	const next = Object.fromEntries(
		Object.entries(titles).filter(([id]) => savedIds.has(id)),
	);
	if (title.trim()) next[recordId] = title.trim();
	else delete next[recordId];
	await AsyncStorage.setItem(RECORD_TITLE_KEY, JSON.stringify(next));
}

/** 기록 저장 (같은 record_id면 덮어써서 중복 기록을 만들지 않는다). */
export async function saveRecord(record: CleanRecord): Promise<void> {
	try {
		await AsyncStorage.setItem(
			recordKey(record.record_id),
			JSON.stringify(record),
		);
	} catch (error) {
		throw new RecordSaveError("기록 저장 실패", error);
	}
}

/**
 * 구역 확정 시 기록 (A-04). 사진 보관과 기록 저장이 모두 성공해야 완료다.
 * - 이미 같은 record_id 기록이 있으면 새로 만들지 않고 그 기록을 돌려준다.
 * - 기록 저장에 실패하면 복사한 사진을 지우고 RecordSaveError를 던진다 (화면은 재시도 제공).
 * @param record before_photo_uri에 임시 사진 경로를 넣어 넘긴다. 보관 후 영구 경로로 바뀐다.
 */
export async function confirmRecord(record: CleanRecord): Promise<CleanRecord> {
	const existing = await getRecord(record.record_id);
	if (existing) return existing;

	let keptUri: string;
	try {
		keptUri = await keepPhoto(
			record.before_photo_uri,
			record.record_id,
			"before",
		);
	} catch (error) {
		throw new RecordSaveError("사진 보관 실패", error);
	}
	const saved: CleanRecord = { ...record, before_photo_uri: keptUri };
	try {
		await saveRecord(saved);
	} catch (error) {
		deletePhoto(keptUri);
		throw error;
	}
	return saved;
}

/**
 * 청소 세션 갱신. 저장된 최신 세션에 update를 적용해 저장하고 결과를 돌려준다.
 * lib/session/progress.ts의 함수를 update로 넘기면 된다.
 * 예: updateSession(id, (s) => pauseSession(s, new Date().toISOString()))
 */
export async function updateSession(
	sessionId: string,
	update: (session: CleanSession) => CleanSession,
): Promise<CleanSession> {
	const record = await getRecord(sessionId);
	if (record?.analysis_status !== "ok") {
		throw new RecordSaveError(`청소 세션이 없음: ${sessionId}`);
	}
	const next = update(record);
	if (next !== record) await saveRecord(next);
	return next;
}
