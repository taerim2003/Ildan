import { type ComponentRef, forwardRef } from "react";
import {
	Text as NativeText,
	TextInput as NativeTextInput,
	StyleSheet,
	type TextInputProps,
	type TextProps,
} from "react-native";
import { TYPOGRAPHY } from "../lib/ui/typography";

type AppTextProps = TextProps & { variant?: "body" | "encouragement" };

export const AppText = forwardRef<
	ComponentRef<typeof NativeText>,
	AppTextProps
>(function AppText({ variant = "body", style, ...props }, ref) {
	return (
		<NativeText
			{...props}
			ref={ref}
			style={[
				style,
				styles.font,
				variant === "encouragement" && styles.encouragement,
			]}
		/>
	);
});

export const AppTextInput = forwardRef<
	ComponentRef<typeof NativeTextInput>,
	TextInputProps
>(function AppTextInput({ style, ...props }, ref) {
	return <NativeTextInput {...props} ref={ref} style={[style, styles.font]} />;
});

const styles = StyleSheet.create({
	font: { fontFamily: TYPOGRAPHY.fontFamily },
	encouragement: { fontWeight: TYPOGRAPHY.encouragementWeight },
});
