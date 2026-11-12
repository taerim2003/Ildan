import { Stack } from "expo-router";
import { Platform, StyleSheet, View } from "react-native";

export default function RootLayout() {
  const stack = <Stack screenOptions={{ headerShown: false }} />;

  // PC 브라우저에서는 휴대폰 폭으로 가운데에 고정해서 보여준다
  if (Platform.OS !== "web") return stack;
  return (
    <View style={styles.webBackground}>
      <View style={styles.webPhone}>{stack}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  webBackground: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "#E5E7E6",
  },
  webPhone: {
    flex: 1,
    width: "100%",
    maxWidth: 430,
    overflow: "hidden",
  },
});
