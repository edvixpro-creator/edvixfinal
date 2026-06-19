import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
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
import { apiGet } from "@/utils/api";

interface ClassItem { id: string; name: string; studentCount?: number }
interface StudentItem { id: string; firstName: string; lastName: string; admissionNo?: string }

export default function TeacherAttendance() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [selectedClass, setSelectedClass] = useState<string | null>(null);
  const [attendance, setAttendance] = useState<Record<string, "present" | "absent" | "leave">>({});
  const [saved, setSaved] = useState(false);

  const { data: classes = [], isLoading: classLoading } = useQuery<ClassItem[]>({
    queryKey: ["classes"],
    queryFn: () => apiGet("/classes"),
  });

  const { data: students = [], isLoading: stuLoading } = useQuery<StudentItem[]>({
    queryKey: ["students", selectedClass],
    queryFn: () => apiGet(`/students${selectedClass ? `?classId=${selectedClass}` : ""}`),
    enabled: !!selectedClass,
  });

  const toggle = async (id: string) => {
    await Haptics.selectionAsync();
    setSaved(false);
    setAttendance((prev) => {
      const cur = prev[id] ?? "present";
      const next = cur === "present" ? "absent" : cur === "absent" ? "leave" : "present";
      return { ...prev, [id]: next };
    });
  };

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={[hdr.wrap, { paddingTop: topPad + 16, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[hdr.title, { color: colors.foreground }]}>Attendance</Text>
        <Text style={[hdr.date, { color: colors.mutedForeground }]}>{today}</Text>
      </View>

      {/* Class pills */}
      <View style={{ paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        {classLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <FlatList
            horizontal
            data={classes}
            keyExtractor={(c) => c.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => { setSelectedClass(item.id); setSaved(false); setAttendance({}); }}
                style={[pill.base, { backgroundColor: selectedClass === item.id ? colors.primary : colors.card, borderColor: selectedClass === item.id ? colors.primary : colors.border }]}
              >
                <Text style={[pill.text, { color: selectedClass === item.id ? "#FFF" : colors.foreground }]}>{item.name}</Text>
              </Pressable>
            )}
          />
        )}
      </View>

      {!selectedClass ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 8 }}>
          <Ionicons name="albums-outline" size={48} color={colors.mutedForeground} />
          <Text style={{ fontSize: 15, fontFamily: "Inter_500Medium", color: colors.mutedForeground }}>Select a class to mark attendance</Text>
        </View>
      ) : stuLoading ? (
        <ActivityIndicator color={colors.primary} style={{ flex: 1 }} />
      ) : (
        <>
          <FlatList
            data={students}
            keyExtractor={(s) => s.id}
            contentContainerStyle={{ padding: 16, paddingBottom: botPad, gap: 8 }}
            ListHeaderComponent={
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>{students.length} students</Text>
                <View style={{ flexDirection: "row", gap: 12 }}>
                  {(["present", "absent", "leave"] as const).map((s) => (
                    <View key={s} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: s === "present" ? "#10B981" : s === "absent" ? "#EF4444" : "#F59E0B" }} />
                      <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textTransform: "capitalize" }}>{s}</Text>
                    </View>
                  ))}
                </View>
              </View>
            }
            renderItem={({ item }) => {
              const status = attendance[item.id] ?? "present";
              const bg = status === "present" ? "#10B981" : status === "absent" ? "#EF4444" : "#F59E0B";
              return (
                <Pressable
                  onPress={() => toggle(item.id)}
                  style={({ pressed }) => [stuRow.card, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.8 : 1 }]}
                >
                  <View style={[stuRow.avatar, { backgroundColor: bg + "20" }]}>
                    <Text style={[stuRow.avatarText, { color: bg }]}>{item.firstName[0]}{item.lastName[0]}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[stuRow.name, { color: colors.foreground }]}>{item.firstName} {item.lastName}</Text>
                    {item.admissionNo && <Text style={[stuRow.adm, { color: colors.mutedForeground }]}>{item.admissionNo}</Text>}
                  </View>
                  <View style={[stuRow.badge, { backgroundColor: bg + "20" }]}>
                    <Text style={[stuRow.badgeText, { color: bg }]}>{status.charAt(0).toUpperCase() + status.slice(1)}</Text>
                  </View>
                </Pressable>
              );
            }}
          />
          <View style={[saveBar.wrap, { paddingBottom: botPad - 60, backgroundColor: colors.card, borderTopColor: colors.border }]}>
            <Pressable
              style={({ pressed }) => [saveBar.btn, { backgroundColor: saved ? "#10B981" : colors.primary, opacity: pressed ? 0.85 : 1 }]}
              onPress={async () => {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                setSaved(true);
              }}
            >
              <Ionicons name={saved ? "checkmark-circle" : "save-outline"} size={18} color="#FFF" />
              <Text style={saveBar.btnText}>{saved ? "Saved!" : "Save Attendance"}</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const hdr = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1 },
  title: { fontSize: 24, fontFamily: "Inter_700Bold" },
  date: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
});

const pill = StyleSheet.create({
  base: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5 },
  text: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});

const stuRow = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  name: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  adm: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
});

const saveBar = StyleSheet.create({
  wrap: { padding: 16, borderTopWidth: 1 },
  btn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 52, borderRadius: 14 },
  btnText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#FFF" },
});
