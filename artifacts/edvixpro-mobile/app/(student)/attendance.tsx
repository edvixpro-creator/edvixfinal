import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

export default function StudentAttendance() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const now = new Date();

  const presentDays = new Set([1,2,3,4,7,8,9,10,11,14,15,16,17,18,21,22,23,24,25,28,29]);
  const absentDays = new Set([5,12,19]);
  const leaveDays = new Set([6,13]);

  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const total = presentDays.size + absentDays.size;
  const pct = total > 0 ? Math.round((presentDays.size / total) * 100) : 0;

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ paddingBottom: botPad }}>
      <View style={{ paddingTop: topPad + 16, paddingHorizontal: 20, paddingBottom: 16, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <Text style={{ fontSize: 24, fontFamily: "Inter_700Bold", color: colors.foreground }}>Attendance</Text>
        <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 }}>
          {MONTHS[now.getMonth()]} {now.getFullYear()}
        </Text>
      </View>

      {/* Percentage hero */}
      <View style={[hero.card, { backgroundColor: pct >= 75 ? "#10B981" : "#EF4444", margin: 16, borderRadius: 20 }]}>
        <Text style={hero.pct}>{pct}%</Text>
        <Text style={hero.label}>Attendance Rate</Text>
        <View style={hero.row}>
          <View style={hero.stat}><Text style={hero.statVal}>{presentDays.size}</Text><Text style={hero.statLbl}>Present</Text></View>
          <View style={[hero.stat, { borderLeftWidth: 1, borderRightWidth: 1, borderColor: "rgba(255,255,255,0.3)" }]}><Text style={hero.statVal}>{absentDays.size}</Text><Text style={hero.statLbl}>Absent</Text></View>
          <View style={hero.stat}><Text style={hero.statVal}>{leaveDays.size}</Text><Text style={hero.statLbl}>Leave</Text></View>
        </View>
      </View>

      {/* Calendar */}
      <View style={[cal.wrap, { marginHorizontal: 16, backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={cal.dayRow}>
          {DAYS.map((d) => <Text key={d} style={[cal.dayLabel, { color: colors.mutedForeground }]}>{d}</Text>)}
        </View>
        <View style={cal.grid}>
          {cells.map((day, i) => {
            const isP = day !== null && presentDays.has(day);
            const isA = day !== null && absentDays.has(day);
            const isL = day !== null && leaveDays.has(day);
            const isToday = day === now.getDate();
            const bg = isP ? "#10B981" : isA ? "#EF4444" : isL ? "#F59E0B" : "transparent";
            return (
              <View key={i} style={cal.cell}>
                {day !== null && (
                  <View style={[cal.circle, { backgroundColor: bg, borderWidth: isToday && bg === "transparent" ? 2 : 0, borderColor: "#F59E0B" }]}>
                    <Text style={{ fontSize: 12, fontFamily: isToday ? "Inter_700Bold" : "Inter_400Regular", color: bg !== "transparent" ? "#FFF" : colors.foreground }}>{day}</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 16, paddingBottom: 16 }}>
          {[["#10B981","Present"],["#EF4444","Absent"],["#F59E0B","Leave"]].map(([c,l]) => (
            <View key={l} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c }} />
              <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>{l}</Text>
            </View>
          ))}
        </View>
      </View>

      {pct < 75 && (
        <View style={{ margin: 16, padding: 14, borderRadius: 14, backgroundColor: "#EF444415", flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
          <Ionicons name="warning-outline" size={20} color="#EF4444" />
          <Text style={{ flex: 1, fontSize: 13, fontFamily: "Inter_400Regular", color: "#EF4444", lineHeight: 18 }}>
            Your attendance is below 75%. Please ensure regular attendance to avoid academic penalties.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

const hero = StyleSheet.create({
  card: { padding: 24, alignItems: "center" },
  pct: { fontSize: 56, fontFamily: "Inter_700Bold", color: "#FFF" },
  label: { fontSize: 14, fontFamily: "Inter_500Medium", color: "rgba(255,255,255,0.8)", marginBottom: 20 },
  row: { flexDirection: "row", width: "100%" },
  stat: { flex: 1, alignItems: "center", paddingVertical: 10 },
  statVal: { fontSize: 22, fontFamily: "Inter_700Bold", color: "#FFF" },
  statLbl: { fontSize: 11, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.75)", marginTop: 2 },
});

const cal = StyleSheet.create({
  wrap: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  dayRow: { flexDirection: "row", paddingHorizontal: 8, paddingVertical: 10, borderBottomWidth: 1 },
  dayLabel: { flex: 1, textAlign: "center", fontSize: 12, fontFamily: "Inter_600SemiBold" },
  grid: { flexDirection: "row", flexWrap: "wrap", padding: 8 },
  cell: { width: `${100 / 7}%`, alignItems: "center", paddingVertical: 4 },
  circle: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
});
