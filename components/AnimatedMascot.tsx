import { useFocusEffect } from "expo-router";
import { useCallback, useRef } from "react";
import {
	Animated,
	Easing,
	type ImageStyle,
	Platform,
	type StyleProp,
} from "react-native";
import { MASCOT_SOURCES, type MascotPose } from "../lib/ui/mascot";

/** 정적인 캐릭터 포즈에도 화면이 보이는 동안 움직임을 더한다. */
export function AnimatedMascot({
	pose = "wave",
	style,
	accessible = false,
	accessibilityLabel,
}: {
	pose?: MascotPose;
	style?: StyleProp<ImageStyle>;
	accessible?: boolean;
	accessibilityLabel?: string;
}) {
	const motion = useRef(new Animated.Value(0)).current;
	useFocusEffect(
		useCallback(() => {
			const useNativeDriver = Platform.OS !== "web";
			motion.setValue(0);
			const animation = Animated.loop(
				Animated.sequence([
					Animated.timing(motion, {
						toValue: 1,
						duration: 650,
						easing: Easing.inOut(Easing.quad),
						isInteraction: false,
						useNativeDriver,
					}),
					Animated.timing(motion, {
						toValue: 0,
						duration: 650,
						easing: Easing.inOut(Easing.quad),
						isInteraction: false,
						useNativeDriver,
					}),
				]),
			);
			animation.start();
			return () => {
				animation.stop();
				motion.setValue(0);
			};
		}, [motion]),
	);
	return (
		<Animated.Image
			source={MASCOT_SOURCES[pose]}
			accessible={accessible}
			accessibilityLabel={accessibilityLabel}
			resizeMode="contain"
			resizeMethod="scale"
			fadeDuration={0}
			style={[
				style,
				{
					transform: [
						{
							translateY: motion.interpolate({
								inputRange: [0, 1],
								outputRange: [0, -4],
							}),
						},
						{
							rotate: motion.interpolate({
								inputRange: [0, 1],
								outputRange: ["-2deg", "2deg"],
							}),
						},
					],
				},
			]}
		/>
	);
}
