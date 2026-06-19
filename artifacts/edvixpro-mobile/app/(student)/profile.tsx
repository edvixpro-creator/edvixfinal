import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function StudentProfile() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const initials = `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase();

  const handleLogout = () => {
    Alert.alert("Sign Out", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: async () => {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        await logout();
        router.replace("/login");
      }},
    ]);
  };

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingTop: topPad + 20, paddingBottom: botPad, paddingHorizontal: 20 }}>
      <View style={{ alignItems: "center", marginBottom: 28 }}>
        <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: "#F59E0B20", alignItems: "center", justifyContent: "center", marginBottom: 14 }}>
          <Text style={{ fontSize: 32, fontFamily: "Inter_700Bold", color: "#F59E0B" }}>{initials || "S"}</Text>
        </View>
        <Text style={{ fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground, marginBottom: 8 }}>{user?.firstName} {user?.lastName}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#F59E0B20", paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 }}>
          <Ionicons name="school" size={13} color="#F59E0B" />
          <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#D97706" }}>Student</Text>
        </View>
      </View>

      <View style={{ borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, marginBottom: 16, overflow: "hidden" }}>
        {[
          { icon: "person-outline", label: "Name", value: `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() || "—" },
          { icon: "school-outline", label: "Role", value: "Student" },
          { icon: "key-outline", label: "Student ID", value: user?.studentId ?? "—" },
        ].map((row, i, arr) => (
          <View key={row.label} style={[{ flexDirection: "row", alignItems: "center", gap: 12, padding: 16 }, i < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
            <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: colors.muted, alignItems: "center", justifyContent: "center" }}>
              <Ionicons name={row.icon as any} size={16} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, fontFamily: "Inter_500Medium", color: colors.mutedForeground, marginBottom: 2 }}>{row.label}</Text>
              <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>{row.value}</Text>
            </View>
          </View>
        ))}
      </View>

      <Pressable style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 52, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, marginBottom: 16, opacity: pressed ? 0.8 : 1 }]} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={20} color={colors.destructive} />
        <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.destructive }}>Sign Out</Text>
      </Pressable>

      <Text style={{ textAlign: "center", fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>EdvixPro Mobile v1.0</Text>
    </ScrollView>
  );
}
