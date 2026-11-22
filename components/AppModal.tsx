import { Modal, type ModalProps } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppViewport } from "./AppViewport";

// Modal은 화면 틀 밖에 렌더링되므로 같은 비율의 틀을 한 번 더 적용한다.
export function AppModal({ children, transparent, ...props }: ModalProps) {
	return (
		<Modal {...props} transparent={transparent}>
			<SafeAreaProvider>
				<AppViewport transparent={transparent}>{children}</AppViewport>
			</SafeAreaProvider>
		</Modal>
	);
}
