import type { CleanSession } from "../../types/session";
import { countSteps } from "../session/progress";
import { getRecord, keepPhoto, updateSession } from "./records";

/** 완료한 청소 기록에 후사진만 추가하고 기존 기록 상태와 집계를 보존한다. */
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
	const storedUri = await keepPhoto(uri, sessionId, "after");
	const capturedAt = new Date().toISOString();
	return updateSession(sessionId, (current) => {
		if (current.state !== "finished" || countSteps(current).completed === 0) {
			throw new Error("후사진 저장 중 청소 기록의 상태가 변경되었습니다.");
		}
		return {
			...current,
			after_photo_uri: storedUri,
			after_captured_at: capturedAt,
			after_photo_status: "captured",
		};
	});
}
