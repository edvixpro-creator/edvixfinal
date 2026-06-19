import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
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

const G = "#7C3AED";
const G2 = "#6D28D9";

interface Summary {
  activeStudents?: number;
  activeStaff?: number;
  classes?: number;
  todayAttendanceRate?: number;
}

interface Circular {
  id: string;
  title: string;
  createdAt?: string;
  category?: string;
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const QUICK_ACTIONS = [
  { icon: "checkmark-circle", label: "Mark\nAttendance", color: G, route: "/(teacher)/attendance" },
  { icon: "book-outline", label: "Homework", color: "#A855F7", route: "/(teacher)/homework" },
  { icon: "document-text-outline", label: "Daily\nDiary", color: "#F59E0B", route: null },
  { icon: "bar-chart-outline", label: "Enter\nMarks", color: "#EF4444", route: null },
  { icon: "trending-up-outline", label: "Performance", color: "#3B82F6", route: null },
  { icon: "people-outline", label: "Students", color: "#7C3AED", route: "/(teacher)/students" },
];

export default function TeacherDashboard() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  const { data: summary, isLoading, refetch, isRefetching } = useQuery<Summary>({
    queryKey: ["school-summary"],
    queryFn: () => apiGet("/school/summary"),
  });

  const { data: circulars = [] } = useQuery<Circular[]>({
    queryKey: ["circulars"],
    queryFn: () => apiGet("/circulars"),
    retry: false,
  });

