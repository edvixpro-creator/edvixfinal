import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { useColors } from "@/hooks/useColors";
import { apiGet } from "@/utils/api";

interface FeeInvoice { id: string; amount: number; amountPaid: number; netDue: number; status: string; description: string; month?: string }
interface StudentItem { id: string; firstName: string; lastName: string; className?: string; status?: string }

export default function ParentDashboard() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const { data: students = [], isLoading: stuLoading, refetch, isRefetching } = useQuery<StudentItem[]>({
    queryKey: ["students-parent"],
    queryFn: () => apiGet("/students"),
  });

  const { data: invoices = [], isLoading: invLoading } = useQuery<FeeInvoice[]>({
    queryKey: ["fee-invoices"],
    queryFn: () => apiGet("/fee-invoices"),
  });

  const totalDue = invoices.reduce((s, i) => s + (i.netDue ?? 0), 0);
  const totalPaid = invoices.reduce((s, i) => s + (i.amountPaid ?? 0), 0);
  const unpaidCount = invoices.filter((i) => i.status === "unpaid" || i.status === "overdue").length;

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ paddingTop: topPad + 20, paddingBottom: botPad, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
    >
      <View style={{ marginBottom: 20 }}>
        <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>
          {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
        </Text>
        <Text style={{ fontSize: 26, fontFamily: "Inter_700Bold", color: colors.foreground, marginTop: 2 }}>
          Hello, {user?.firstName || "Parent"} 👋
        </Text>
      </View>

      <View style={[roleBadge.wrap, { backgroundColor: "#8B5CF620", borderColor: "#8B5CF640" }]}>
        <Ionicons name="people" size={14} color="#8B5CF6" />
        <Text style={[roleBadge.text, { color: "#7C3AED" }]}>Parent Portal</Text>
      </View>

      {/* Fee summary */}
      <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginTop: 24, marginBottom: 12 }}>Fee Status</Text>
      {invLoading ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <View style={[feeCard.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={feeCard.row}>
            {[
              { label: "Total Paid", value: `PKR ${totalPaid.toLocaleString()}`, color: "#10B981" },
              { label: "Total Due", value: `PKR ${totalDue.toLocaleString()}`, color: unpaidCount > 0 ? "#EF4444" : "#10B981" },
              { label: "Pending", value: `${unpaidCount} invoice${unpaidCount !== 1 ? "s" : ""}`, color: unpaidCount > 0 ? "#F59E0B" : "#10B981" },
            ].map((stat, i, arr) => (
              <View key={stat.label} style={[feeCard.stat, i < arr.length - 1 && { borderRightWidth: 1, borderRightColor: colors.border }]}>
                <Text style={[feeCard.val, { color: stat.color }]}>{stat.value}</Text>
                <Text style={[feeCard.lbl, { color: colors.mutedForeground }]}>{stat.label}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Children */}
      <Text style={{ fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginTop: 24, marginBottom: 12 }}>
        Children ({students.length})
      </Text>
      {stuLoading ? (
        <ActivityIndicator color={colors.primary} />
      ) : students.length === 0 ? (
        <View style={{ alignItems: "center", padding: 32, gap: 8 }}>
          <Ionicons name="people-outline" size={40} color={colors.mutedForeground} />
          <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_500Medium" }}>No children linked</Text>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {students.slice(0, 5).map((s) => (
            <View key={s.id} style={[childCard.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[childCard.avatar, { backgroundColor: "#8B5CF620" }]}>
                <Text style={[childCard.initials, { color: "#8B5CF6" }]}>{s.firstName[0]}{s.lastName[0]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[childCard.name, { color: colors.foreground }]}>{s.firstName} {s.lastName}</Text>
                <Text style={[childCard.sub, { color: colors.mutedForeground }]}>{s.className ?? "No class assigned"}</Text>
              </View>
              <View style={[childCard.badge, { backgroundColor: s.status === "active" ? "#10B98120" : "#EF444420" }]}>
                <Text style={{ fontSize: 11, fontFamily: "Inter_600SemiBold", color: s.status === "active" ? "#10B981" : "#EF4444" }}>
                  {s.status === "active" ? "Active" : s.status ?? "—"}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const roleBadge = StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1 },
  text: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});

const feeCard = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, overflow: "hidden" },
  row: { flexDirection: "row" },
  stat: { flex: 1, padding: 16, alignItems: "center" },
  val: { fontSize: 15, fontFamily: "Inter_700Bold", marginBottom: 4 },
  lbl: { fontSize: 11, fontFamily: "Inter_500Medium" },
});

const childCard = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  initials: { fontSize: 16, fontFamily: "Inter_700Bold" },
  name: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  sub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
});
