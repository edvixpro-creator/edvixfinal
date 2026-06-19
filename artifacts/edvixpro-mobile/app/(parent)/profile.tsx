import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useChild } from "@/contexts/ChildContext";
import { useColors } from "@/hooks/useColors";

const P = "#8B5CF6";
const P2 = "#7C3AED";

export default function ParentProfile() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const { childList } = useChild();

  const initials = `${user?.firstName?.[0] ?? ""}${user?.lastName?.[0] ?? ""}`.toUpperCase();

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

  const INFO_ROWS = [
    { icon: "person-outline", label: "Full Name", value: `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() || "—" },
    { icon: "people-outline", label: "Role", value: "Parent / Guardian" },
    { icon: "key-outline", label: "Guardian ID", value: user?.guardianId ?? "—" },
  ];

  const MENU_ITEMS = [
    { icon: "create-outline", label: "Edit Profile", color: P },
    { icon: "lock-closed-outline", label: "Change Password", color: "#EF4444" },
    { icon: "notifications-outline", label: "Notification Settings", color: "#F59E0B" },
    { icon: "moon-outline", label: "Dark Mode", color: "#6366F1" },
    { icon: "help-circle-outline", label: "Help & Support", color: "#10B981" },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: botPad }}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero */}
      <View style={[hero.wrap, { paddingTop: topPad + 24, backgroundColor: P }]}>
        <View style={hero.avatarWrap}>
          <Text style={hero.initials}>{initials || "P"}</Text>
        </View>
        <Text style={hero.name}>{user?.firstName} {user?.lastName}</Text>
        <View style={hero.badge}>
          <Ionicons name="people" size={12} color="#FFF" />
          <Text style={hero.badgeText}>Parent Portal</Text>
        </View>
        <Text style={hero.sub}>{childList.length} child{childList.length !== 1 ? "ren" : ""} linked</Text>
      </View>

      <View style={{ paddingHorizontal: 20, paddingTop: 20, gap: 14 }}>
        {/* Info card */}
        <View style={[infoCard.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {INFO_ROWS.map((row, i) => (
            <View
              key={row.label}
              style={[infoCard.row, i < INFO_ROWS.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}
            >
              <View style={[infoCard.iconWrap, { backgroundColor: P + "15" }]}>
                <Ionicons name={row.icon as any} size={16} color={P} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[infoCard.label, { color: colors.mutedForeground }]}>{row.label}</Text>
                <Text style={[infoCard.value, { color: colors.foreground }]}>{row.value}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Linked children */}
        {childList.length > 0 && (
          <View style={[infoCard.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 }}>
              <Text style={{ fontSize: 13, fontFamily: "Inter_700Bold", color: colors.foreground }}>
                Linked Children ({childList.length})
              </Text>
            </View>
            {childList.map((c, i) => (
              <View
                key={c.id}
                style={[infoCard.row, i < childList.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}
              >
                <View style={[childRow.avatar, { backgroundColor: P + "15" }]}>
                  <Text style={[childRow.initials, { color: P }]}>
                    {c.firstName[0]?.toUpperCase()}{c.lastName[0]?.toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[childRow.name, { color: colors.foreground }]}>{c.firstName} {c.lastName}</Text>
                  <Text style={[childRow.cls, { color: colors.mutedForeground }]}>{c.className ?? "No class"}</Text>
                </View>
                <View style={[childRow.badge, { backgroundColor: c.status === "active" ? "#10B98120" : "#EF444420" }]}>
                  <Text style={[childRow.badgeText, { color: c.status === "active" ? "#10B981" : "#EF4444" }]}>
                    {c.status === "active" ? "Active" : c.status ?? "—"}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Menu */}
        <View style={[infoCard.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {MENU_ITEMS.map((item, i) => (
            <Pressable
              key={item.label}
              style={({ pressed }) => [
                infoCard.row,
                i < MENU_ITEMS.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border },
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <View style={[infoCard.iconWrap, { backgroundColor: item.color + "15" }]}>
                <Ionicons name={item.icon as any} size={16} color={item.color} />
              </View>
              <Text style={[{ flex: 1, fontSize: 15, fontFamily: "Inter_500Medium", color: colors.foreground }]}>{item.label}</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
            </Pressable>
          ))}
        </View>

        {/* Sign out */}
        <Pressable
          onPress={handleLogout}
          style={({ pressed }) => [logoutBtn.base, { backgroundColor: colors.card, borderColor: "#EF444440", opacity: pressed ? 0.8 : 1 }]}
        >
          <Ionicons name="log-out-outline" size={20} color={colors.destructive} />
          <Text style={[logoutBtn.text, { color: colors.destructive }]}>Sign Out</Text>
        </Pressable>

        <Text style={{ textAlign: "center", fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
          EdvixPro Mobile v1.0 · Parent Portal
        </Text>
      </View>
    </ScrollView>
  );
}

const hero = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingBottom: 32, alignItems: "center" },
  avatarWrap: { width: 88, height: 88, borderRadius: 44, backgroundColor: "#FFF3", alignItems: "center", justifyContent: "center", marginBottom: 14 },
  initials: { fontSize: 32, fontFamily: "Inter_700Bold", color: "#FFF" },
  name: { fontSize: 22, fontFamily: "Inter_700Bold", color: "#FFF", marginBottom: 8 },
  badge: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#FFFFFF25", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, marginBottom: 8 },
  badgeText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#FFF" },
  sub: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#FFFFFFAA" },
});

const infoCard = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  iconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 11, fontFamily: "Inter_500Medium", marginBottom: 2 },
  value: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});

const childRow = StyleSheet.create({
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  initials: { fontSize: 13, fontFamily: "Inter_700Bold" },
  name: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  cls: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
});

const logoutBtn = StyleSheet.create({
  base: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 52, borderRadius: 14, borderWidth: 1 },
  text: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
