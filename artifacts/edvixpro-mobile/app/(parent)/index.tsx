import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useChild, ChildStudent } from "@/contexts/ChildContext";
import { useColors } from "@/hooks/useColors";
import { ChildSwitcher } from "@/components/ChildSwitcher";
import { apiGet } from "@/utils/api";

const P = "#8B5CF6";
const P2 = "#7C3AED";

interface FeeInvoice { id: string; netDue: number; status: string; amount: number; amountPaid: number }
interface Circular { id: string; title: string; createdAt?: string; category?: string }
interface AttRecord { date: string; status: string }

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const QUICK_ACTIONS = [
  { icon: "calendar", label: "Attendance", color: "#3B82F6", route: "/(parent)/attendance" },
  { icon: "card", label: "Fees", color: "#EF4444", route: "/(parent)/fees" },
  { icon: "bar-chart", label: "Academics", color: "#10B981", route: "/(parent)/academics" },
  { icon: "notifications", label: "Notices", color: "#F59E0B", route: null },
];

export default function ParentDashboard() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { childList, setChildList, activeChild, setActiveChild } = useChild();

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

  const { data: students = [], isLoading: stuLoading, refetch, isRefetching } = useQuery<ChildStudent[]>({
    queryKey: ["children"],
    queryFn: () => apiGet("/students"),
  });

  useEffect(() => {
    if (students.length > 0 && childList.length === 0) {
      setChildList(students);
    }
  }, [students]);

  const year = new Date().getFullYear().toString();
  const { data: attRecords = [] } = useQuery<AttRecord[]>({
    queryKey: ["att-records", activeChild?.id, year],
    queryFn: () => apiGet(`/attendance/student/${activeChild!.id}?year=${year}`),
    enabled: !!activeChild?.id,
    retry: false,
  });

  const { data: invoices = [] } = useQuery<FeeInvoice[]>({
    queryKey: ["fee-invoices"],
    queryFn: () => apiGet("/fee-invoices"),
    retry: false,
  });

  const { data: circulars = [] } = useQuery<Circular[]>({
    queryKey: ["circulars"],
    queryFn: () => apiGet("/circulars"),
    retry: false,
  });

  const currentMonthRecords = attRecords.filter((r) => {
    const m = new Date().getMonth() + 1;
    return r.date.startsWith(`${year}-${String(m).padStart(2, "0")}`);
  });
  const presentCount = currentMonthRecords.filter((r) => r.status === "present").length;
  const totalCount = currentMonthRecords.length;
  const attPct = totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : null;

  const totalDue = invoices.reduce((s, i) => s + (i.netDue ?? 0), 0);
  const hasOverdue = invoices.some((i) => i.status === "overdue");
  const lowAtt = attPct !== null && attPct < 75;

  const ALERTS = [
    ...(hasOverdue ? [{ icon: "alert-circle", color: "#EF4444", bg: "#EF444415", text: "Fee overdue — please clear outstanding balance", priority: "critical" }] : []),
    ...(lowAtt ? [{ icon: "trending-down", color: "#F59E0B", bg: "#F59E0B15", text: `${activeChild?.firstName}'s attendance is ${attPct}% — below 75% threshold`, priority: "warning" }] : []),
    ...(totalDue > 0 && !hasOverdue ? [{ icon: "card-outline", color: "#F59E0B", bg: "#F59E0B15", text: `PKR ${totalDue.toLocaleString()} fee balance outstanding`, priority: "info" }] : []),
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: botPad }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={P} />}
    >
      {/* Hero Header */}
      <View style={[hero.wrap, { paddingTop: topPad + 20 }]}>
        <Text style={hero.date}>{today}</Text>
        <Text style={hero.title}>{greeting()}, {user?.firstName || "Parent"} 👋</Text>
        <View style={hero.badge}>
          <Ionicons name="people" size={12} color="#FFF" />
          <Text style={hero.badgeText}>Parent Portal</Text>
        </View>
      </View>

      {/* Child Switcher */}
      {stuLoading ? (
        <ActivityIndicator color={P} style={{ marginVertical: 16 }} />
      ) : (
        <ChildSwitcher />
      )}

      <View style={{ paddingHorizontal: 20, paddingTop: 20 }}>
        {/* Alerts */}
        {ALERTS.length > 0 && (
          <View style={{ gap: 8, marginBottom: 20 }}>
            {ALERTS.map((a, i) => (
              <View key={i} style={[alert.row, { backgroundColor: a.bg, borderColor: a.color + "40" }]}>
                <Ionicons name={a.icon as any} size={18} color={a.color} />
                <Text style={[alert.text, { color: a.color === "#EF4444" ? "#B91C1C" : colors.foreground }]} numberOfLines={2}>{a.text}</Text>
              </View>
            ))}
          </View>
        )}

        {/* KPI Cards */}
        {activeChild && (
          <>
            <Text style={[sec.label, { color: colors.mutedForeground }]}>OVERVIEW · {activeChild.firstName.toUpperCase()}</Text>
            <View style={{ flexDirection: "row", gap: 10, marginBottom: 24 }}>
              <KpiCard
                icon="checkmark-circle"
                label="Attendance"
                value={attPct !== null ? `${attPct}%` : "—"}
                color={attPct === null ? "#6B7280" : attPct >= 75 ? "#10B981" : "#EF4444"}
                bg={colors.card}
                border={colors.border}
                fg={colors.foreground}
                muted={colors.mutedForeground}
              />
              <KpiCard
                icon="card"
                label="Fee Due"
                value={totalDue > 0 ? `PKR ${(totalDue / 1000).toFixed(0)}K` : "Clear"}
                color={totalDue > 0 ? "#EF4444" : "#10B981"}
                bg={colors.card}
                border={colors.border}
                fg={colors.foreground}
                muted={colors.mutedForeground}
              />
              <KpiCard
                icon="school"
                label="Class"
                value={activeChild.className ?? "—"}
                color={P}
                bg={colors.card}
                border={colors.border}
                fg={colors.foreground}
                muted={colors.mutedForeground}
              />
            </View>
          </>
        )}

        {/* Quick Actions */}
        <Text style={[sec.label, { color: colors.mutedForeground }]}>QUICK ACCESS</Text>
        <View style={qa.grid}>
          {QUICK_ACTIONS.map((a) => (
            <Pressable
              key={a.label}
              onPress={() => a.route && router.navigate(a.route as any)}
              style={({ pressed }) => [qa.btn, { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.75 : 1 }]}
            >
              <View style={[qa.iconWrap, { backgroundColor: a.color + "18" }]}>
                <Ionicons name={a.icon as any} size={26} color={a.color} />
              </View>
              <Text style={[qa.label, { color: colors.foreground }]}>{a.label}</Text>
            </Pressable>
          ))}
        </View>

        {/* Children summary (family view) */}
        {students.length > 1 && (
          <>
            <Text style={[sec.label, { color: colors.mutedForeground, marginTop: 24 }]}>FAMILY OVERVIEW</Text>
            <View style={{ gap: 8, marginBottom: 24 }}>
              {students.map((s) => {
                const initials = `${s.firstName[0]}${s.lastName[0]}`.toUpperCase();
                const isActive = s.status === "active";
                return (
                  <Pressable
                    key={s.id}
                    onPress={() => setActiveChild(s)}
                    style={[fc.card, { backgroundColor: colors.card, borderColor: colors.border }]}
                  >
                    <View style={[fc.avatar, { backgroundColor: P + "18" }]}>
                      <Text style={[fc.initials, { color: P }]}>{initials}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[fc.name, { color: colors.foreground }]}>{s.firstName} {s.lastName}</Text>
                      <Text style={[fc.cls, { color: colors.mutedForeground }]}>{s.className ?? "No class"}</Text>
                    </View>
                    <View style={[fc.badge, { backgroundColor: isActive ? "#10B98120" : "#EF444420" }]}>
                      <Text style={[fc.badgeText, { color: isActive ? "#10B981" : "#EF4444" }]}>
                        {isActive ? "Active" : s.status ?? "—"}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {/* Recent Notices */}
        {circulars.length > 0 && (
          <>
            <Text style={[sec.label, { color: colors.mutedForeground }]}>RECENT NOTICES</Text>
            <View style={{ gap: 8, marginBottom: 24 }}>
              {circulars.slice(0, 4).map((c) => (
                <View key={c.id} style={[notif.row, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={[notif.dot, { backgroundColor: P }]} />
                  <Text style={[notif.text, { color: colors.foreground }]} numberOfLines={1}>{c.title}</Text>
                  {c.createdAt && (
                    <Text style={[notif.date, { color: colors.mutedForeground }]}>
                      {new Date(c.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </Text>
                  )}
                </View>
              ))}
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

function KpiCard({ icon, label, value, color, bg, border, fg, muted }: any) {
  return (
    <View style={[kpi.card, { backgroundColor: bg, borderColor: border }]}>
      <View style={[kpi.icon, { backgroundColor: color + "18" }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={[kpi.value, { color: fg }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={[kpi.label, { color: muted }]}>{label}</Text>
    </View>
  );
}

const hero = StyleSheet.create({
  wrap: { backgroundColor: P, paddingHorizontal: 20, paddingBottom: 28, gap: 6 },
  date: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#DDD6FE" },
  title: { fontSize: 24, fontFamily: "Inter_700Bold", color: "#FFF" },
  badge: { flexDirection: "row", alignItems: "center", gap: 5, alignSelf: "flex-start", backgroundColor: "#FFFFFF25", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4, marginTop: 4 },
  badgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: "#FFF" },
});

const sec = StyleSheet.create({
  label: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 1, marginBottom: 12 },
});

const alert = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 12, borderWidth: 1 },
  text: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium" },
});

const kpi = StyleSheet.create({
  card: { flex: 1, borderRadius: 16, borderWidth: 1, padding: 14, alignItems: "center", gap: 6 },
  icon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  value: { fontSize: 18, fontFamily: "Inter_700Bold" },
  label: { fontSize: 11, fontFamily: "Inter_500Medium", textAlign: "center" },
});

const qa = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 8 },
  btn: { width: "47%", borderRadius: 16, borderWidth: 1, padding: 16, alignItems: "center", gap: 8 },
  iconWrap: { width: 50, height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});

const fc = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  initials: { fontSize: 15, fontFamily: "Inter_700Bold" },
  name: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  cls: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
});

const notif = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 14, borderWidth: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  text: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium" },
  date: { fontSize: 11, fontFamily: "Inter_400Regular" },
});
