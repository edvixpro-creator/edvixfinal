import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { apiGet } from "@/utils/api";

interface ClassItem { id: string; name: string }
interface StudentItem { id: string; firstName: string; lastName: string; admissionNo?: string; status?: string; className?: string }

export default function TeacherStudents() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState("");
  const [selectedClass, setSelectedClass] = useState<string>("all");

  const { data: classes = [] } = useQuery<ClassItem[]>({ queryKey: ["classes"], queryFn: () => apiGet("/classes") });
  const { data: students = [], isLoading } = useQuery<StudentItem[]>({
    queryKey: ["students-all"],
    queryFn: () => apiGet("/students"),
  });

  const filtered = useMemo(() => {
    let s = students;
    if (selectedClass !== "all") s = s.filter((x) => x.className === classes.find((c) => c.id === selectedClass)?.name);
    if (search) s = s.filter((x) => `${x.firstName} ${x.lastName}`.toLowerCase().includes(search.toLowerCase()) || (x.admissionNo ?? "").toLowerCase().includes(search.toLowerCase()));
    return s;
  }, [students, search, selectedClass, classes]);

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[hdr.wrap, { paddingTop: topPad + 16, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[hdr.title, { color: colors.foreground }]}>Students</Text>
        <View style={[hdr.search, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Ionicons name="search" size={16} color={colors.mutedForeground} />
          <TextInput
            style={[hdr.searchInput, { color: colors.foreground }]}
            placeholder="Search students..."
            placeholderTextColor={colors.mutedForeground}
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </View>

      {/* Class filter */}
      <FlatList
        horizontal
        data={[{ id: "all", name: "All Classes" }, ...classes]}
        keyExtractor={(c) => c.id}
        style={{ flexGrow: 0, borderBottomWidth: 1, borderBottomColor: colors.border }}
        contentContainerStyle={{ padding: 10, gap: 8 }}
        showsHorizontalScrollIndicator={false}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => setSelectedClass(item.id)}
            style={[pill.base, { backgroundColor: selectedClass === item.id ? colors.primary : colors.card, borderColor: selectedClass === item.id ? colors.primary : colors.border }]}
          >
            <Text style={[pill.text, { color: selectedClass === item.id ? "#FFF" : colors.foreground }]}>{item.name}</Text>
          </Pressable>
        )}
      />

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ flex: 1 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(s) => s.id}
          contentContainerStyle={{ padding: 16, paddingBottom: botPad, gap: 8 }}
          ListEmptyComponent={
            <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 60, gap: 10 }}>
              <Ionicons name="people-outline" size={48} color={colors.mutedForeground} />
              <Text style={{ fontSize: 15, fontFamily: "Inter_500Medium", color: colors.mutedForeground }}>No students found</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={[stuRow.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[stuRow.avatar, { backgroundColor: colors.primary + "20" }]}>
                <Text style={[stuRow.avatarText, { color: colors.primary }]}>{item.firstName[0]}{item.lastName[0]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[stuRow.name, { color: colors.foreground }]}>{item.firstName} {item.lastName}</Text>
                <Text style={[stuRow.sub, { color: colors.mutedForeground }]}>{item.admissionNo ?? ""}{item.className ? ` · ${item.className}` : ""}</Text>
              </View>
              <View style={[stuRow.badge, { backgroundColor: item.status === "active" ? "#10B98120" : "#EF444420" }]}>
                <Text style={[stuRow.badgeText, { color: item.status === "active" ? "#10B981" : "#EF4444" }]}>
                  {item.status === "active" ? "Active" : item.status ?? "—"}
                </Text>
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const hdr = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1 },
  title: { fontSize: 24, fontFamily: "Inter_700Bold", marginBottom: 10 },
  search: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 12, height: 42 },
  searchInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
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
  sub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
});
