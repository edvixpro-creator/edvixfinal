import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useChild } from "@/contexts/ChildContext";
import { useColors } from "@/hooks/useColors";
import { ChildSwitcher } from "@/components/ChildSwitcher";
import { apiGet } from "@/utils/api";

const P = "#8B5CF6";

interface FeeInvoice {
  id: string; amount: number; amountPaid: number; netDue: number;
  status: string; description: string; month?: string; dueDate?: string;
  concessionAmount?: number; fineAmount?: number;
}

const STATUS_META: Record<string, { label: string; color: string; bg: string; icon: string }> = {
  paid:    { label: "Paid",    color: "#10B981", bg: "#10B98115", icon: "checkmark-circle" },
  partial: { label: "Partial", color: "#F59E0B", bg: "#F59E0B15", icon: "time" },
  unpaid:  { label: "Unpaid",  color: "#EF4444", bg: "#EF444415", icon: "alert-circle" },
  overdue: { label: "Overdue", color: "#DC2626", bg: "#DC262615", icon: "warning" },
};

type ViewMode = "child" | "family";

export default function ParentFees() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { activeChild, childList } = useChild();
  const [viewMode, setViewMode] = useState<ViewMode>("child");

  const { data: invoices = [], isLoading, refetch, isRefetching } = useQuery<FeeInvoice[]>({
    queryKey: ["fee-invoices"],
    queryFn: () => apiGet("/fee-invoices"),
  });

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;

  const totalAmount = invoices.reduce((s, i) => s + (i.amount ?? 0), 0);
  const totalPaid = invoices.reduce((s, i) => s + (i.amountPaid ?? 0), 0);
  const totalDue = invoices.reduce((s, i) => s + (i.netDue ?? 0), 0);

  const overdueCount = invoices.filter((i) => i.status === "overdue").length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[hdr.wrap, { paddingTop: topPad + 16, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Text style={[hdr.title, { color: colors.foreground }]}>Fees</Text>
          {childList.length > 1 && (
            <View style={[hdr.toggle, { backgroundColor: colors.background }]}>
              {(["child", "family"] as ViewMode[]).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setViewMode(m)}
                  style={[hdr.toggleBtn, viewMode === m && { backgroundColor: P }]}
                >
                  <Text style={[hdr.toggleText, { color: viewMode === m ? "#FFF" : colors.mutedForeground }]}>
                    {m === "child" ? "Child" : "Family"}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </View>

      <ChildSwitcher />

      <FlatList
        data={invoices}
        keyExtractor={(i) => i.id}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={P} />}
        contentContainerStyle={{ padding: 16, paddingBottom: botPad, gap: 10 }}
        ListHeaderComponent={
          <>
            {/* Summary banner */}
            <View style={[summ.card, { backgroundColor: P }]}>
              {overdueCount > 0 && (
                <View style={summ.alertRow}>
                  <Ionicons name="warning" size={14} color="#FDE68A" />
                  <Text style={summ.alertText}>{overdueCount} overdue invoice{overdueCount !== 1 ? "s" : ""} — please clear immediately</Text>
                </View>
              )}
              <View style={{ flexDirection: "row", gap: 4 }}>
                {[
                  { l: "Billed", v: `PKR ${totalAmount.toLocaleString()}` },
                  { l: "Paid", v: `PKR ${totalPaid.toLocaleString()}` },
                  { l: "Due", v: `PKR ${totalDue.toLocaleString()}` },
                ].map((s, i, a) => (
                  <View key={s.l} style={[summ.stat, i < a.length - 1 && summ.bordered]}>
                    <Text style={summ.val}>{s.v}</Text>
                    <Text style={summ.lbl}>{s.l}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Family view breakdown */}
            {viewMode === "family" && childList.length > 1 && (
              <View style={[fam.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Text style={[fam.title, { color: colors.foreground }]}>Family Balance</Text>
                {childList.map((c) => (
                  <View key={c.id} style={[fam.row, { borderTopColor: colors.border }]}>
                    <View style={[fam.avatar, { backgroundColor: P + "15" }]}>
                      <Text style={[fam.avatarText, { color: P }]}>{c.firstName[0]}</Text>
                    </View>
                    <Text style={[fam.name, { color: colors.foreground }]}>{c.firstName}</Text>
                    <Text style={[fam.cls, { color: colors.mutedForeground }]}>{c.className ?? ""}</Text>
                    <View style={{ flex: 1 }} />
                    <Text style={[fam.due, { color: totalDue > 0 ? "#EF4444" : "#10B981" }]}>
                      PKR {totalDue.toLocaleString()}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginTop: 4 }}>
              Invoices ({invoices.length})
            </Text>
          </>
        }
        ListEmptyComponent={
          isLoading ? (
            <ActivityIndicator color={P} style={{ marginTop: 40 }} />
          ) : (
            <View style={{ alignItems: "center", padding: 48, gap: 10 }}>
              <View style={{ width: 64, height: 64, borderRadius: 18, backgroundColor: P + "15", alignItems: "center", justifyContent: "center" }}>
                <Ionicons name="receipt-outline" size={32} color={P} />
              </View>
              <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>No Invoices Found</Text>
              <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center" }}>
                All fee records will appear here once generated by the school.
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const meta = STATUS_META[item.status] ?? STATUS_META.unpaid;
          return (
            <View style={[inv.card, { backgroundColor: colors.card, borderColor: item.status === "overdue" ? "#EF444440" : colors.border }]}>
              <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 10 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[inv.desc, { color: colors.foreground }]} numberOfLines={1}>{item.description}</Text>
                  {item.month && <Text style={[inv.sub, { color: colors.mutedForeground }]}>{item.month}</Text>}
                  {item.dueDate && <Text style={[inv.sub, { color: colors.mutedForeground }]}>Due: {item.dueDate}</Text>}
                </View>
                <View style={[inv.badge, { backgroundColor: meta.bg }]}>
                  <Ionicons name={meta.icon as any} size={11} color={meta.color} />
                  <Text style={[inv.badgeText, { color: meta.color }]}>{meta.label}</Text>
                </View>
              </View>
              <View style={[inv.divider, { backgroundColor: colors.border }]} />
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 10 }}>
                <AmtCol label="Invoice" value={`PKR ${Number(item.amount).toLocaleString()}`} color={colors.foreground} muted={colors.mutedForeground} />
                {(item.concessionAmount ?? 0) > 0 && (
                  <AmtCol label="Discount" value={`-PKR ${Number(item.concessionAmount).toLocaleString()}`} color={P} muted={colors.mutedForeground} />
                )}
                <AmtCol label="Paid" value={`PKR ${Number(item.amountPaid).toLocaleString()}`} color="#10B981" muted={colors.mutedForeground} />
                <AmtCol label="Due" value={`PKR ${Number(item.netDue).toLocaleString()}`} color={item.netDue > 0 ? "#EF4444" : "#10B981"} muted={colors.mutedForeground} bold />
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

function AmtCol({ label, value, color, muted, bold }: { label: string; value: string; color: string; muted: string; bold?: boolean }) {
  return (
    <View style={{ alignItems: "center" }}>
      <Text style={{ fontSize: 10, fontFamily: "Inter_500Medium", color: muted, marginBottom: 2 }}>{label}</Text>
      <Text style={{ fontSize: 12, fontFamily: bold ? "Inter_700Bold" : "Inter_600SemiBold", color }}>{value}</Text>
    </View>
  );
}

const hdr = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1 },
  title: { fontSize: 24, fontFamily: "Inter_700Bold" },
  toggle: { flexDirection: "row", borderRadius: 10, padding: 2 },
  toggleBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  toggleText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
});

const summ = StyleSheet.create({
  card: { borderRadius: 16, padding: 16, marginBottom: 12, gap: 10 },
  alertRow: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#FFFFFF18", borderRadius: 10, padding: 10 },
  alertText: { fontSize: 12, fontFamily: "Inter_500Medium", color: "#FDE68A", flex: 1 },
  stat: { flex: 1, alignItems: "center" },
  bordered: { borderRightWidth: 1, borderRightColor: "#FFFFFF30" },
  val: { fontSize: 13, fontFamily: "Inter_700Bold", color: "#FFF" },
  lbl: { fontSize: 10, fontFamily: "Inter_400Regular", color: "#FFFFFFAA", marginTop: 2 },
});

const fam = StyleSheet.create({
  card: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 4 },
  title: { fontSize: 14, fontFamily: "Inter_700Bold", marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 10, borderTopWidth: 1 },
  avatar: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 12, fontFamily: "Inter_700Bold" },
  name: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  cls: { fontSize: 11, fontFamily: "Inter_400Regular" },
  due: { fontSize: 13, fontFamily: "Inter_700Bold" },
});

const inv = StyleSheet.create({
  card: { borderRadius: 14, borderWidth: 1, padding: 14 },
  desc: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  sub: { fontSize: 11, fontFamily: "Inter_400Regular" },
  badge: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  badgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  divider: { height: 1 },
});
