import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useMemo } from "react";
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

const A = "#F59E0B";
const A2 = "#D97706";

interface AttRecord { date: string; status: string; className?: string }
interface GradeItem { subjectName: string; examName: string; marks: number; maxMarks: number; grade?: string }
interface Circular { id: string; title: string; createdAt?: string }

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const QUICK_ACTIONS = [
  { icon: "calendar", label: "Attendance", color: "#10B981", route: "/(student)/attendance" },
  { icon: "bar-chart", label: "Academics", color: "#8B5CF6", route: "/(student)/academics" },
  { icon: "time", label: "Timetable", color: "#3B82F6", route: "/(student)/timetable" },
  { icon: "newspaper", label: "Notices", color: A, route: null },
];

export default function StudentDashboard() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  const { data: attRecords = [], isLoading: attLoading, refetch, isRefetching } = useQuery<AttRecord[]>({
    queryKey: ["student-att"],
    queryFn: () => apiGet("/student/attendance"),
    retry: false,
  });

  const { data: grades = [], isLoading: gradesLoading } = useQuery<GradeItem[]>({
    queryKey: ["student-grades"],
    queryFn: () => apiGet("/student/grades"),
    retry: false,
  });

  const { data: circulars = [] } = useQuery<Circular[]>({
    queryKey: ["circulars"],
    queryFn: () => apiGet("/circulars"),
    retry: false,
  });

  const now = new Date();
  const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const monthStats = useMemo(() => {
    const month = attRecords.filter((r) => r.date.startsWith(monthPrefix));
    const present = month.filter((r) => r.status === "present").length;
    const absent = month.filter((r) => r.status === "absent").length;
    const late = month.filter((r) => r.status === "late").length;
    const leave = month.filter((r) => r.status === "leave").length;
    const total = present + absent + late;
    const pct = total > 0 ? Math.round((present / total) * 100) : null;
    return { present, absent, late, leave, total, pct };
  }, [attRecords, monthPrefix]);

  const overallStats = useMemo(() => {
    const present = attRecords.filter((r) => r.status === "present").length;
    const total = attRecords.filter((r) => r.status !== "leave").length;
    const pct = total > 0 ? Math.round((present / total) * 100) : null;
    return { pct };
  }, [attRecords]);

  const avgGrade = useMemo(() => {
    if (grades.length === 0) return null;
    const avg = grades.reduce((s, g) => s + (g.maxMarks > 0 ? (g.marks / g.maxMarks) * 100 : 0), 0) / grades.length;
    return Math.round(avg);
  }, [grades]);

  const attColor = monthStats.pct === null ? "#6B7280" : monthStats.pct >= 75 ? "#10B981" : "#EF4444";

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: botPad }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={A} />}
    >
      {/* Hero */}
      <View style={[hero.wrap, { paddingTop: topPad + 20 }]}>
        <Text style={hero.date}>{today}</Text>
        <Text style={hero.title}>{greeting()}, {user?.firstName || "Student"} 🎓</Text>
        <View style={hero.badge}>
          <Ionicons name="school" size={12} color="#FFF" />
          <Text style={hero.badgeText}>Student Portal</Text>
        </View>
      </View>

      <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
        {/* Attendance ring */}
        {attLoading ? (
          <ActivityIndicator color={A} style={{ marginBottom: 24 }} />
        ) : (
          <View style={[attCard.card, { backgroundColor: colors.card, borderColor: colors.border, marginBottom: 24 }]}>
            <View style={{ flex: 1 }}>
              <Text style={[attCard.section, { color: colors.mutedForeground }]}>THIS MONTH</Text>
              <Text style={[attCard.pct, { color: attColor }]}>
                {monthStats.pct !== null ? `${monthStats.pct}%` : "—"}
              </Text>
              <Text style={[attCard.label, { color: colors.foreground }]}>Attendance Rate</Text>
              <View style={{ flexDirection: "row", gap: 12, marginTop: 8 }}>
                <Text style={[attCard.stat, { color: "#10B981" }]}>● {monthStats.present} Present</Text>
                <Text style={[attCard.stat, { color: "#EF4444" }]}>● {monthStats.absent} Absent</Text>
              </View>
              {monthStats.pct !== null && monthStats.pct < 75 && (
                <View style={[attCard.warn, { backgroundColor: "#EF444415" }]}>
                  <Ionicons name="warning" size={12} color="#EF4444" />
                  <Text style={[attCard.warnText, { color: "#EF4444" }]}>Below 75% threshold</Text>
                </View>
              )}
            </View>
            <View style={[attCard.ring, { borderColor: attColor }]}>
              <View style={[attCard.ringInner, { backgroundColor: colors.background }]}>
                <Text style={[attCard.ringPct, { color: attColor }]}>{monthStats.pct ?? "—"}</Text>
                <Text style={[attCard.ringLabel, { color: colors.mutedForeground }]}>%</Text>
              </View>
            </View>
          </View>
        )}

        {/* KPI cards */}
        <Text style={[sec.label, { color: colors.mutedForeground }]}>OVERVIEW</Text>
        <View style={{ flexDirection: "row", gap: 10, marginBottom: 24 }}>
          <KpiCard
            icon="checkmark-circle"
            label="Overall Att."
            value={overallStats.pct !== null ? `${overallStats.pct}%` : "—"}
            color={overallStats.pct === null ? "#6B7280" : overallStats.pct >= 75 ? "#10B981" : "#EF4444"}
            colors={colors}
          />
          <KpiCard
            icon="trophy"
            label="Avg Grade"
            value={avgGrade !== null ? `${avgGrade}%` : "—"}
            color={avgGrade === null ? "#6B7280" : avgGrade >= 75 ? "#10B981" : avgGrade >= 50 ? "#F59E0B" : "#EF4444"}
            colors={colors}
          />
          <KpiCard
            icon="book"
            label="Subjects"
            value={grades.length > 0 ? `${grades.length}` : "—"}
            color={A}
            colors={colors}
          />
        </View>

        {/* Quick actions */}
        <Text style={[sec.label, { color: colors.mutedForeground }]}>QUICK ACCESS</Text>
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
              <Text style={[qa.label, { color: colors.foreground }]}>{a.label}</Text>
            </Pressable>
          ))}
        </View>

        {/* Recent grades preview */}
        {grades.length > 0 && (
          <>
            <Text style={[sec.label, { color: colors.mutedForeground, marginTop: 24 }]}>RECENT RESULTS</Text>
            <View style={{ gap: 8, marginBottom: 24 }}>
              {grades.slice(0, 3).map((g, i) => {
                const pct = g.maxMarks > 0 ? Math.round((g.marks / g.maxMarks) * 100) : 0;
                const color = pct >= 75 ? "#10B981" : pct >= 50 ? "#F59E0B" : "#EF4444";
                return (
                  <View key={i} style={[gradeRow.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[gradeRow.subject, { color: colors.foreground }]}>{g.subjectName}</Text>
                      <Text style={[gradeRow.exam, { color: colors.mutedForeground }]}>{g.examName}</Text>
                    </View>
                    <Text style={[gradeRow.marks, { color: colors.mutedForeground }]}>{g.marks}/{g.maxMarks}</Text>
                    <View style={[gradeRow.badge, { backgroundColor: color + "18" }]}>
                      <Text style={[gradeRow.grade, { color }]}>{g.grade ?? `${pct}%`}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}

        {/* Notices */}
        {circulars.length > 0 && (
          <>
            <Text style={[sec.label, { color: colors.mutedForeground }]}>SCHOOL NOTICES</Text>
            <View style={{ gap: 8, marginBottom: 24 }}>
              {circulars.slice(0, 3).map((c) => (
                <View key={c.id} style={[notice.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={[notice.dot, { backgroundColor: A }]} />
                  <Text style={[notice.text, { color: colors.foreground }]} numberOfLines={1}>{c.title}</Text>
                  {c.createdAt && (
                    <Text style={[notice.date, { color: colors.mutedForeground }]}>
                      {new Date(c.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

function KpiCard({ icon, label, value, color, colors }: any) {
  return (
    <View style={[kpi.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[kpi.icon, { backgroundColor: color + "18" }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={[kpi.value, { color: colors.foreground }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={[kpi.label, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const hero = StyleSheet.create({
  wrap: { backgroundColor: A, paddingHorizontal: 20, paddingBottom: 28, gap: 6 },
  date: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#FEF3C7" },
  title: { fontSize: 24, fontFamily: "Inter_700Bold", color: "#FFF" },
  badge: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", backgroundColor: "#FFFFFF25", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, marginTop: 4 },
  badgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#FFF" },
});

const attCard = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 16, padding: 20, borderRadius: 20, borderWidth: 1 },
  section: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 1, marginBottom: 4 },
  pct: { fontSize: 40, fontFamily: "Inter_700Bold" },
  label: { fontSize: 13, fontFamily: "Inter_500Medium" },
  stat: { fontSize: 11, fontFamily: "Inter_500Medium" },
  warn: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, marginTop: 8, alignSelf: "flex-start" },
  warnText: { fontSize: 11, fontFamily: "Inter_500Medium" },
  ring: { width: 76, height: 76, borderRadius: 38, borderWidth: 6, alignItems: "center", justifyContent: "center", flexShrink: 0 },
  ringInner: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center" },
  ringPct: { fontSize: 20, fontFamily: "Inter_700Bold", lineHeight: 24 },
  ringLabel: { fontSize: 10, fontFamily: "Inter_400Regular" },
});

const sec = StyleSheet.create({
  label: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1, marginBottom: 12 },
});

const kpi = StyleSheet.create({
  card: { flex: 1, borderRadius: 16, borderWidth: 1, padding: 14, alignItems: "center", gap: 6 },
  icon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  value: { fontSize: 18, fontFamily: "Inter_700Bold" },
  label: { fontSize: 11, fontFamily: "Inter_500Medium", textAlign: "center" },
});

const qa = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 8 },
  btn: { width: "47%", borderRadius: 16, borderWidth: 1, padding: 16, alignItems: "center", gap: 8 },
  iconWrap: { width: 50, height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});

const gradeRow = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
  subject: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  exam: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
  marks: { fontSize: 12, fontFamily: "Inter_500Medium" },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  grade: { fontSize: 13, fontFamily: "Inter_700Bold" },
});

const notice = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 14, borderWidth: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  text: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium" },
  date: { fontSize: 11, fontFamily: "Inter_400Regular" },
});
