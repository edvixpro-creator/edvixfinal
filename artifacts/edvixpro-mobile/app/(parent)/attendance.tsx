import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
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
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];

interface AttRecord { date: string; status: string }

const STATUS_COLOR: Record<string, string> = {
  present: "#10B981",
  absent: "#EF4444",
  late: "#F59E0B",
  leave: "#6366F1",
};

export default function ParentAttendance() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { activeChild } = useChild();

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());

  const { data: records = [], isLoading } = useQuery<AttRecord[]>({
    queryKey: ["att-records", activeChild?.id, year],
    queryFn: () => apiGet(`/attendance/student/${activeChild!.id}?year=${year}`),
    enabled: !!activeChild?.id,
    retry: false,
  });

  const monthRecords = useMemo(() => {
    const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    const map: Record<number, string> = {};
    records.filter((r) => r.date.startsWith(prefix)).forEach((r) => {
      const day = parseInt(r.date.split("-")[2], 10);
      map[day] = r.status;
    });
    return map;
  }, [records, year, month]);

  const stats = useMemo(() => {
    const vals = Object.values(monthRecords);
    const present = vals.filter((s) => s === "present").length;
    const absent = vals.filter((s) => s === "absent").length;
    const late = vals.filter((s) => s === "late").length;
    const leave = vals.filter((s) => s === "leave").length;
    const total = present + absent + late;
    const pct = total > 0 ? Math.round((present / total) * 100) : 0;
    return { present, absent, late, leave, pct, total };
  }, [monthRecords]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [year, month]);

  const prevMonth = () => {
    if (month === 0) { setMonth(11); setYear((y) => y - 1); }
    else setMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (month === 11) { setMonth(0); setYear((y) => y + 1); }
    else setMonth((m) => m + 1);
  };

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[hdr.wrap, { paddingTop: topPad + 16, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={[hdr.title, { color: colors.foreground }]}>Attendance</Text>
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
          <Ionicons name="people-outline" size={48} color={colors.mutedForeground} />
          <Text style={{ fontSize: 15, fontFamily: "Inter_500Medium", color: colors.mutedForeground }}>Select a child to view attendance</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: botPad }} showsVerticalScrollIndicator={false}>
          {/* Stats strip */}
          <View style={{ flexDirection: "row", padding: 14, gap: 8 }}>
            {[
              { label: "Present", count: stats.present, color: "#10B981" },
              { label: "Absent", count: stats.absent, color: "#EF4444" },
              { label: "Late", count: stats.late, color: "#F59E0B" },
              { label: "Leave", count: stats.leave, color: "#6366F1" },
              { label: "Rate", count: `${stats.pct}%`, color: stats.pct >= 75 ? "#10B981" : "#EF4444" },
            ].map((s) => (
              <View key={s.label} style={[statCard.wrap, { flex: 1, backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[statCard.val, { color: s.color }]}>{s.count}</Text>
                <Text style={[statCard.lbl, { color: colors.mutedForeground }]}>{s.label}</Text>
              </View>
            ))}
          </View>

          {/* Month navigation */}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, marginBottom: 10 }}>
            <Pressable onPress={prevMonth} style={nav.btn}>
              <Ionicons name="chevron-back" size={20} color={P} />
            </Pressable>
            <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: colors.foreground }}>
              {MONTH_NAMES[month]} {year}
            </Text>
            <Pressable onPress={nextMonth} style={nav.btn}>
              <Ionicons name="chevron-forward" size={20} color={P} />
            </Pressable>
          </View>

          {/* Calendar */}
          <View style={[cal.wrap, { marginHorizontal: 14, backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={cal.dayRow}>
              {DAYS.map((d) => <Text key={d} style={[cal.dayLabel, { color: colors.mutedForeground }]}>{d}</Text>)}
            </View>
            {isLoading ? (
              <ActivityIndicator color={P} style={{ marginVertical: 32 }} />
            ) : (
              <View style={cal.grid}>
                {calendarCells.map((day, i) => {
                  const status = day ? monthRecords[day] : null;
                  const bg = status ? (STATUS_COLOR[status] ?? "transparent") : "transparent";
                  const isToday = day === now.getDate() && month === now.getMonth() && year === now.getFullYear();
                  return (
                    <View key={i} style={cal.cell}>
                      {day ? (
                        <View style={[cal.circle, {
                          backgroundColor: bg,
                          borderWidth: isToday && !status ? 2 : 0,
                          borderColor: P,
                        }]}>
                          <Text style={[cal.num, {
                            color: status ? "#FFF" : isToday ? P : colors.foreground,
                            fontFamily: isToday ? "Inter_700Bold" : "Inter_400Regular",
                          }]}>{day}</Text>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            )}
            {/* Legend */}
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 12, paddingBottom: 14, paddingTop: 4 }}>
              {Object.entries(STATUS_COLOR).map(([status, color]) => (
                <View key={status} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
                  <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textTransform: "capitalize" }}>{status}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Progress bar */}
          <View style={{ marginHorizontal: 14, marginTop: 14 }}>
            <View style={[prog.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 10 }}>
                <Text style={[prog.title, { color: colors.foreground }]}>Monthly Attendance Rate</Text>
                <Text style={[prog.pct, { color: stats.pct >= 75 ? "#10B981" : "#EF4444" }]}>{stats.pct}%</Text>
              </View>
              <View style={[prog.bar, { backgroundColor: colors.border }]}>
                <View style={[prog.fill, { width: `${stats.pct}%` as any, backgroundColor: stats.pct >= 75 ? "#10B981" : "#EF4444" }]} />
              </View>
              <Text style={[prog.note, { color: colors.mutedForeground, marginTop: 8 }]}>
                {stats.pct >= 75 ? "✓ Above minimum attendance requirement" : "⚠ Below 75% — attendance improvement needed"}
              </Text>
            </View>
          </View>
        </ScrollView>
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

const statCard = StyleSheet.create({
  wrap: { borderRadius: 12, borderWidth: 1, padding: 10, alignItems: "center" },
  val: { fontSize: 16, fontFamily: "Inter_700Bold" },
  lbl: { fontSize: 9, fontFamily: "Inter_500Medium", marginTop: 2, textAlign: "center" },
});

const nav = StyleSheet.create({
  btn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
});

const cal = StyleSheet.create({
  wrap: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  dayRow: { flexDirection: "row", paddingHorizontal: 6, paddingVertical: 10, borderBottomWidth: 1 },
  dayLabel: { flex: 1, textAlign: "center", fontSize: 11, fontFamily: "Inter_600SemiBold" },
  grid: { flexDirection: "row", flexWrap: "wrap", padding: 6 },
  cell: { width: `${100 / 7}%`, alignItems: "center", paddingVertical: 3 },
  circle: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  num: { fontSize: 13 },
});

const prog = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 16 },
  title: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  pct: { fontSize: 16, fontFamily: "Inter_700Bold" },
  bar: { height: 8, borderRadius: 4, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4 },
  note: { fontSize: 12, fontFamily: "Inter_400Regular" },
});
