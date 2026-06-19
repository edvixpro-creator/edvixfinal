import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function TeacherProfile() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();

  const handleLogout = () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          await logout();
          router.replace("/login");
        },
      },
    ]);
  };

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;
  const initials = `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase();

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingTop: topPad + 20, paddingBottom: botPad, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Avatar */}
      <View style={prof.avatarSection}>
        <View style={[prof.avatar, { backgroundColor: "#10B98120" }]}>
          <Text style={[prof.initials, { color: "#10B981" }]}>{initials || "T"}</Text>
        </View>
        <Text style={[prof.name, { color: colors.foreground }]}>{user?.firstName} {user?.lastName}</Text>
        <View style={[prof.roleBadge, { backgroundColor: "#10B98120" }]}>
          <Ionicons name="book" size={13} color="#10B981" />
          <Text style={[prof.roleText, { color: "#059669" }]}>Teacher</Text>
        </View>
      </View>

      {/* Info cards */}
      <View style={[infoCard.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {[
          { icon: "person-outline", label: "Name", value: `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() || "—" },
          { icon: "business-outline", label: "Role", value: "Teacher" },
          { icon: "key-outline", label: "Staff ID", value: user?.staffId ?? "—" },
        ].map((row, i, arr) => (
          <View key={row.label} style={[infoCard.row, i < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
            <View style={[infoCard.iconWrap, { backgroundColor: colors.muted }]}>
              <Ionicons name={row.icon as any} size={16} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[infoCard.label, { color: colors.mutedForeground }]}>{row.label}</Text>
              <Text style={[infoCard.value, { color: colors.foreground }]}>{row.value}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* Logout */}
      <Pressable
        style={({ pressed }) => [logoutBtn.base, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.8 : 1 }]}
        onPress={handleLogout}
      >
        <Ionicons name="log-out-outline" size={20} color={colors.destructive} />
        <Text style={[logoutBtn.text, { color: colors.destructive }]}>Sign Out</Text>
      </Pressable>

      <Text style={[prof.version, { color: colors.mutedForeground }]}>EdvixPro Mobile v1.0</Text>
    </ScrollView>
  );
}

const prof = StyleSheet.create({
  avatarSection: { alignItems: "center", marginBottom: 28 },
  avatar: { width: 88, height: 88, borderRadius: 44, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  initials: { fontSize: 32, fontFamily: "Inter_700Bold" },
  name: { fontSize: 22, fontFamily: "Inter_700Bold", marginBottom: 8 },
  roleBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  roleText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  version: { textAlign: "center", fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 24 },
});

const infoCard = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, marginBottom: 16, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16 },
  iconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 11, fontFamily: "Inter_500Medium", marginBottom: 2 },
  value: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});

const logoutBtn = StyleSheet.create({
  base: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 52, borderRadius: 14, borderWidth: 1, marginBottom: 16 },
  text: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
