import type { CleanSession } from "../../types/session";
import { countSteps } from "../session/progress";
import { deletePhoto, getRecord, keepPhoto, updateSession } from "./records";

/** 완료 기록의 후사진을 추가·교체하고 기존 기록 상태와 집계를 보존한다. */
export async function saveRecordAfterPhoto(
	sessionId: string,
	uri: string,
): Promise<CleanSession> {
	if (!uri.trim()) throw new Error("저장할 후사진이 없습니다.");
	const record = await getRecord(sessionId);
	if (
		record?.analysis_status !== "ok" ||
		record.state !== "finished" ||
		countSteps(record).completed === 0
	) {
		throw new Error("후사진을 저장할 수 있는 완료 기록이 없습니다.");
	}
	// TODO(photo-replacement-api): 서버 사진 교체 API 확정 후 현재 로컬 저장 경로와 연동한다.
	const storedUri = await keepPhoto(uri, sessionId, "after", { unique: true });
	const capturedAt = new Date().toISOString();
	let previousPhotoUri: string | null = null;
	let updated: CleanSession;
	try {
		updated = await updateSession(sessionId, (current) => {
			if (current.state !== "finished" || countSteps(current).completed === 0) {
				throw new Error("후사진 저장 중 청소 기록의 상태가 변경되었습니다.");
			}
			previousPhotoUri = current.after_photo_uri;
			return {
				...current,
				after_photo_uri: storedUri,
				after_captured_at: capturedAt,
				after_photo_status: "captured",
			};
		});
	} catch (error) {
		deletePhoto(storedUri);
		throw error;
	}
	if (
		previousPhotoUri &&
		previousPhotoUri !== storedUri &&
		previousPhotoUri !== updated.before_photo_uri
	) {
		deletePhoto(previousPhotoUri);
	}
	return updated;
}
