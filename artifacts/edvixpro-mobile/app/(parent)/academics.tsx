import { Ionicons } from "@expo/vector-icons";
import React from "react";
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
import { useChild } from "@/contexts/ChildContext";
import { useColors } from "@/hooks/useColors";
import { ChildSwitcher } from "@/components/ChildSwitcher";
import { apiGet } from "@/utils/api";

const P = "#8B5CF6";

interface ExamResult {
  id: string;
  examName?: string;
  subjectName?: string;
  marksObtained?: number;
  totalMarks?: number;
  grade?: string;
  percentage?: number;
  term?: string;
  remarks?: string;
}

function gradeColor(grade?: string, pct?: number): string {
  const p = pct ?? 0;
  if (p >= 90) return "#10B981";
  if (p >= 75) return "#3B82F6";
  if (p >= 60) return "#F59E0B";
  if (p >= 50) return "#F97316";
  return "#EF4444";
}

function gradeLabel(pct?: number): string {
  const p = pct ?? 0;
  if (p >= 90) return "Excellent";
  if (p >= 75) return "Good";
  if (p >= 60) return "Average";
  if (p >= 50) return "Below Average";
  return "Poor";
}

export default function ParentAcademics() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { activeChild } = useChild();

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;

  const { data: results = [], isLoading, refetch, isRefetching } = useQuery<ExamResult[]>({
    queryKey: ["exam-results", activeChild?.id],
    queryFn: () => apiGet(`/exam-results?studentId=${activeChild!.id}`),
    enabled: !!activeChild?.id,
    retry: false,
  });

  const avgPct = results.length > 0
    ? Math.round(results.reduce((s, r) => s + (r.percentage ?? 0), 0) / results.length)
    : null;

  const bestSubject = results.length > 0
    ? results.reduce((best, r) => (r.percentage ?? 0) > (best.percentage ?? 0) ? r : best, results[0])
    : null;

  const weakSubject = results.length > 0
    ? results.reduce((weak, r) => (r.percentage ?? 100) < (weak.percentage ?? 100) ? r : weak, results[0])
    : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[hdr.wrap, { paddingTop: topPad + 16, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={[hdr.title, { color: colors.foreground }]}>Academics</Text>
          {activeChild && (
            <View style={[hdr.badge, { backgroundColor: P + "15" }]}>
              <Text style={[hdr.badgeText, { color: P }]}>{activeChild.firstName}</Text>
            </View>
          )}
        </View>
      </View>

      <ChildSwitcher />

      {!activeChild ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 10 }}>
          <Ionicons name="school-outline" size={48} color={colors.mutedForeground} />
          <Text style={{ fontSize: 15, fontFamily: "Inter_500Medium", color: colors.mutedForeground }}>Select a child to view academics</Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(r) => r.id}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={P} />}
          contentContainerStyle={{ padding: 16, paddingBottom: botPad, gap: 10 }}
          ListHeaderComponent={
            <>
              {/* Overall performance card */}
              {avgPct !== null && (
                <View style={[perf.card, { backgroundColor: P }]}>
                  <Text style={perf.heading}>Overall Performance</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 20 }}>
                    <View style={perf.circle}>
                      <Text style={perf.pctBig}>{avgPct}%</Text>
                      <Text style={perf.pctLabel}>Average</Text>
                    </View>
                    <View style={{ flex: 1, gap: 8 }}>
                      {bestSubject && (
                        <View style={perf.row}>
                          <Ionicons name="trending-up" size={14} color="#A7F3D0" />
                          <Text style={perf.rowText}>Best: {bestSubject.subjectName ?? "—"} ({bestSubject.percentage ?? 0}%)</Text>
                        </View>
                      )}
                      {weakSubject && weakSubject.id !== bestSubject?.id && (
                        <View style={perf.row}>
                          <Ionicons name="trending-down" size={14} color="#FCA5A5" />
                          <Text style={perf.rowText}>Needs Work: {weakSubject.subjectName ?? "—"} ({weakSubject.percentage ?? 0}%)</Text>
                        </View>
                      )}
                      <View style={perf.row}>
                        <Ionicons name="school" size={14} color="#DDD6FE" />
                        <Text style={perf.rowText}>{results.length} subject{results.length !== 1 ? "s" : ""} · {gradeLabel(avgPct)}</Text>
                      </View>
                    </View>
                  </View>
                </View>
              )}

              <Text style={{ fontSize: 14, fontFamily: "Inter_700Bold", color: colors.foreground, marginTop: 4 }}>
                Results ({results.length})
              </Text>
            </>
          }
          ListEmptyComponent={
            isLoading ? (
              <ActivityIndicator color={P} style={{ marginTop: 40 }} />
            ) : (
              <View style={{ alignItems: "center", padding: 48, gap: 10 }}>
                <View style={{ width: 64, height: 64, borderRadius: 18, backgroundColor: P + "15", alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name="school-outline" size={32} color={P} />
                </View>
                <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>No Results Yet</Text>
                <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" }}>
                  Exam results will appear here once published by the school.
                </Text>
              </View>
            )
          }
          renderItem={({ item }) => {
            const pct = item.percentage ?? (item.totalMarks ? Math.round(((item.marksObtained ?? 0) / item.totalMarks) * 100) : 0);
            const color = gradeColor(item.grade, pct);
            return (
              <View style={[res.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
                  <View style={[res.iconWrap, { backgroundColor: color + "18" }]}>
                    <Ionicons name="book" size={18} color={color} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[res.subject, { color: colors.foreground }]}>{item.subjectName ?? "Subject"}</Text>
                    {item.examName && <Text style={[res.exam, { color: colors.mutedForeground }]}>{item.examName}</Text>}
                    {item.term && <Text style={[res.exam, { color: colors.mutedForeground }]}>{item.term}</Text>}
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    <View style={[res.gradeBadge, { backgroundColor: color + "18" }]}>
                      <Text style={[res.gradeText, { color }]}>{item.grade ?? `${pct}%`}</Text>
                    </View>
                    <Text style={[res.marks, { color: colors.mutedForeground }]}>
                      {item.marksObtained ?? "—"} / {item.totalMarks ?? "—"}
                    </Text>
                  </View>
                </View>
                {/* Progress bar */}
                <View style={[res.barBg, { backgroundColor: colors.border, marginTop: 10 }]}>
                  <View style={[res.barFill, { width: `${Math.min(pct, 100)}%` as any, backgroundColor: color }]} />
                </View>
                {item.remarks && (
                  <Text style={[res.remarks, { color: colors.mutedForeground }]} numberOfLines={2}>{item.remarks}</Text>
                )}
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const hdr = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1 },
  title: { fontSize: 24, fontFamily: "Inter_700Bold" },
  badge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  badgeText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});

const perf = StyleSheet.create({
  card: { borderRadius: 16, padding: 18, marginBottom: 8 },
  heading: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#DDD6FE", marginBottom: 14 },
  circle: { width: 80, height: 80, borderRadius: 40, backgroundColor: "#FFFFFF20", alignItems: "center", justifyContent: "center" },
  pctBig: { fontSize: 22, fontFamily: "Inter_700Bold", color: "#FFF" },
  pctLabel: { fontSize: 10, fontFamily: "Inter_400Regular", color: "#FFFFFFBB" },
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
  barBg: { height: 5, borderRadius: 3, overflow: "hidden" },
  barFill: { height: 5, borderRadius: 3 },
  remarks: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 8, fontStyle: "italic" },
});
