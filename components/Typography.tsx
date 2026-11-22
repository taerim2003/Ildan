import { type ComponentRef, forwardRef, useRef, useState } from "react";
import {
	Text as NativeText,
	TextInput as NativeTextInput,
	Platform,
	StyleSheet,
	type TextInputProps,
	type TextProps,
	type TextStyle,
	useWindowDimensions,
	View,
} from "react-native";
import {
	horizontalTextInsets,
	normalizeDisplayText,
	plainTextFromChildren,
	protectNativeWords,
	wordFitScale,
} from "../lib/ui/textLayout";
import { TYPOGRAPHY } from "../lib/ui/typography";

type AppTextProps = TextProps & { variant?: "body" | "encouragement" };

export const AppText = forwardRef<
	ComponentRef<typeof NativeText>,
	AppTextProps
>(function AppText(
	{ variant = "body", style, children, onLayout, ...props },
	ref,
) {
	const window = useWindowDimensions();
	const [measurements, setMeasurements] = useState({
		key: "",
		width: 0,
		wordWidth: 0,
	});
	const plainText = plainTextFromChildren(children);
	const text = plainText === null ? null : normalizeDisplayText(plainText);
	const content =
		text === null
			? children
			: Platform.OS === "web"
				? text
				: protectNativeWords(text);
	const baseStyle: TextStyle = {
		...StyleSheet.flatten(style),
		...styles.font,
		...(variant === "encouragement" ? styles.encouragement : {}),
	};
	const insets = horizontalTextInsets(baseStyle);
	const measurementStyle: TextStyle = {
		fontFamily: baseStyle.fontFamily,
		fontSize: baseStyle.fontSize ?? 14,
		fontWeight: baseStyle.fontWeight,
		fontStyle: baseStyle.fontStyle,
		fontVariant: baseStyle.fontVariant,
		letterSpacing: baseStyle.letterSpacing,
		textTransform: baseStyle.textTransform,
	};
	const measurementKey = JSON.stringify([
		text,
		measurementStyle,
		insets,
		window.width,
		window.fontScale,
		props.allowFontScaling,
		props.maxFontSizeMultiplier,
	]);
	const activeMeasurementKey = useRef(measurementKey);
	activeMeasurementKey.current = measurementKey;
	const measured = measurements.key === measurementKey;
	const scale = measured
		? wordFitScale(measurements.width, measurements.wordWidth, insets)
		: 1;
	return (
		<>
			<NativeText
				key={measurementKey}
				{...props}
				ref={ref}
				accessibilityLabel={props.accessibilityLabel ?? text ?? undefined}
				adjustsFontSizeToFit={false}
				numberOfLines={0}
				lineBreakStrategyIOS="hangul-word"
				textBreakStrategy="simple"
				android_hyphenationFrequency="none"
				onLayout={(event) => {
					if (activeMeasurementKey.current !== measurementKey) return;
					const width = event.nativeEvent.layout.width;
					setMeasurements((previous) => ({
						key: measurementKey,
						width,
						wordWidth: previous.key === measurementKey ? previous.wordWidth : 0,
					}));
					onLayout?.(event);
				}}
				style={[
					baseStyle,
					styles.wrap,
					Platform.OS === "web" && WEB_WORD_WRAP,
					scale < 1 && {
						fontSize: (baseStyle.fontSize ?? 14) * scale,
						// 축소된 글자의 폭을 다시 기준으로 삼아 계속 작아지지 않게 고정한다.
						width: measurements.width,
					},
				]}
			>
				{content}
			</NativeText>
			{text ? (
				<View
					style={styles.measureClip}
					pointerEvents="none"
					accessible={false}
					accessibilityElementsHidden
					importantForAccessibility="no-hide-descendants"
					collapsable={false}
				>
					<View style={styles.measureArea}>
						<NativeText
							key={measurementKey}
							accessible={false}
							allowFontScaling={props.allowFontScaling}
							maxFontSizeMultiplier={props.maxFontSizeMultiplier}
							style={[measurementStyle, styles.measureText]}
							onLayout={(event) => {
								if (activeMeasurementKey.current !== measurementKey) return;
								const wordWidth = event.nativeEvent.layout.width;
								setMeasurements((previous) => ({
									key: measurementKey,
									wordWidth,
									width: previous.key === measurementKey ? previous.width : 0,
								}));
							}}
						>
							{Platform.OS === "web"
								? text.split(/\s+/u).join("\n")
								: protectNativeWords(text.split(/\s+/u).join("\n"))}
						</NativeText>
					</View>
				</View>
			) : null}
		</>
	);
});

export const AppTextInput = forwardRef<
	ComponentRef<typeof NativeTextInput>,
	TextInputProps
>(function AppTextInput({ style, ...props }, ref) {
	return (
		<NativeTextInput
			{...props}
			ref={ref}
			style={[
				style,
				styles.font,
				Platform.OS === "web" && props.multiline && WEB_WORD_WRAP,
			]}
		/>
	);
});

const WEB_WORD_WRAP = {
	wordBreak: "keep-all",
	overflowWrap: "normal",
	wordWrap: "normal",
	hyphens: "none",
} as unknown as TextStyle;

const styles = StyleSheet.create({
	font: { fontFamily: TYPOGRAPHY.fontFamily },
	encouragement: { fontWeight: TYPOGRAPHY.encouragementWeight },
	wrap: { maxWidth: "100%", minWidth: 0, flexShrink: 1 },
	measureClip: {
		position: "absolute",
		left: 0,
		top: 0,
		width: 0,
		height: 0,
		overflow: "hidden",
	},
	measureArea: { width: 10000, height: 10000, alignItems: "flex-start" },
	measureText: { alignSelf: "flex-start", flexShrink: 0 },
});
