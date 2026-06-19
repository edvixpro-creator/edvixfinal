import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/contexts/AuthContext";
import { apiGet, apiFetch } from "@/utils/api";

const G = "#7C3AED";

type AttStatus = "present" | "absent" | "late" | "leave";

const STATUS_CONFIG: Record<AttStatus, { label: string; color: string; icon: string }> = {
  present: { label: "Present", color: "#7C3AED", icon: "checkmark-circle" },
  absent:  { label: "Absent",  color: "#EF4444", icon: "close-circle" },
  late:    { label: "Late",    color: "#F59E0B", icon: "time" },
  leave:   { label: "Leave",   color: "#6366F1", icon: "airplane" },
};

const STATUS_CYCLE: AttStatus[] = ["present", "absent", "late", "leave"];

interface ClassItem { id: string; name: string; studentCount?: number; inchargeId?: string | null }
interface StudentItem { id: string; firstName: string; lastName: string; admissionNo?: string }

export default function TeacherAttendance() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [selectedClass, setSelectedClass] = useState<string | null>(null);
  const [attendance, setAttendance] = useState<Record<string, AttStatus>>({});
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");

  const { data: allClasses = [], isLoading: classLoading } = useQuery<ClassItem[]>({
    queryKey: ["classes"],
    queryFn: () => apiGet("/classes"),
  });

  const classes = user?.staffId
    ? allClasses.filter((c) => c.inchargeId === user.staffId)
    : allClasses;

  const { data: students = [], isLoading: stuLoading } = useQuery<StudentItem[]>({
    queryKey: ["students", selectedClass],
    queryFn: () => apiGet(`/students${selectedClass ? `?classId=${selectedClass}` : ""}`),
    enabled: !!selectedClass,
  });

  const stats = useMemo(() => {
    const counts: Record<AttStatus, number> = { present: 0, absent: 0, late: 0, leave: 0 };
    students.forEach((s) => {
      const st = attendance[s.id] ?? "present";
      counts[st]++;
    });
    return counts;
  }, [attendance, students]);

  const toggle = async (id: string) => {
    await Haptics.selectionAsync();
    setSaveState("idle");
    setAttendance((prev) => {
      const cur = prev[id] ?? "present";
      const idx = STATUS_CYCLE.indexOf(cur);
      const next = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
      return { ...prev, [id]: next };
    });
  };

  const markAll = async (status: AttStatus) => {
    await Haptics.selectionAsync();
    setSaveState("idle");
    const map: Record<string, AttStatus> = {};
    students.forEach((s) => { map[s.id] = status; });
    setAttendance(map);
  };

  const saveAttendance = async () => {
    if (!selectedClass || saveState === "saving") return;
    setSaveState("saving");
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const date = new Date().toISOString().split("T")[0];
    const records = students.map((s) => ({ studentId: s.id, status: attendance[s.id] ?? "present" }));
    try {
      await apiFetch("/attendance/student/mark", {
        method: "POST",
        body: JSON.stringify({ classId: selectedClass, date, records }),
      });
    } catch {}
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSaveState("saved");
  };

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
  const selectedClassName = classes.find((c) => c.id === selectedClass)?.name ?? "";

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={[hdr.wrap, { paddingTop: topPad + 16, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <View>
            <Text style={[hdr.title, { color: colors.foreground }]}>Attendance</Text>
            <Text style={[hdr.date, { color: colors.mutedForeground }]}>{today}</Text>
          </View>
          {selectedClass && (
            <View style={[hdr.classBadge, { backgroundColor: G + "15" }]}>
              <Text style={[hdr.classBadgeText, { color: G2 }]}>{selectedClassName}</Text>
            </View>
          )}
        </View>
      </View>

      {/* Class pills */}
      <View style={{ paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        {classLoading ? (
          <ActivityIndicator color={G} />
        ) : (
          <FlatList
            horizontal
            data={classes}
            keyExtractor={(c) => c.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => { setSelectedClass(item.id); setSaveState("idle"); setAttendance({}); }}
                style={[pill.base, { backgroundColor: selectedClass === item.id ? G : colors.card, borderColor: selectedClass === item.id ? G : colors.border }]}
              >
                <Text style={[pill.text, { color: selectedClass === item.id ? "#FFF" : colors.foreground }]}>{item.name}</Text>
              </Pressable>
            )}
          />
        )}
      </View>

      {!selectedClass ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 32 }}>
          <View style={{ width: 72, height: 72, borderRadius: 20, backgroundColor: G + "15", alignItems: "center", justifyContent: "center" }}>
            <Ionicons name={classes.length === 0 ? "alert-circle-outline" : "albums-outline"} size={36} color={G} />
          </View>
          <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>
            {classes.length === 0 ? "No Classes Assigned" : "Select a Class"}
          </Text>
          <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" }}>
            {classes.length === 0
              ? "You have not been assigned as incharge of any class. Contact your administrator."
              : "Choose a class above to mark attendance"}
          </Text>
        </View>
      ) : stuLoading ? (
        <ActivityIndicator color={G} style={{ flex: 1 }} />
      ) : (
        <>
          {/* Stats Banner */}
          <View style={[statBanner.wrap, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
            {(Object.entries(STATUS_CONFIG) as [AttStatus, any][]).map(([key, cfg]) => (
              <View key={key} style={statBanner.item}>
                <Text style={[statBanner.count, { color: cfg.color }]}>{stats[key]}</Text>
                <Text style={[statBanner.lbl, { color: colors.mutedForeground }]}>{cfg.label}</Text>
              </View>
            ))}
          </View>

          {/* Bulk Actions */}
          <View style={[bulk.wrap, { backgroundColor: colors.background, borderBottomColor: colors.border }]}>
            <Pressable onPress={() => markAll("present")} style={[bulk.btn, { backgroundColor: "#10B98115", borderColor: "#10B98140" }]}>
              <Ionicons name="checkmark-circle" size={14} color="#10B981" />
              <Text style={[bulk.btnText, { color: "#059669" }]}>All Present</Text>
            </Pressable>
            <Pressable onPress={() => markAll("absent")} style={[bulk.btn, { backgroundColor: "#EF444415", borderColor: "#EF444440" }]}>
              <Ionicons name="close-circle" size={14} color="#EF4444" />
              <Text style={[bulk.btnText, { color: "#DC2626" }]}>All Absent</Text>
            </Pressable>
            <Pressable onPress={() => markAll("leave")} style={[bulk.btn, { backgroundColor: "#6366F115", borderColor: "#6366F140" }]}>
              <Ionicons name="airplane" size={14} color="#6366F1" />
              <Text style={[bulk.btnText, { color: "#4F46E5" }]}>All Leave</Text>
            </Pressable>
          </View>

          <FlatList
            data={students}
            keyExtractor={(s) => s.id}
            contentContainerStyle={{ padding: 14, paddingBottom: botPad, gap: 8 }}
            ListHeaderComponent={
              <Text style={{ fontSize: 13, fontFamily: "Inter_500Medium", color: colors.mutedForeground, marginBottom: 4 }}>
                {students.length} students · Tap to cycle status
              </Text>
            }
            renderItem={({ item }) => {
              const status = attendance[item.id] ?? "present";
              const cfg = STATUS_CONFIG[status];
              return (
                <Pressable
                  onPress={() => toggle(item.id)}
                  style={({ pressed }) => [stuRow.card, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.85 : 1 }]}
                >
                  <View style={[stuRow.avatar, { backgroundColor: cfg.color + "20" }]}>
                    <Text style={[stuRow.avatarText, { color: cfg.color }]}>{item.firstName[0]}{item.lastName[0]}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[stuRow.name, { color: colors.foreground }]}>{item.firstName} {item.lastName}</Text>
                    {item.admissionNo && <Text style={[stuRow.adm, { color: colors.mutedForeground }]}>#{item.admissionNo}</Text>}
                  </View>
                  <Pressable
                    onPress={() => toggle(item.id)}
                    style={[stuRow.badge, { backgroundColor: cfg.color + "20", flexDirection: "row", alignItems: "center", gap: 4 }]}
                  >
                    <Ionicons name={cfg.icon as any} size={12} color={cfg.color} />
                    <Text style={[stuRow.badgeText, { color: cfg.color }]}>{cfg.label}</Text>
                  </Pressable>
                </Pressable>
              );
            }}
          />

          <View style={[saveBar.wrap, { paddingBottom: botPad - 60, backgroundColor: colors.card, borderTopColor: colors.border }]}>
            <Pressable
              style={({ pressed }) => [
                saveBar.btn,
                {
                  backgroundColor: saveState === "saved" ? "#10B981" : saveState === "saving" ? "#6B7280" : G,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
              onPress={saveAttendance}
              disabled={saveState === "saving"}
            >
              {saveState === "saving" ? (
                <ActivityIndicator color="#FFF" size="small" />
              ) : (
                <Ionicons name={saveState === "saved" ? "checkmark-circle" : "save-outline"} size={18} color="#FFF" />
              )}
              <Text style={saveBar.btnText}>
                {saveState === "saving" ? "Saving…" : saveState === "saved" ? "Attendance Saved!" : "Save Attendance"}
              </Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const G2 = "#6D28D9";

const hdr = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1 },
  title: { fontSize: 24, fontFamily: "Inter_700Bold" },
  date: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  classBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  classBadgeText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});

const pill = StyleSheet.create({
  base: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5 },
  text: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});

const statBanner = StyleSheet.create({
  wrap: { flexDirection: "row", paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, gap: 4 },
  item: { flex: 1, alignItems: "center" },
  count: { fontSize: 20, fontFamily: "Inter_700Bold" },
  lbl: { fontSize: 10, fontFamily: "Inter_500Medium" },
});

const bulk = StyleSheet.create({
  wrap: { flexDirection: "row", gap: 8, padding: 10, borderBottomWidth: 1 },
  btn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  btnText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
});

const stuRow = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  name: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  adm: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  badgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
});

const saveBar = StyleSheet.create({
  wrap: { padding: 16, borderTopWidth: 1 },
  btn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 52, borderRadius: 14 },
  btnText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#FFF" },
});
