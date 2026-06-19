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

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const SUBJECT_COLORS = [
  "#8B5CF6", "#3B82F6", "#10B981", "#EF4444", "#F59E0B", "#EC4899", "#14B8A6", "#6366F1",
];

interface TimetableEntry {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  subjectName?: string;
  teacherName?: string;
  className?: string;
  roomNumber?: string;
}

function formatTime(t: string): string {
  if (!t) return "";
  const parts = t.split(":");
  if (parts.length < 2) return t;
  const h = parseInt(parts[0], 10);
  const m = parts[1];
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${m} ${ampm}`;
}

export default function StudentTimetable() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const now = new Date();
  const todayDow = now.getDay();

  const SCHOOL_DAYS = [1, 2, 3, 4, 5, 6];
  const [selectedDay, setSelectedDay] = useState(SCHOOL_DAYS.includes(todayDow) ? todayDow : 1);

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;

  const { data: timetable = [], isLoading } = useQuery<TimetableEntry[]>({
    queryKey: ["student-timetable"],
    queryFn: () => apiGet("/student/timetable"),
    retry: false,
  });

  const subjectColorMap = useMemo(() => {
    const map: Record<string, string> = {};
    const subjects = [...new Set(timetable.map((e) => e.subjectName ?? ""))];
    subjects.forEach((s, i) => { map[s] = SUBJECT_COLORS[i % SUBJECT_COLORS.length]; });
    return map;
  }, [timetable]);

  const dayEntries = useMemo(() => {
    return timetable
      .filter((e) => e.dayOfWeek === selectedDay)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [timetable, selectedDay]);

  const todayEntries = timetable.filter((e) => e.dayOfWeek === todayDow);

  const isNowInSlot = (start: string, end: string): boolean => {
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const [sh, sm] = start.split(":").map(Number);
    const [eh, em] = end.split(":").map(Number);
    return nowMinutes >= sh * 60 + sm && nowMinutes <= eh * 60 + em;
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: botPad }}
      showsVerticalScrollIndicator={false}
    >
      <View style={[hdr.wrap, { paddingTop: topPad + 16, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[hdr.title, { color: colors.foreground }]}>Timetable</Text>
        <Text style={[hdr.sub, { color: colors.mutedForeground }]}>{DAY_FULL[selectedDay]}</Text>
      </View>

      {/* Day selector */}
      <View style={[dayBar.wrap, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        {SCHOOL_DAYS.map((d) => {
          const isSelected = d === selectedDay;
          const isToday = d === todayDow;
          return (
            <Pressable
              key={d}
              onPress={() => setSelectedDay(d)}
              style={[dayBar.btn, isSelected && { backgroundColor: A }]}
            >
              <Text style={[dayBar.label, { color: isSelected ? "#FFF" : isToday ? A : colors.mutedForeground }]}>
                {DAY_LABELS[d]}
              </Text>
              {isToday && !isSelected && <View style={[dayBar.dot, { backgroundColor: A }]} />}
            </Pressable>
          );
        })}
      </View>

      {isLoading ? (
        <ActivityIndicator color={A} style={{ marginTop: 40 }} />
      ) : dayEntries.length === 0 ? (
        <View style={{ alignItems: "center", padding: 60, gap: 10 }}>
          <View style={{ width: 64, height: 64, borderRadius: 18, backgroundColor: A + "18", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="time-outline" size={32} color={A} />
          </View>
          <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>No Classes</Text>
          <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" }}>
            No timetable entries for {DAY_FULL[selectedDay]}.
          </Text>
        </View>
      ) : (
        <View style={{ padding: 16, gap: 10 }}>
          {dayEntries.map((entry, i) => {
            const color = subjectColorMap[entry.subjectName ?? ""] ?? A;
            const isNow = selectedDay === todayDow && isNowInSlot(entry.startTime, entry.endTime);
            return (
              <View
                key={i}
                style={[
                  slot.card,
                  { backgroundColor: colors.card, borderColor: isNow ? color : colors.border },
                  isNow && { borderWidth: 2 },
                ]}
              >
                {/* Time column */}
                <View style={slot.timeCol}>
                  <Text style={[slot.start, { color: colors.foreground }]}>{formatTime(entry.startTime)}</Text>
                  <View style={[slot.timeLine, { backgroundColor: colors.border }]} />
                  <Text style={[slot.end, { color: colors.mutedForeground }]}>{formatTime(entry.endTime)}</Text>
                </View>

                {/* Vertical bar */}
                <View style={[slot.bar, { backgroundColor: color }]} />

                {/* Content */}
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 4 }}>
                    <Text style={[slot.subject, { color: colors.foreground }]} numberOfLines={1}>
                      {entry.subjectName ?? "Subject"}
                    </Text>
                    {isNow && (
                      <View style={[slot.nowBadge, { backgroundColor: color + "18" }]}>
                        <View style={[slot.nowDot, { backgroundColor: color }]} />
                        <Text style={[slot.nowText, { color }]}>Now</Text>
                      </View>
                    )}
                  </View>
                  {entry.teacherName && (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      <Ionicons name="person-outline" size={12} color={colors.mutedForeground} />
                      <Text style={[slot.meta, { color: colors.mutedForeground }]}>{entry.teacherName}</Text>
                    </View>
                  )}
                  {entry.roomNumber && (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
                      <Ionicons name="location-outline" size={12} color={colors.mutedForeground} />
                      <Text style={[slot.meta, { color: colors.mutedForeground }]}>Room {entry.roomNumber}</Text>
                    </View>
                  )}
                  {entry.className && (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 }}>
                      <Ionicons name="school-outline" size={12} color={colors.mutedForeground} />
                      <Text style={[slot.meta, { color: colors.mutedForeground }]}>{entry.className}</Text>
                    </View>
                  )}
                </View>
              </View>
            );
          })}

          {/* Today summary if viewing another day */}
          {selectedDay !== todayDow && todayEntries.length > 0 && (
            <View style={[todaySumm.card, { backgroundColor: A + "12", borderColor: A + "40" }]}>
              <Ionicons name="today" size={16} color={A} />
              <Text style={[todaySumm.text, { color: A }]}>Today ({DAY_FULL[todayDow]}): {todayEntries.length} class{todayEntries.length !== 1 ? "es" : ""}</Text>
              <Pressable onPress={() => setSelectedDay(todayDow)} style={todaySumm.btn}>
                <Text style={[todaySumm.btnText, { color: A }]}>View</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
}

const hdr = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1 },
  title: { fontSize: 24, fontFamily: "Inter_700Bold" },
  sub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
});

const dayBar = StyleSheet.create({
  wrap: { flexDirection: "row", paddingHorizontal: 14, paddingVertical: 10, gap: 4, borderBottomWidth: 1 },
  btn: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 10 },
  label: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  dot: { width: 4, height: 4, borderRadius: 2, marginTop: 3 },
});

const slot = StyleSheet.create({
  card: { flexDirection: "row", borderRadius: 14, borderWidth: 1, padding: 14, gap: 12 },
  timeCol: { width: 62, alignItems: "center", gap: 4 },
  start: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  timeLine: { width: 1, flex: 1, minHeight: 12 },
  end: { fontSize: 11, fontFamily: "Inter_400Regular" },
  bar: { width: 4, borderRadius: 2 },
  subject: { fontSize: 15, fontFamily: "Inter_700Bold", flex: 1 },
  nowBadge: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  nowDot: { width: 6, height: 6, borderRadius: 3 },
  nowText: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  meta: { fontSize: 12, fontFamily: "Inter_400Regular" },
});

const todaySumm = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, borderRadius: 12, borderWidth: 1 },
  text: { flex: 1, fontSize: 12, fontFamily: "Inter_500Medium" },
  btn: { paddingHorizontal: 10, paddingVertical: 4 },
  btnText: { fontSize: 12, fontFamily: "Inter_700Bold" },
});
