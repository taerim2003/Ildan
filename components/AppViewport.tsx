import {
	createContext,
	type PropsWithChildren,
	useContext,
	useState,
} from "react";
import {
	type LayoutChangeEvent,
	Platform,
	StyleSheet,
	useWindowDimensions,
	View,
} from "react-native";
import {
	SafeAreaFrameContext,
	SafeAreaInsetsContext,
	SafeAreaView,
} from "react-native-safe-area-context";
import {
	APP_VIEWPORT,
	fitAppViewport,
	VIEWPORT_COLORS,
} from "../lib/ui/viewport";

const ViewportContext = createContext<{ width: number; height: number }>(
	APP_VIEWPORT,
);
const VIEWPORT_FRAME = { x: 0, y: 0, ...APP_VIEWPORT };
const ZERO_INSETS = { top: 0, right: 0, bottom: 0, left: 0 };

export function useAppViewport() {
	return useContext(ViewportContext);
}

export function AppViewport({
	children,
	transparent = false,
}: PropsWithChildren<{ transparent?: boolean }>) {
	const window = useWindowDimensions();
	const [available, setAvailable] = useState<{
		width: number;
		height: number;
	} | null>(null);
	const frame = fitAppViewport(
		available?.width ?? window.width,
		available?.height ?? window.height,
	);
	const fillMobileWeb = Platform.OS === "web" && window.width <= 600;
	const availableWidth = available?.width ?? window.width;
	const canvasWidth = fillMobileWeb
		? availableWidth / (frame.scale || 1)
		: APP_VIEWPORT.width;
	const frameWidth = fillMobileWeb ? availableWidth : frame.width;
	const onLayout = ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
		setAvailable((previous) =>
			previous?.width === layout.width && previous.height === layout.height
				? previous
				: { width: layout.width, height: layout.height },
		);
	};

	return (
		<SafeAreaView
			style={[styles.background, transparent && styles.transparent]}
		>
			<View style={styles.available} onLayout={onLayout}>
				<View
					style={[
						styles.frame,
						{ width: frameWidth, height: frame.height },
						Platform.OS === "web" && window.width > 600 && styles.desktopFrame,
					]}
				>
					<View
						style={[
							styles.canvas,
							transparent && styles.transparent,
							{ width: canvasWidth, transform: [{ scale: frame.scale }] },
						]}
					>
						<ViewportContext.Provider
							value={
								fillMobileWeb
									? { width: canvasWidth, height: APP_VIEWPORT.height }
									: APP_VIEWPORT
							}
						>
							<SafeAreaFrameContext.Provider
								value={
									fillMobileWeb
										? {
												x: 0,
												y: 0,
												width: canvasWidth,
												height: APP_VIEWPORT.height,
											}
										: VIEWPORT_FRAME
								}
							>
								<SafeAreaInsetsContext.Provider value={ZERO_INSETS}>
									{children}
								</SafeAreaInsetsContext.Provider>
							</SafeAreaFrameContext.Provider>
						</ViewportContext.Provider>
					</View>
				</View>
			</View>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	background: { flex: 1, backgroundColor: VIEWPORT_COLORS.background },
	transparent: { backgroundColor: "transparent" },
	available: {
		flex: 1,
		minHeight: 0,
		alignItems: "center",
		justifyContent: "center",
		overflow: "hidden",
	},
	frame: { flexShrink: 0, overflow: "hidden" },
	canvas: {
		position: "absolute",
		top: 0,
		left: 0,
		width: APP_VIEWPORT.width,
		height: APP_VIEWPORT.height,
		transformOrigin: "top left",
		backgroundColor: VIEWPORT_COLORS.screen,
	},
	desktopFrame: {
		borderRadius: 28,
		shadowColor: "#17231B",
		shadowOffset: { width: 0, height: 12 },
		shadowOpacity: 0.16,
		shadowRadius: 24,
	},
});
