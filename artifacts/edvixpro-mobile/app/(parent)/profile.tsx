import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function ParentProfile() {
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
        <View style={[prof.avatar, { backgroundColor: "#8B5CF620" }]}>
          <Text style={[prof.initials, { color: "#8B5CF6" }]}>{initials || "P"}</Text>
        </View>
        <Text style={[prof.name, { color: colors.foreground }]}>{user?.firstName} {user?.lastName}</Text>
        <View style={[prof.badge, { backgroundColor: "#8B5CF620" }]}>
          <Ionicons name="people" size={13} color="#8B5CF6" />
          <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#7C3AED" }}>Parent</Text>
        </View>
      </View>

      <View style={[card.wrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {[
          { icon: "person-outline", label: "Name", value: `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() || "—" },
          { icon: "people-outline", label: "Role", value: "Parent / Guardian" },
          { icon: "key-outline", label: "Guardian ID", value: user?.guardianId ?? "—" },
        ].map((row, i, arr) => (
          <View key={row.label} style={[card.row, i < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
            <View style={[card.icon, { backgroundColor: colors.muted }]}>
              <Ionicons name={row.icon as any} size={16} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[card.lbl, { color: colors.mutedForeground }]}>{row.label}</Text>
              <Text style={[card.val, { color: colors.foreground }]}>{row.value}</Text>
            </View>
          </View>
        ))}
      </View>

      <Pressable style={({ pressed }) => [logoutBtn.base, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.8 : 1 }]} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={20} color={colors.destructive} />
        <Text style={[logoutBtn.text, { color: colors.destructive }]}>Sign Out</Text>
      </Pressable>
    </ScrollView>
  );
}

const prof = StyleSheet.create({
  avatar: { width: 88, height: 88, borderRadius: 44, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  initials: { fontSize: 32, fontFamily: "Inter_700Bold" },
  name: { fontSize: 22, fontFamily: "Inter_700Bold", marginBottom: 8 },
  badge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
});

const card = StyleSheet.create({
  wrap: { borderRadius: 16, borderWidth: 1, marginBottom: 16, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16 },
  icon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  lbl: { fontSize: 11, fontFamily: "Inter_500Medium", marginBottom: 2 },
  val: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});

const logoutBtn = StyleSheet.create({
  base: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 52, borderRadius: 14, borderWidth: 1, marginBottom: 16 },
  text: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
