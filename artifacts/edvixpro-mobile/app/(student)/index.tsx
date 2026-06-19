import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function StudentDashboard() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;

  const quickLinks = [
    { icon: "calendar-outline", label: "Attendance", color: "#10B981" },
    { icon: "book-outline", label: "Timetable", color: "#2563EB" },
    { icon: "trophy-outline", label: "Results", color: "#F59E0B" },
    { icon: "newspaper-outline", label: "Notices", color: "#8B5CF6" },
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingTop: topPad + 20, paddingBottom: botPad, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
    >
      <View style={{ marginBottom: 20 }}>
        <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
          {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        </Text>
        <Text style={{ fontSize: 26, fontFamily: "Inter_700Bold", color: colors.foreground, marginTop: 2 }}>
          Hi, {user?.firstName || "Student"} 🎓
        </Text>
      </View>

      <View style={[roleBadge.wrap, { backgroundColor: "#F59E0B20", borderColor: "#F59E0B40" }]}>
        <Ionicons name="school" size={14} color="#F59E0B" />
        <Text style={[roleBadge.text, { color: "#D97706" }]}>Student Portal</Text>
      </View>

      {/* Attendance ring card */}
      <View style={[attCard.card, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 24 }]}>
        <View style={{ flex: 1 }}>
          <Text style={[attCard.label, { color: colors.mutedForeground }]}>Monthly Attendance</Text>
          <Text style={[attCard.pct, { color: "#10B981" }]}>87%</Text>
          <Text style={[attCard.sub, { color: colors.mutedForeground }]}>26 present · 4 absent</Text>
        </View>
        <View style={attCard.ring}>
          <View style={[attCard.ringInner, { backgroundColor: colors.background }]}>
            <Ionicons name="checkmark-circle" size={28} color="#10B981" />
          </View>
        </View>
      </View>

      {/* Quick links */}
      <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginTop: 24, marginBottom: 12 }}>Quick Access</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {quickLinks.map((l) => (
          <View key={l.label} style={[quickCard.card, { backgroundColor: colors.card, borderColor: colors.border, width: "47%" }]}>
            <View style={[quickCard.icon, { backgroundColor: l.color + "20" }]}>
              <Ionicons name={l.icon as any} size={24} color={l.color} />
            </View>
            <Text style={[quickCard.label, { color: colors.foreground }]}>{l.label}</Text>
          </View>
        ))}
      </View>

      {/* Upcoming notice */}
      <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginTop: 24, marginBottom: 12 }}>School Notices</Text>
      {[
        { title: "Mid-term Exams", body: "Mid-term examinations begin next week. Check your schedule.", date: "2 days ago" },
        { title: "Holiday Notice", body: "School will remain closed on the upcoming national holiday.", date: "3 days ago" },
      ].map((n) => (
        <View key={n.title} style={[noticeCard.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[noticeCard.dot, { backgroundColor: "#F59E0B" }]} />
          <View style={{ flex: 1 }}>
            <Text style={[noticeCard.title, { color: colors.foreground }]}>{n.title}</Text>
            <Text style={[noticeCard.body, { color: colors.mutedForeground }]}>{n.body}</Text>
            <Text style={[noticeCard.date, { color: colors.mutedForeground }]}>{n.date}</Text>
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

const roleBadge = StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1 },
  text: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});

const attCard = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", padding: 20, borderRadius: 20, borderWidth: 1 },
  label: { fontSize: 12, fontFamily: "Inter_500Medium", marginBottom: 4 },
  pct: { fontSize: 40, fontFamily: "Inter_700Bold" },
  sub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 4 },
  ring: { width: 72, height: 72, borderRadius: 36, borderWidth: 6, borderColor: "#10B981", alignItems: "center", justifyContent: "center" },
  ringInner: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center" },
});

const quickCard = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 16, alignItems: "center", gap: 10 },
  icon: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});

const noticeCard = StyleSheet.create({
  card: { flexDirection: "row", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1, marginBottom: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 4 },
  title: { fontSize: 14, fontFamily: "Inter_600SemiBold", marginBottom: 4 },
  body: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  date: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 4 },
});
