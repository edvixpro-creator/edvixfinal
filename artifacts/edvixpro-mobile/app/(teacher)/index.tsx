import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { apiGet } from "@/utils/api";

interface Summary {
  activeStudents?: number;
  activeStaff?: number;
  classes?: number;
  todayAttendanceRate?: number;
}

function StatCard({ icon, label, value, color }: { icon: any; label: string; value: string | number; color: string }) {
  const colors = useColors();
  return (
    <View style={[statCardStyles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[statCardStyles.iconWrap, { backgroundColor: color + "20" }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <Text style={[statCardStyles.value, { color: colors.foreground }]}>{value}</Text>
      <Text style={[statCardStyles.label, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const statCardStyles = StyleSheet.create({
  card: { flex: 1, borderRadius: 16, borderWidth: 1, padding: 16, alignItems: "center", gap: 6 },
  iconWrap: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  value: { fontSize: 24, fontFamily: "Inter_700Bold" },
  label: { fontSize: 11, fontFamily: "Inter_500Medium", textAlign: "center" },
});

export default function TeacherDashboard() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const { data: summary, isLoading, refetch, isRefetching } = useQuery<Summary>({
    queryKey: ["school-summary"],
    queryFn: () => apiGet("/school/summary"),
  });

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  };

  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingTop: topPad + 20, paddingBottom: botPad, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
    >
      {/* Header */}
      <View style={{ marginBottom: 24 }}>
        <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>{today}</Text>
        <Text style={{ fontSize: 26, fontFamily: "Inter_700Bold", color: colors.foreground, marginTop: 2 }}>
          {greeting()}, {user?.firstName || "Teacher"} 👋
        </Text>
      </View>

      {/* Role badge */}
      <View style={[roleBadge.wrap, { backgroundColor: "#10B98120", borderColor: "#10B98140" }]}>
        <Ionicons name="book" size={14} color="#10B981" />
        <Text style={[roleBadge.text, { color: "#059669" }]}>Teacher Portal</Text>
      </View>

      {/* Stats */}
      <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 12, marginTop: 24 }}>
        School Overview
      </Text>

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginVertical: 32 }} />
      ) : (
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 24 }}>
          <StatCard icon="people" label="Students" value={summary?.activeStudents ?? "—"} color={colors.primary} />
          <StatCard icon="business" label="Classes" value={summary?.classes ?? "—"} color="#10B981" />
          <StatCard icon="person-add" label="Staff" value={summary?.activeStaff ?? "—"} color="#F59E0B" />
        </View>
      )}

      {/* Quick actions */}
      <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 12 }}>Quick Actions</Text>
      <View style={{ gap: 10 }}>
        {[
          { icon: "checkmark-circle", label: "Mark Attendance", sub: "Record today's class attendance", color: "#10B981", tab: "attendance" },
          { icon: "people", label: "View Students", sub: "Browse your students by class", color: colors.primary, tab: "students" },
        ].map((a) => (
          <View key={a.label} style={[actionCard.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[actionCard.icon, { backgroundColor: a.color + "15" }]}>
              <Ionicons name={a.icon as any} size={24} color={a.color} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[actionCard.title, { color: colors.foreground }]}>{a.label}</Text>
              <Text style={[actionCard.sub, { color: colors.mutedForeground }]}>{a.sub}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const roleBadge = StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1 },
  text: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});

const actionCard = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 16, borderWidth: 1 },
  icon: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  sub: { fontSize: 12, fontFamily: "Inter_400Regular" },
});
