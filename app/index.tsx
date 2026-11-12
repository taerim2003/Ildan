import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

// 임시 화면: 개발 환경 확인용
export default function Home() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>쓱싹</Text>
      <Text style={styles.subtitle}>치울 구역 하나만 찍어주세요</Text>
      <Link href="/guide" asChild>
        <Pressable style={styles.button}>
          <Text style={styles.buttonText}>시작하기</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F4FAF6",
    padding: 24,
  },
  title: { fontSize: 36, fontWeight: "700", color: "#1F7A45" },
  subtitle: { fontSize: 16, color: "#4A5A50", marginTop: 8, marginBottom: 32 },
  button: {
    backgroundColor: "#2E9E5B",
    paddingVertical: 16,
    paddingHorizontal: 48,
    borderRadius: 14,
  },
  buttonText: { color: "#FFFFFF", fontSize: 17, fontWeight: "600" },
});