  const attPct = summary?.todayAttendanceRate != null
    ? `${Math.round(summary.todayAttendanceRate)}%`
    : "—";

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: botPad }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={G} />}
    >
      {/* Hero Header */}
      <View style={[hero.wrap, { paddingTop: topPad + 20 }]}>
        <View style={hero.inner}>
          <Text style={hero.date}>{today}</Text>
          <Text style={hero.title}>{greeting()}, {user?.firstName || "Teacher"} 👋</Text>
          <View style={hero.badge}>
            <Ionicons name="book" size={12} color="#FFF" />
            <Text style={hero.badgeText}>Teacher Portal</Text>
          </View>
        </View>
      </View>

      <View style={{ paddingHorizontal: 20 }}>
        {/* Stats */}
        <Text style={[sec.label, { color: colors.mutedForeground }]}>OVERVIEW</Text>
        {isLoading ? (
          <ActivityIndicator color={G} style={{ marginVertical: 24 }} />
        ) : (
          <View style={{ flexDirection: "row", gap: 10, marginBottom: 28 }}>
            <StatCard icon="business" label="Classes" value={summary?.classes ?? "—"} color={G} bg={colors.card} border={colors.border} fg={colors.foreground} muted={colors.mutedForeground} />
            <StatCard icon="people" label="Students" value={summary?.activeStudents ?? "—"} color="#3B82F6" bg={colors.card} border={colors.border} fg={colors.foreground} muted={colors.mutedForeground} />
            <StatCard icon="checkmark-circle" label="Attendance" value={attPct} color="#F59E0B" bg={colors.card} border={colors.border} fg={colors.foreground} muted={colors.mutedForeground} />
          </View>
        )}

        {/* Quick Actions */}
        <Text style={[sec.label, { color: colors.mutedForeground }]}>QUICK ACTIONS</Text>
        <View style={qa.grid}>
          {QUICK_ACTIONS.map((a) => (
            <Pressable
              key={a.label}
              onPress={() => a.route && router.navigate(a.route as any)}
              style={({ pressed }) => [qa.btn, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.75 : 1 }]}
            >
              <View style={[qa.iconWrap, { backgroundColor: a.color + "18" }]}>
                <Ionicons name={a.icon as any} size={26} color={a.color} />
              </View>
              <Text style={[qa.btnLabel, { color: colors.foreground }]}>{a.label}</Text>
            </Pressable>
          ))}
        </View>

        {/* Today's Overview Cards */}
        <Text style={[sec.label, { color: colors.mutedForeground, marginTop: 28 }]}>TODAY'S STATUS</Text>
        <View style={{ gap: 10, marginBottom: 28 }}>
          <OverviewCard
            icon="checkmark-done-circle"
            iconColor={G}
            title="Attendance"
            subtitle="Tap to mark today's attendance"
            action="Mark Now"
            onAction={() => router.navigate("/(teacher)/attendance")}
            bg={colors.card}
            border={colors.border}
            fg={colors.foreground}
            muted={colors.mutedForeground}
          />
          <OverviewCard
            icon="book"
            iconColor="#8B5CF6"
            title="Homework"
            subtitle="Assign or review homework"
            action="Open"
            onAction={() => router.navigate("/(teacher)/homework")}
            bg={colors.card}
            border={colors.border}
            fg={colors.foreground}
            muted={colors.mutedForeground}
          />
        </View>

        {/* Recent Notifications */}
        {circulars.length > 0 && (
          <>
            <Text style={[sec.label, { color: colors.mutedForeground }]}>RECENT NOTIFICATIONS</Text>
            <View style={{ gap: 8, marginBottom: 24 }}>
              {circulars.slice(0, 4).map((c) => (
                <View key={c.id} style={[notif.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={[notif.dot, { backgroundColor: G }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={[notif.title, { color: colors.foreground }]} numberOfLines={1}>{c.title}</Text>
                    {c.createdAt && (
                      <Text style={[notif.date, { color: colors.mutedForeground }]}>
                        {new Date(c.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </Text>
                    )}
                  </View>
                  <Ionicons name="chevron-forward" size={14} color={colors.mutedForeground} />
                </View>
              ))}
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

function StatCard({ icon, label, value, color, bg, border, fg, muted }: any) {
  return (
    <View style={[stat.card, { backgroundColor: bg, borderColor: border }]}>
      <View style={[stat.iconWrap, { backgroundColor: color + "18" }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={[stat.value, { color: fg }]}>{value}</Text>
      <Text style={[stat.label, { color: muted }]}>{label}</Text>
    </View>
  );
}

function OverviewCard({ icon, iconColor, title, subtitle, action, onAction, bg, border, fg, muted }: any) {
  return (
    <View style={[ov.card, { backgroundColor: bg, borderColor: border }]}>
      <View style={[ov.iconWrap, { backgroundColor: iconColor + "15" }]}>
        <Ionicons name={icon} size={24} color={iconColor} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[ov.title, { color: fg }]}>{title}</Text>
        <Text style={[ov.sub, { color: muted }]}>{subtitle}</Text>
      </View>
      <Pressable
        onPress={onAction}
        style={({ pressed }) => [ov.btn, { backgroundColor: iconColor, opacity: pressed ? 0.8 : 1 }]}
      >
        <Text style={ov.btnText}>{action}</Text>
      </Pressable>
    </View>
  );
}

const hero = StyleSheet.create({
  wrap: { backgroundColor: G, paddingHorizontal: 20, paddingBottom: 28, marginBottom: 20 },
  inner: { gap: 6 },
  date: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#A7F3D0" },
  title: { fontSize: 24, fontFamily: "Inter_700Bold", color: "#FFF" },
  badge: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", backgroundColor: "#FFFFFF25", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, marginTop: 4 },
  badgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#FFF" },
});

const sec = StyleSheet.create({
  label: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1, marginBottom: 12 },
});

const stat = StyleSheet.create({
  card: { flex: 1, borderRadius: 16, borderWidth: 1, padding: 14, alignItems: "center", gap: 6 },
  iconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  value: { fontSize: 22, fontFamily: "Inter_700Bold" },
  label: { fontSize: 11, fontFamily: "Inter_500Medium", textAlign: "center" },
});

const qa = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 8 },
  btn: { width: "30.5%", borderRadius: 16, borderWidth: 1, padding: 14, alignItems: "center", gap: 8 },
  iconWrap: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  btnLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", textAlign: "center" },
});

const ov = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16, borderRadius: 16, borderWidth: 1 },
  iconWrap: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  sub: { fontSize: 12, fontFamily: "Inter_400Regular" },
  btn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  btnText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#FFF" },
});

const notif = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 14, borderWidth: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  title: { fontSize: 13, fontFamily: "Inter_500Medium" },
  date: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
});
