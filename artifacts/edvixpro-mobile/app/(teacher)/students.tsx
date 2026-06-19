import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { apiGet } from "@/utils/api";

const G = "#7C3AED";

interface ClassItem { id: string; name: string }
interface StudentItem {
  id: string;
  firstName: string;
  lastName: string;
  admissionNo?: string;
  status?: string;
  className?: string;
  classRollNo?: string;
  guardianName?: string;
  guardianPhone?: string;
  dateOfBirth?: string;
  gender?: string;
}

export default function TeacherStudents() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState("");
  const [selectedClass, setSelectedClass] = useState<string>("all");
  const [detail, setDetail] = useState<StudentItem | null>(null);

  const { data: classes = [] } = useQuery<ClassItem[]>({ queryKey: ["classes"], queryFn: () => apiGet("/classes") });
  const { data: students = [], isLoading } = useQuery<StudentItem[]>({
    queryKey: ["students-all"],
    queryFn: () => apiGet("/students"),
  });

  const filtered = useMemo(() => {
    let s = students;
    if (selectedClass !== "all") s = s.filter((x) => x.className === classes.find((c) => c.id === selectedClass)?.name);
    if (search) {
      const q = search.toLowerCase();
      s = s.filter((x) =>
        `${x.firstName} ${x.lastName}`.toLowerCase().includes(q) ||
        (x.admissionNo ?? "").toLowerCase().includes(q) ||
        (x.guardianName ?? "").toLowerCase().includes(q)
      );
    }
    return s;
  }, [students, search, selectedClass, classes]);

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[hdr.wrap, { paddingTop: topPad + 16, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <Text style={[hdr.title, { color: colors.foreground }]}>Students</Text>
          <View style={[hdr.countBadge, { backgroundColor: G + "15" }]}>
            <Text style={[hdr.countText, { color: G2 }]}>{filtered.length} found</Text>
          </View>
        </View>
        <View style={[hdr.search, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Ionicons name="search" size={16} color={colors.mutedForeground} />
          <TextInput
            style={[hdr.searchInput, { color: colors.foreground }]}
            placeholder="Search by name, admission no…"
            placeholderTextColor={colors.mutedForeground}
            value={search}
            onChangeText={setSearch}
          />
          {search ? (
            <Pressable onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={16} color={colors.mutedForeground} />
            </Pressable>
          ) : null}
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
            style={[pill.base, { backgroundColor: selectedClass === item.id ? G : colors.card, borderColor: selectedClass === item.id ? G : colors.border }]}
          >
            <Text style={[pill.text, { color: selectedClass === item.id ? "#FFF" : colors.foreground }]}>{item.name}</Text>
          </Pressable>
        )}
      />

      {isLoading ? (
        <ActivityIndicator color={G} style={{ flex: 1 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(s) => s.id}
          contentContainerStyle={{ padding: 14, paddingBottom: botPad, gap: 8 }}
          ListEmptyComponent={
            <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 60, gap: 10 }}>
              <Ionicons name="people-outline" size={48} color={colors.mutedForeground} />
              <Text style={{ fontSize: 15, fontFamily: "Inter_500Medium", color: colors.mutedForeground }}>No students found</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isActive = item.status === "active";
            const initials = `${item.firstName[0] ?? ""}${item.lastName[0] ?? ""}`.toUpperCase();
            return (
              <Pressable
                onPress={() => setDetail(item)}
                style={({ pressed }) => [stuRow.card, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.85 : 1 }]}
              >
                <View style={[stuRow.avatar, { backgroundColor: isActive ? G + "20" : colors.muted }]}>
                  <Text style={[stuRow.avatarText, { color: isActive ? G : colors.mutedForeground }]}>{initials}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[stuRow.name, { color: colors.foreground }]}>{item.firstName} {item.lastName}</Text>
                  <Text style={[stuRow.sub, { color: colors.mutedForeground }]}>
                    {[item.admissionNo ? `#${item.admissionNo}` : null, item.className].filter(Boolean).join("  ·  ")}
                  </Text>
                  {item.guardianPhone && (
                    <Text style={[stuRow.guardian, { color: colors.mutedForeground }]}>
                      <Ionicons name="call-outline" size={11} /> {item.guardianPhone}
                    </Text>
                  )}
                </View>
                <View style={{ alignItems: "flex-end", gap: 6 }}>
                  <View style={[stuRow.badge, { backgroundColor: isActive ? "#10B98120" : "#EF444420" }]}>
                    <Text style={[stuRow.badgeText, { color: isActive ? "#10B981" : "#EF4444" }]}>
                      {isActive ? "Active" : item.status ?? "—"}
                    </Text>
                  </View>
                  {item.classRollNo && (
                    <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>Roll #{item.classRollNo}</Text>
                  )}
                </View>
              </Pressable>
            );
          }}
        />
      )}

      {/* Student Detail Modal */}
      <Modal visible={!!detail} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setDetail(null)}>
        {detail && <StudentDetail student={detail} onClose={() => setDetail(null)} />}
      </Modal>
    </View>
  );
}

