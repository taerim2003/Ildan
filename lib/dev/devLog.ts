// 테스트용 행동 로그. 개발 모드(__DEV__)에서만 콘솔에 "[devlog] {JSON}" 한 줄로 남긴다.
// Expo 개발 서버 터미널에 웹·Expo Go 로그가 모두 찍히므로, 에이전트가 그 출력을 읽어 확인한다.
// 사진 데이터는 넣지 않는다. 출시 빌드에서는 아무것도 하지 않는다.

export function devLog(event: string, data: Record<string, unknown> = {}): void {
	if (!__DEV__) return;
	console.log(
		`[devlog] ${JSON.stringify({ at: new Date().toISOString(), event, ...data })}`,
	);
}
