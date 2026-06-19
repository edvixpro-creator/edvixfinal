import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function generateCalendar(year: number, month: number, presentDays: Set<number>, absentDays: Set<number>) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  return cells;
}

export default function ParentAttendance() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const now = new Date();

  // Demo: mark some days present/absent for display
  const presentDays = new Set([1,2,3,4,7,8,9,10,11,14,15,16,17,18]);
  const absentDays = new Set([5,12]);
  const leaveDays = new Set([6,13]);

  const cells = generateCalendar(now.getFullYear(), now.getMonth(), presentDays, absentDays);
  const total = presentDays.size + absentDays.size + leaveDays.size;
  const pct = total > 0 ? Math.round((presentDays.size / total) * 100) : 0;

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: botPad }}>
      <View style={[hdr.wrap, { paddingTop: topPad + 16, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[hdr.title, { color: colors.foreground }]}>Attendance</Text>
        <Text style={[hdr.sub, { color: colors.mutedForeground }]}>{MONTHS[now.getMonth()]} {now.getFullYear()}</Text>
      </View>

      {/* Summary strip */}
      <View style={{ flexDirection: "row", padding: 16, gap: 10 }}>
        {[
          { label: "Present", count: presentDays.size, color: "#10B981" },
          { label: "Absent", count: absentDays.size, color: "#EF4444" },
          { label: "Leave", count: leaveDays.size, color: "#F59E0B" },
          { label: "Attendance", count: `${pct}%`, color: pct >= 75 ? "#10B981" : "#EF4444" },
        ].map((s) => (
          <View key={s.label} style={[summary.card, { flex: 1, backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[summary.val, { color: s.color }]}>{s.count}</Text>
            <Text style={[summary.lbl, { color: colors.mutedForeground }]}>{s.label}</Text>
          </View>
        ))}
      </View>

      {/* Calendar */}
      <View style={[cal.wrap, { marginHorizontal: 16, backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={cal.dayRow}>
          {DAYS.map((d) => <Text key={d} style={[cal.dayLabel, { color: colors.mutedForeground }]}>{d}</Text>)}
        </View>
        <View style={cal.grid}>
          {cells.map((day, i) => {
            const isPresent = day && presentDays.has(day);
            const isAbsent = day && absentDays.has(day);
            const isLeave = day && leaveDays.has(day);
            const isToday = day === now.getDate();
            const bg = isPresent ? "#10B981" : isAbsent ? "#EF4444" : isLeave ? "#F59E0B" : "transparent";
            return (
              <View key={i} style={cal.cell}>
                {day ? (
                  <View style={[cal.dayCircle, { backgroundColor: bg, borderWidth: isToday && bg === "transparent" ? 2 : 0, borderColor: colors.primary }]}>
                    <Text style={[cal.dayNum, { color: bg !== "transparent" ? "#FFF" : isToday ? colors.primary : colors.foreground, fontFamily: isToday ? "Inter_700Bold" : "Inter_400Regular" }]}>{day}</Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        {/* Legend */}
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 16, paddingBottom: 16 }}>
          {[["#10B981","Present"],["#EF4444","Absent"],["#F59E0B","Leave"]].map(([color,label]) => (
            <View key={label} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
              <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>{label}</Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const hdr = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1 },
  title: { fontSize: 24, fontFamily: "Inter_700Bold" },
  sub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
});

const summary = StyleSheet.create({
  card: { borderRadius: 12, borderWidth: 1, padding: 12, alignItems: "center" },
  val: { fontSize: 18, fontFamily: "Inter_700Bold" },
  lbl: { fontSize: 10, fontFamily: "Inter_500Medium", marginTop: 2, textAlign: "center" },
});

const cal = StyleSheet.create({
  wrap: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  dayRow: { flexDirection: "row", paddingHorizontal: 8, paddingVertical: 10, borderBottomWidth: 1 },
  dayLabel: { flex: 1, textAlign: "center", fontSize: 12, fontFamily: "Inter_600SemiBold" },
  grid: { flexDirection: "row", flexWrap: "wrap", padding: 8 },
  cell: { width: `${100 / 7}%`, alignItems: "center", paddingVertical: 4 },
  dayCircle: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  dayNum: { fontSize: 13 },
});
