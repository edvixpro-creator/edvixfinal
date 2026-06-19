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
import { useColors } from "@/hooks/useColors";
import { apiGet } from "@/utils/api";

const A = "#F59E0B";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];

interface AttRecord { date: string; status: string; className?: string }

const STATUS_COLOR: Record<string, string> = {
  present: "#10B981",
  absent: "#EF4444",
  late: "#F59E0B",
  leave: "#6366F1",
};

export default function StudentAttendance() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());

  const { data: records = [], isLoading } = useQuery<AttRecord[]>({
    queryKey: ["student-att"],
    queryFn: () => apiGet("/student/attendance"),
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

  const yearlyStats = useMemo(() => {
    const present = records.filter((r) => r.status === "present").length;
    const total = records.filter((r) => r.status !== "leave").length;
    const pct = total > 0 ? Math.round((present / total) * 100) : 0;
    return { present, total, pct };
  }, [records]);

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
  const attColor = stats.total > 0 ? (stats.pct >= 75 ? "#10B981" : "#EF4444") : "#6B7280";

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: botPad }}
      showsVerticalScrollIndicator={false}
    >
      <View style={[hdr.wrap, { paddingTop: topPad + 16, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[hdr.title, { color: colors.foreground }]}>Attendance</Text>
        <Text style={[hdr.sub, { color: colors.mutedForeground }]}>{MONTH_NAMES[month]} {year}</Text>
      </View>

      {/* Big percentage hero */}
      <View style={[bigHero.card, { backgroundColor: attColor, marginHorizontal: 16, marginTop: 16 }]}>
        <Text style={bigHero.pct}>{stats.total > 0 ? `${stats.pct}%` : "—"}</Text>
        <Text style={bigHero.label}>Monthly Attendance Rate</Text>
        <View style={bigHero.row}>
          {[
            { l: "Present", v: stats.present, c: "#A7F3D0" },
            { l: "Absent", v: stats.absent, c: "#FCA5A5" },
            { l: "Late", v: stats.late, c: "#FDE68A" },
            { l: "Leave", v: stats.leave, c: "#C7D2FE" },
          ].map((s, i, a) => (
            <View key={s.l} style={[bigHero.statWrap, i < a.length - 1 && { borderRightWidth: 1, borderRightColor: "#FFFFFF30" }]}>
              <Text style={[bigHero.statVal, { color: s.c }]}>{s.v}</Text>
              <Text style={bigHero.statLbl}>{s.l}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Month navigation */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, marginVertical: 14 }}>
        <Pressable onPress={prevMonth} style={nav.btn}>
          <Ionicons name="chevron-back" size={20} color={A} />
        </Pressable>
        <Text style={{ fontSize: 16, fontFamily: "Inter_700Bold", color: colors.foreground }}>
          {MONTH_NAMES[month]} {year}
        </Text>
        <Pressable onPress={nextMonth} style={nav.btn}>
          <Ionicons name="chevron-forward" size={20} color={A} />
        </Pressable>
      </View>

      {/* Calendar */}
      <View style={[cal.wrap, { marginHorizontal: 14, backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={cal.dayRow}>
          {DAYS.map((d) => <Text key={d} style={[cal.dayLabel, { color: colors.mutedForeground }]}>{d}</Text>)}
        </View>
        {isLoading ? (
          <ActivityIndicator color={A} style={{ marginVertical: 40 }} />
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
                      borderColor: A,
                    }]}>
                      <Text style={[cal.num, {
                        color: status ? "#FFF" : isToday ? A : colors.foreground,
                        fontFamily: isToday ? "Inter_700Bold" : "Inter_400Regular",
                      }]}>{day}</Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
        <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 12, paddingBottom: 14 }}>
          {Object.entries(STATUS_COLOR).map(([status, color]) => (
            <View key={status} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
              <Text style={{ fontSize: 11, color: colors.mutedForeground, textTransform: "capitalize", fontFamily: "Inter_400Regular" }}>{status}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Yearly summary */}
      <View style={[yearCard.card, { marginHorizontal: 14, marginTop: 12, backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 10 }}>
          <Text style={[yearCard.title, { color: colors.foreground }]}>Yearly Overview</Text>
          <Text style={[yearCard.pct, { color: yearlyStats.pct >= 75 ? "#10B981" : "#EF4444" }]}>{yearlyStats.pct}%</Text>
        </View>
        <View style={[yearCard.bar, { backgroundColor: colors.border }]}>
          <View style={[yearCard.fill, { width: `${yearlyStats.pct}%` as any, backgroundColor: yearlyStats.pct >= 75 ? "#10B981" : "#EF4444" }]} />
        </View>
        <Text style={[yearCard.note, { color: colors.mutedForeground, marginTop: 8 }]}>
          {yearlyStats.present} present out of {yearlyStats.total} school days
        </Text>
        {yearlyStats.pct < 75 && (
          <View style={[yearCard.warn, { backgroundColor: "#EF444412" }]}>
            <Ionicons name="warning" size={14} color="#EF4444" />
            <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: "#EF4444", flex: 1 }}>
              Attendance below 75%. Regular attendance is required to avoid academic penalties.
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const hdr = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1 },
  title: { fontSize: 24, fontFamily: "Inter_700Bold" },
  sub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
});

const bigHero = StyleSheet.create({
  card: { borderRadius: 20, padding: 24, alignItems: "center" },
  pct: { fontSize: 56, fontFamily: "Inter_700Bold", color: "#FFF" },
  label: { fontSize: 13, fontFamily: "Inter_500Medium", color: "rgba(255,255,255,0.8)", marginBottom: 16 },
  row: { flexDirection: "row", width: "100%" },
  statWrap: { flex: 1, alignItems: "center", paddingVertical: 8 },
  statVal: { fontSize: 20, fontFamily: "Inter_700Bold" },
  statLbl: { fontSize: 10, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.7)", marginTop: 2 },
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

const yearCard = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 16 },
  title: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  pct: { fontSize: 16, fontFamily: "Inter_700Bold" },
  bar: { height: 8, borderRadius: 4, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4 },
  note: { fontSize: 12, fontFamily: "Inter_400Regular" },
  warn: { flexDirection: "row", alignItems: "flex-start", gap: 8, padding: 10, borderRadius: 10, marginTop: 10 },
});