function StudentDetail({ student, onClose }: { student: StudentItem; onClose: () => void }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isActive = student.status === "active";
  const initials = `${student.firstName[0] ?? ""}${student.lastName[0] ?? ""}`.toUpperCase();

  const INFO_ROWS = [
    { icon: "card-outline", label: "Admission No", value: student.admissionNo ?? "—" },
    { icon: "business-outline", label: "Class", value: student.className ?? "—" },
    { icon: "list-outline", label: "Roll No", value: student.classRollNo ?? "—" },
    { icon: "person-outline", label: "Gender", value: student.gender ?? "—" },
    { icon: "calendar-outline", label: "Date of Birth", value: student.dateOfBirth ?? "—" },
    { icon: "people-outline", label: "Guardian", value: student.guardianName ?? "—" },
    { icon: "call-outline", label: "Guardian Phone", value: student.guardianPhone ?? "—" },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Hero */}
      <View style={[detHero.wrap, { paddingTop: insets.top + 20, backgroundColor: G }]}>
        <Pressable onPress={onClose} style={detHero.closeBtn}>
          <Ionicons name="close" size={20} color="#FFF" />
        </Pressable>
        <View style={detHero.avatarWrap}>
          <Text style={detHero.avatarText}>{initials}</Text>
        </View>
        <Text style={detHero.name}>{student.firstName} {student.lastName}</Text>
        <View style={[detHero.badge, { backgroundColor: isActive ? "#FFF3" : "#0003" }]}>
          <Text style={[detHero.badgeText, { color: isActive ? "#FFF" : "#FFF8" }]}>
            {isActive ? "Active" : student.status ?? "Unknown"}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 30, gap: 10 }}>
        <View style={[infoCard.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {INFO_ROWS.map((row, i) => (
            <View
              key={row.label}
              style={[infoCard.row, i < INFO_ROWS.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border }]}
            >
              <View style={[infoCard.iconWrap, { backgroundColor: G + "15" }]}>
                <Ionicons name={row.icon as any} size={16} color={G} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[infoCard.label, { color: colors.mutedForeground }]}>{row.label}</Text>
                <Text style={[infoCard.value, { color: colors.foreground }]}>{row.value}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const G2 = "#6D28D9";

const hdr = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1 },
  title: { fontSize: 24, fontFamily: "Inter_700Bold" },
  countBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  countText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  search: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 12, height: 42 },
  searchInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
});

const pill = StyleSheet.create({
  base: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5 },
  text: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});

const stuRow = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  name: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  sub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  guardian: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
});

const detHero = StyleSheet.create({
  wrap: { paddingHorizontal: 24, paddingBottom: 28, alignItems: "center" },
  closeBtn: { alignSelf: "flex-end", width: 32, height: 32, borderRadius: 16, backgroundColor: "#FFF3", alignItems: "center", justifyContent: "center", marginBottom: 16 },
  avatarWrap: { width: 80, height: 80, borderRadius: 40, backgroundColor: "#FFF3", alignItems: "center", justifyContent: "center", marginBottom: 12 },
  avatarText: { fontSize: 28, fontFamily: "Inter_700Bold", color: "#FFF" },
  name: { fontSize: 22, fontFamily: "Inter_700Bold", color: "#FFF", marginBottom: 8 },
  badge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});

const infoCard = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  iconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 11, fontFamily: "Inter_500Medium", marginBottom: 2 },
  value: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
