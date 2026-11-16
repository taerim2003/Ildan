// 청소 기록 로컬 저장 (MVP A-04~A-06, B, C-09). 화면은 이 파일의 함수로만 저장한다.
// 기록은 AsyncStorage에 기록 하나당 JSON 하나로, 사진은 앱 문서 폴더에 보관한다.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import { Directory, File, Paths } from "expo-file-system";
import type { CleanRecord, CleanSession } from "../../types/session";

const RECORD_KEY_PREFIX = "ildan.record.";
const PHOTO_DIR_NAME = "photos";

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

/**
 * 임시 사진을 앱 문서 폴더로 복사해 영구 경로를 돌려준다.
 * 같은 기록·종류로 다시 부르면 덮어쓴다 (재시도해도 사진이 하나만 남는다).
 */
export async function keepPhoto(
  tempUri: string,
  recordId: string,
  kind: "before" | "after",
): Promise<string> {
  const dir = new Directory(Paths.document, PHOTO_DIR_NAME);
  dir.create({ intermediates: true, idempotent: true });
  const target = new File(dir, `${recordId}-${kind}.jpg`);
  await new File(tempUri).copy(target, { overwrite: true });
  return target.uri;
}

/** 보관한 사진 삭제. 없으면 무시한다. */
export function deletePhoto(uri: string): void {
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

/** 기록 저장 (같은 record_id면 덮어써서 중복 기록을 만들지 않는다). */
export async function saveRecord(record: CleanRecord): Promise<void> {
  try {
    await AsyncStorage.setItem(recordKey(record.record_id), JSON.stringify(record));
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
    keptUri = await keepPhoto(record.before_photo_uri, record.record_id, "before");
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
  if (!record || record.analysis_status !== "ok") {
    throw new RecordSaveError(`청소 세션이 없음: ${sessionId}`);
  }
  const next = update(record);
  if (next !== record) await saveRecord(next);
  return next;
}
