import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function Index() {
  const { user, isLoading } = useAuth();
  const colors = useColors();

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  if (!user) return <Redirect href="/login" />;

  if (user.role === "teacher" || user.role === "school_admin") return <Redirect href="/(teacher)/" />;
  if (user.role === "parent") return <Redirect href="/(parent)/" />;
  if (user.role === "student") return <Redirect href="/(student)/" />;

  return <Redirect href="/login" />;
}
