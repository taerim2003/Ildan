import { useCallback, useEffect, useRef, useState } from "react";

export const MASCOT_IMAGE_TIMEOUT_MS = 4000;
type LoadState = "loading" | "loaded" | "failed";
type ImageRequest = {
	identity: string;
	enabled: boolean;
	state: LoadState;
	active: boolean;
	timer?: ReturnType<typeof setTimeout>;
};

export function useMascotImageReady(identity: string, enabled = true) {
	const current = useRef<ImageRequest | null>(null);
	const [, refresh] = useState(0);
	if (
		current.current?.identity !== identity ||
		current.current.enabled !== enabled
	) {
		current.current = { identity, enabled, state: "loading", active: true };
	}
	const request = current.current;
	const settle = useCallback(
		(state: "loaded" | "failed", error?: string) => {
			if (
				current.current !== request ||
				!request.active ||
				!request.enabled ||
				request.state !== "loading"
			)
				return;
			request.state = state;
			clearTimeout(request.timer);
			if (state === "failed") console.error(error || "Mascot image failed.");
			refresh((value) => value + 1);
		},
		[request],
	);
	useEffect(() => {
		request.active = true;
		if (request.enabled && request.state === "loading") {
			request.timer = setTimeout(
				() => settle("failed", `Mascot image timed out: ${identity}`),
				MASCOT_IMAGE_TIMEOUT_MS,
			);
		}
		return () => {
			request.active = false;
			clearTimeout(request.timer);
		};
	}, [identity, request, settle]);
	return {
		ready: enabled && request.state !== "loading",
		visible: enabled && request.state === "loaded",
		onLoad: useCallback(() => settle("loaded"), [settle]),
		onError: useCallback(
			(event: { nativeEvent: { error: string } }) =>
				settle("failed", event.nativeEvent.error),
			[settle],
		),
	};
}
