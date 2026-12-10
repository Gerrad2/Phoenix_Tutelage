import { View, Text } from "react-native";

export default function Home() {
    return (
        <View style={{ flex: 1, backgroundColor: "#050B1F", alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: "#EAF3FF", fontSize: 28 }}>Welcome to Phoenix</Text>
        </View>
    );
}