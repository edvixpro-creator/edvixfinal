import { Ionicons } from "@expo/vector-icons";
import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { apiGet } from "@/utils/api";

const A = "#F59E0B";

interface GradeItem {
  subjectName: string;
  examName: string;
  marks: number;
  maxMarks: number;
  grade?: string;
}

function gradeColor(pct: number): string {
  if (pct >= 90) return "#10B981";
  if (pct >= 75) return "#3B82F6";
  if (pct >= 60) return "#F59E0B";
  if (pct >= 50) return "#F97316";
  return "#EF4444";
}

function gradeLabel(pct: number): string {
  if (pct >= 90) return "Excellent";
  if (pct >= 75) return "Good";
  if (pct >= 60) return "Average";
  if (pct >= 50) return "Below Average";
  return "Poor";
}

export default function StudentAcademics() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;

  const { data: grades = [], isLoading, refetch, isRefetching } = useQuery<GradeItem[]>({
    queryKey: ["student-grades"],
    queryFn: () => apiGet("/student/grades"),
    retry: false,
  });

  const stats = useMemo(() => {
    if (grades.length === 0) return null;
    const pcts = grades.map((g) => (g.maxMarks > 0 ? (g.marks / g.maxMarks) * 100 : 0));
    const avg = Math.round(pcts.reduce((s, p) => s + p, 0) / pcts.length);
    const best = grades.reduce((b, g) => {
      const bp = b.maxMarks > 0 ? (b.marks / b.maxMarks) * 100 : 0;
      const gp = g.maxMarks > 0 ? (g.marks / g.maxMarks) * 100 : 0;
      return gp > bp ? g : b;
    }, grades[0]);
    const weak = grades.reduce((w, g) => {
      const wp = w.maxMarks > 0 ? (w.marks / w.maxMarks) * 100 : 100;
      const gp = g.maxMarks > 0 ? (g.marks / g.maxMarks) * 100 : 100;
      return gp < wp ? g : w;
    }, grades[0]);
    return { avg, best, weak };
  }, [grades]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[hdr.wrap, { paddingTop: topPad + 16, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[hdr.title, { color: colors.foreground }]}>Academics</Text>
        <Text style={[hdr.sub, { color: colors.mutedForeground }]}>Grades & Performance</Text>
      </View>

      <FlatList
        data={grades}
        keyExtractor={(g, i) => `${g.subjectName}-${i}`}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={A} />}
        contentContainerStyle={{ padding: 16, paddingBottom: botPad, gap: 10 }}
        ListHeaderComponent={
          stats ? (
            <>
              {/* Performance banner */}
              <View style={[perf.card, { backgroundColor: A }]}>
                <Text style={perf.heading}>Overall Performance</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 20 }}>
                  <View style={perf.circle}>
                    <Text style={perf.pctBig}>{stats.avg}%</Text>
                    <Text style={perf.pctLabel}>{gradeLabel(stats.avg)}</Text>
                  </View>
                  <View style={{ flex: 1, gap: 8 }}>
                    <View style={perf.row}>
                      <Ionicons name="trending-up" size={14} color="#FEF3C7" />
                      <Text style={perf.rowText} numberOfLines={1}>
                        Best: {stats.best.subjectName} ({Math.round((stats.best.marks / (stats.best.maxMarks || 1)) * 100)}%)
                      </Text>
                    </View>
                    {stats.weak.subjectName !== stats.best.subjectName && (
                      <View style={perf.row}>
                        <Ionicons name="trending-down" size={14} color="#FEF3C7" />
                        <Text style={perf.rowText} numberOfLines={1}>
                          Improve: {stats.weak.subjectName} ({Math.round((stats.weak.marks / (stats.weak.maxMarks || 1)) * 100)}%)
                        </Text>
                      </View>
                    )}
                    <View style={perf.row}>
                      <Ionicons name="book" size={14} color="#FEF3C7" />
                      <Text style={perf.rowText}>{grades.length} subject{grades.length !== 1 ? "s" : ""}</Text>
                    </View>
                  </View>
                </View>
              </View>

              <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: colors.foreground, marginTop: 4 }}>
                Results ({grades.length})
              </Text>
            </>
          ) : null
        }
        ListEmptyComponent={
          isLoading ? (
            <ActivityIndicator color={A} style={{ marginTop: 40 }} />
          ) : (
            <View style={{ alignItems: "center", padding: 48, gap: 10 }}>
              <View style={{ width: 64, height: 64, borderRadius: 18, backgroundColor: A + "18", alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="school-outline" size={32} color={A} />
              </View>
              <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>No Results Available</Text>
              <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" }}>
                Your exam results will appear here once published by your school.
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const pct = item.maxMarks > 0 ? Math.round((item.marks / item.maxMarks) * 100) : 0;
          const color = gradeColor(pct);
          return (
            <View style={[res.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
                <View style={[res.iconWrap, { backgroundColor: color + "18" }]}>
                  <Ionicons name="book" size={18} color={color} />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[res.subject, { color: colors.foreground }]}>{item.subjectName}</Text>
                  <Text style={[res.exam, { color: colors.mutedForeground }]}>{item.examName}</Text>
                </View>
                <View style={{ alignItems: "flex-end", gap: 4 }}>
                  <View style={[res.gradeBadge, { backgroundColor: color + "18" }]}>
                    <Text style={[res.gradeText, { color }]}>{item.grade ?? `${pct}%`}</Text>
                  </View>
                  <Text style={[res.marks, { color: colors.mutedForeground }]}>
                    {item.marks} / {item.maxMarks}
                  </Text>
                </View>
              </View>
              <View style={[res.barBg, { backgroundColor: colors.border, marginTop: 10 }]}>
                <View style={[res.barFill, { width: `${Math.min(pct, 100)}%` as any, backgroundColor: color }]} />
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 6 }}>
                <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>{gradeLabel(pct)}</Text>
                <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color }}>{pct}%</Text>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const hdr = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1 },
  title: { fontSize: 24, fontFamily: "Inter_700Bold" },
  sub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
});

const perf = StyleSheet.create({
  card: { borderRadius: 16, padding: 18, marginBottom: 8 },
  heading: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#FEF3C7", marginBottom: 14 },
  circle: { width: 82, height: 82, borderRadius: 41, backgroundColor: "#FFFFFF22", alignItems: "center", justifyContent: "center" },
  pctBig: { fontSize: 22, fontFamily: "Inter_700Bold", color: "#FFF" },
  pctLabel: { fontSize: 9, fontFamily: "Inter_400Regular", color: "#FFFFFFBB", textAlign: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  rowText: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#FFF", flex: 1 },
});

const res = StyleSheet.create({
  card: { borderRadius: 14, borderWidth: 1, padding: 14 },
  iconWrap: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  subject: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  exam: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  gradeBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  gradeText: { fontSize: 14, fontFamily: "Inter_700Bold" },
  marks: { fontSize: 11, fontFamily: "Inter_400Regular" },
  barBg: { height: 6, borderRadius: 3, overflow: "hidden" },
  barFill: { height: 6, borderRadius: 3 },
});
