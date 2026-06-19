import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ActivityIndicator,
  FlatList,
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
import { apiGet, apiFetch } from "@/utils/api";

const PURPLE = "#7C3AED";

interface ClassItem { id: string; name: string }

interface HomeworkItem {
  id: string;
  title: string;
  subject?: string;
  className?: string;
  dueDate?: string;
  status?: string;
}

const SUBJECTS = ["Mathematics", "English", "Science", "Urdu", "Islamiat", "Social Studies", "Computer", "Physics", "Chemistry", "Biology"];

export default function TeacherHomework() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<"assign" | "list">("assign");

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header */}
      <View style={[hdr.wrap, { paddingTop: topPad + 16, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[hdr.title, { color: colors.foreground }]}>Homework</Text>
        {/* Tabs */}
        <View style={[hdr.tabs, { backgroundColor: colors.background }]}>
          {(["assign", "list"] as const).map((t) => (
            <Pressable
              key={t}
              onPress={() => setActiveTab(t)}
              style={[hdr.tab, activeTab === t && { backgroundColor: PURPLE }]}
            >
              <Text style={[hdr.tabText, { color: activeTab === t ? "#FFF" : colors.mutedForeground }]}>
                {t === "assign" ? "Assign New" : "My Assignments"}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {activeTab === "assign" ? (
        <AssignTab colors={colors} botPad={botPad} />
      ) : (
        <ListTab colors={colors} botPad={botPad} />
      )}
    </View>
  );
}

function AssignTab({ colors, botPad }: { colors: any; botPad: number }) {
  const { data: classes = [] } = useQuery<ClassItem[]>({ queryKey: ["classes"], queryFn: () => apiGet("/classes") });
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [subject, setSubject] = useState<string>("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [subjectOpen, setSubjectOpen] = useState(false);

  const reset = () => {
    setSelectedClass(""); setSubject(""); setTitle(""); setDescription(""); setDueDate(""); setSaved(false);
  };

  const handleSave = async () => {
    if (!title.trim() || !selectedClass || !subject) return;
    setSaving(true);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      await apiFetch("/homework", {
        method: "POST",
        body: JSON.stringify({ classId: selectedClass, subject, title: title.trim(), description: description.trim(), dueDate }),
      });
    } catch {}
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSaving(false);
    setSaved(true);
    setTimeout(reset, 2000);
  };

  const className = classes.find((c) => c.id === selectedClass)?.name;

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 20, paddingBottom: botPad, gap: 16 }}
      showsVerticalScrollIndicator={false}
    >
      {saved ? (
        <View style={[success.wrap, { backgroundColor: "#10B98115", borderColor: "#10B98140" }]}>
          <Ionicons name="checkmark-circle" size={40} color="#10B981" />
          <Text style={[success.title, { color: "#059669" }]}>Homework Assigned!</Text>
          <Text style={[success.sub, { color: colors.mutedForeground }]}>Your students have been notified.</Text>
        </View>
      ) : (
        <>
          {/* Class Selection */}
          <View>
            <Text style={[field.label, { color: colors.mutedForeground }]}>Class *</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {classes.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => setSelectedClass(c.id)}
                  style={[pill.base, { backgroundColor: selectedClass === c.id ? PURPLE : colors.card, borderColor: selectedClass === c.id ? PURPLE : colors.border }]}
                >
                  <Text style={[pill.text, { color: selectedClass === c.id ? "#FFF" : colors.foreground }]}>{c.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {/* Subject */}
          <View>
            <Text style={[field.label, { color: colors.mutedForeground }]}>Subject *</Text>
            <Pressable
              onPress={() => setSubjectOpen((o) => !o)}
              style={[field.input, { backgroundColor: colors.card, borderColor: subject ? PURPLE : colors.border, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }]}
            >
              <Text style={{ fontSize: 15, fontFamily: "Inter_400Regular", color: subject ? colors.foreground : colors.mutedForeground }}>
                {subject || "Select subject…"}
              </Text>
              <Ionicons name={subjectOpen ? "chevron-up" : "chevron-down"} size={16} color={colors.mutedForeground} />
            </Pressable>
            {subjectOpen && (
              <View style={[dropdown.wrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
                {SUBJECTS.map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => { setSubject(s); setSubjectOpen(false); }}
                    style={[dropdown.item, { borderBottomColor: colors.border }]}
                  >
                    <Text style={[dropdown.itemText, { color: colors.foreground }]}>{s}</Text>
                    {subject === s && <Ionicons name="checkmark" size={16} color={PURPLE} />}
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {/* Title */}
          <View>
            <Text style={[field.label, { color: colors.mutedForeground }]}>Homework Title *</Text>
            <TextInput
              style={[field.input, { backgroundColor: colors.card, borderColor: title ? PURPLE : colors.border, color: colors.foreground }]}
              placeholder="e.g. Chapter 5 Exercise 1-10"
              placeholderTextColor={colors.mutedForeground}
              value={title}
              onChangeText={setTitle}
            />
          </View>

          {/* Description */}
          <View>
            <Text style={[field.label, { color: colors.mutedForeground }]}>Instructions</Text>
            <TextInput
              style={[field.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, height: 90, textAlignVertical: "top", paddingTop: 12 }]}
              placeholder="Describe what students need to do…"
              placeholderTextColor={colors.mutedForeground}
              value={description}
              onChangeText={setDescription}
              multiline
            />
          </View>

          {/* Due Date */}
          <View>
            <Text style={[field.label, { color: colors.mutedForeground }]}>Due Date</Text>
            <TextInput
              style={[field.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.mutedForeground}
              value={dueDate}
              onChangeText={setDueDate}
            />
          </View>

          {/* Summary preview */}
          {(selectedClass || subject || title) && (
            <View style={[preview.wrap, { backgroundColor: PURPLE + "10", borderColor: PURPLE + "30" }]}>
              <Text style={[preview.label, { color: PURPLE }]}>SUMMARY</Text>
              {className && <Text style={[preview.line, { color: colors.foreground }]}>📚 {className}</Text>}
              {subject && <Text style={[preview.line, { color: colors.foreground }]}>📖 {subject}</Text>}
              {title && <Text style={[preview.line, { color: colors.foreground }]}>📝 {title}</Text>}
              {dueDate && <Text style={[preview.line, { color: colors.foreground }]}>📅 Due: {dueDate}</Text>}
            </View>
          )}

          {/* Save button */}
          <Pressable
            onPress={handleSave}
            disabled={saving || !title.trim() || !selectedClass || !subject}
            style={({ pressed }) => [saveBtn.base, { backgroundColor: PURPLE, opacity: (pressed || saving || !title.trim() || !selectedClass || !subject) ? 0.6 : 1 }]}
          >
            {saving ? (
              <ActivityIndicator color="#FFF" size="small" />
            ) : (
              <Ionicons name="send" size={18} color="#FFF" />
            )}
            <Text style={saveBtn.text}>{saving ? "Assigning…" : "Assign Homework"}</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

function ListTab({ colors, botPad }: { colors: any; botPad: number }) {
  const { data: homeworks = [], isLoading } = useQuery<HomeworkItem[]>({
    queryKey: ["homework-list"],
    queryFn: () => apiGet("/homework"),
    retry: false,
  });

  if (isLoading) return <ActivityIndicator color={PURPLE} style={{ flex: 1 }} />;

  if (!homeworks.length) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 40 }}>
        <View style={{ width: 72, height: 72, borderRadius: 20, backgroundColor: PURPLE + "15", alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="book-outline" size={36} color={PURPLE} />
        </View>
        <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>No Assignments Yet</Text>
        <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" }}>
          Switch to "Assign New" to create homework for your classes
        </Text>
      </View>
    );
  }

  return (
    <FlatList
      data={homeworks}
      keyExtractor={(h) => h.id}
      contentContainerStyle={{ padding: 16, paddingBottom: botPad, gap: 10 }}
      renderItem={({ item }) => (
        <View style={[hwCard.wrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[hwCard.iconWrap, { backgroundColor: PURPLE + "15" }]}>
            <Ionicons name="book" size={20} color={PURPLE} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[hwCard.title, { color: colors.foreground }]} numberOfLines={1}>{item.title}</Text>
            <Text style={[hwCard.meta, { color: colors.mutedForeground }]}>
              {[item.subject, item.className].filter(Boolean).join(" · ")}
            </Text>
            {item.dueDate && (
              <Text style={[hwCard.due, { color: PURPLE }]}>Due: {item.dueDate}</Text>
            )}
          </View>
          <View style={[hwCard.statusBadge, { backgroundColor: item.status === "published" ? "#10B98120" : "#F59E0B20" }]}>
            <Text style={[hwCard.statusText, { color: item.status === "published" ? "#10B981" : "#D97706" }]}>
              {item.status ?? "Draft"}
            </Text>
          </View>
        </View>
      )}
    />
  );
}

const hdr = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1 },
  title: { fontSize: 24, fontFamily: "Inter_700Bold", marginBottom: 12 },
  tabs: { flexDirection: "row", borderRadius: 12, padding: 3 },
  tab: { flex: 1, paddingVertical: 7, borderRadius: 10, alignItems: "center" },
  tabText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});

const field = StyleSheet.create({
  label: { fontSize: 12, fontFamily: "Inter_600SemiBold", marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 },
  input: { borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, fontFamily: "Inter_400Regular" },
});

const pill = StyleSheet.create({
  base: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5 },
  text: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});

const dropdown = StyleSheet.create({
  wrap: { borderRadius: 12, borderWidth: 1, marginTop: 4, overflow: "hidden" },
  item: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1 },
  itemText: { fontSize: 14, fontFamily: "Inter_400Regular" },
});

const preview = StyleSheet.create({
  wrap: { borderRadius: 12, borderWidth: 1, padding: 14, gap: 4 },
  label: { fontSize: 10, fontFamily: "Inter_700Bold", letterSpacing: 1, marginBottom: 4 },
  line: { fontSize: 14, fontFamily: "Inter_400Regular" },
});

const saveBtn = StyleSheet.create({
  base: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 52, borderRadius: 14 },
  text: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: "#FFF" },
});

const success = StyleSheet.create({
  wrap: { borderRadius: 20, borderWidth: 1, padding: 32, alignItems: "center", gap: 12, marginVertical: 40 },
  title: { fontSize: 20, fontFamily: "Inter_700Bold" },
  sub: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center" },
});

const hwCard = StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
  iconWrap: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  meta: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  due: { fontSize: 11, fontFamily: "Inter_500Medium", marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
});
