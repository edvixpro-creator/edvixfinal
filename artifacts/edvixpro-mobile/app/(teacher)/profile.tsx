import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";

const G = "#7C3AED";
const G2 = "#6D28D9";

export default function TeacherProfile() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const [expandLeave, setExpandLeave] = useState(false);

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

  const INFO_ROWS = [
    { icon: "person-outline", label: "Full Name", value: `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() || "—" },
    { icon: "briefcase-outline", label: "Designation", value: "Teacher" },
    { icon: "key-outline", label: "Staff ID", value: user?.staffId ?? "—" },
    { icon: "school-outline", label: "School", value: user?.schoolName ?? "—" },
  ];

  const LEAVE_BALANCE = [
    { type: "Casual Leave", total: 12, used: 3, color: "#3B82F6" },
    { type: "Sick Leave", total: 10, used: 1, color: "#EF4444" },
    { type: "Annual Leave", total: 20, used: 5, color: "#F59E0B" },
  ];

  const MENU_ITEMS = [
    { icon: "create-outline", label: "Edit Profile", color: colors.primary },
    { icon: "lock-closed-outline", label: "Change Password", color: "#8B5CF6" },
    { icon: "notifications-outline", label: "Notification Settings", color: "#F59E0B" },
    { icon: "moon-outline", label: "Dark Mode", color: "#6366F1" },
    { icon: "help-circle-outline", label: "Help & Support", color: G },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: botPad }}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero */}
      <View style={[hero.wrap, { paddingTop: topPad + 24, backgroundColor: G }]}>
        <View style={hero.avatarWrap}>
          <Text style={hero.initials}>{initials || "T"}</Text>
        </View>
        <Text style={hero.name}>{user?.firstName} {user?.lastName}</Text>
        <View style={hero.badge}>
          <Ionicons name="book" size={12} color="#FFF" />
          <Text style={hero.badgeText}>Teacher</Text>
        </View>
        {user?.staffId && (
          <Text style={hero.staffId}>Staff ID: {user.staffId}</Text>
        )}
      </View>

      <View style={{ paddingHorizontal: 20, paddingTop: 20, gap: 16 }}>
        {/* Info Card */}
        <View style={[infoCard.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {INFO_ROWS.map((row, i) => (
            <View
              key={row.label}
              style={[infoCard.row, i < INFO_ROWS.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}
            >
              <View style={[infoCard.iconWrap, { backgroundColor: G + "15" }]}>
                <Ionicons name={row.icon as any} size={16} color={G} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[infoCard.label, { color: colors.mutedForeground }]}>{row.label}</Text>
                <Text style={[infoCard.value, { color: colors.foreground }]}>{row.value}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Leave Balance */}
        <Pressable
          onPress={() => setExpandLeave((v) => !v)}
          style={[leaveCard.header, { backgroundColor: colors.card, borderColor: colors.border }]}
        >
          <View style={[leaveCard.iconWrap, { backgroundColor: "#F59E0B15" }]}>
            <Ionicons name="calendar-outline" size={18} color="#F59E0B" />
          </View>
          <Text style={[leaveCard.title, { color: colors.foreground }]}>Leave Balance</Text>
          <Ionicons name={expandLeave ? "chevron-up" : "chevron-down"} size={18} color={colors.mutedForeground} />
        </Pressable>
        {expandLeave && (
          <View style={[{ backgroundColor: colors.card, borderColor: colors.border }, leaveCard.body]}>
            {LEAVE_BALANCE.map((l) => {
              const pct = l.total > 0 ? ((l.total - l.used) / l.total) * 100 : 0;
              return (
                <View key={l.type} style={{ marginBottom: 14 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 6 }}>
                    <Text style={[leaveCard.leaveType, { color: colors.foreground }]}>{l.type}</Text>
                    <Text style={[leaveCard.leaveCounts, { color: colors.mutedForeground }]}>
                      {l.total - l.used} / {l.total} remaining
                    </Text>
                  </View>
                  <View style={[leaveCard.barBg, { backgroundColor: colors.border }]}>
                    <View style={[leaveCard.barFill, { width: `${pct}%` as any, backgroundColor: l.color }]} />
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Menu */}
        <View style={[menuCard.wrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {MENU_ITEMS.map((item, i) => (
            <Pressable
              key={item.label}
              style={({ pressed }) => [
                menuCard.row,
                i < MENU_ITEMS.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border },
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <View style={[menuCard.iconWrap, { backgroundColor: item.color + "15" }]}>
                <Ionicons name={item.icon as any} size={18} color={item.color} />
              </View>
              <Text style={[menuCard.label, { color: colors.foreground }]}>{item.label}</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
            </Pressable>
          ))}
        </View>

        {/* Logout */}
        <Pressable
          style={({ pressed }) => [logoutBtn.base, { backgroundColor: colors.card, borderColor: "#EF444440", opacity: pressed ? 0.8 : 1 }]}
          onPress={handleLogout}
        >
          <Ionicons name="log-out-outline" size={20} color={colors.destructive} />
          <Text style={[logoutBtn.text, { color: colors.destructive }]}>Sign Out</Text>
        </Pressable>

        <Text style={[{ textAlign: "center", fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground }]}>
          EdvixPro Mobile v1.0 · Teacher Portal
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
  staffId: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#FFFFFFAA" },
});

const infoCard = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  iconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 11, fontFamily: "Inter_500Medium", marginBottom: 2 },
  value: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});

const leaveCard = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, borderWidth: 1 },
  iconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, fontSize: 15, fontFamily: "Inter_600SemiBold" },
  body: { borderRadius: 16, borderWidth: 1, padding: 16, marginTop: -8 },
  leaveType: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  leaveCounts: { fontSize: 12, fontFamily: "Inter_400Regular" },
  barBg: { height: 6, borderRadius: 3, overflow: "hidden" },
  barFill: { height: 6, borderRadius: 3 },
});

const menuCard = StyleSheet.create({
  wrap: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  iconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  label: { flex: 1, fontSize: 15, fontFamily: "Inter_500Medium" },
});

const logoutBtn = StyleSheet.create({
  base: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 52, borderRadius: 14, borderWidth: 1 },
  text: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
