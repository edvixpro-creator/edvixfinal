import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { useQuery } from "@tanstack/react-query";
import { ActivityIndicator, FlatList, Platform, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { apiGet } from "@/utils/api";

interface FeeInvoice {
  id: string; amount: number; amountPaid: number; netDue: number;
  status: string; description: string; month?: string; dueDate?: string;
  concessionAmount: number; fineAmount: number;
}

const STATUS_META: Record<string, { label: string; color: string; bg: string }> = {
  paid:    { label: "Paid",    color: "#10B981", bg: "#10B98120" },
  partial: { label: "Partial", color: "#F59E0B", bg: "#F59E0B20" },
  unpaid:  { label: "Unpaid",  color: "#EF4444", bg: "#EF444420" },
  overdue: { label: "Overdue", color: "#DC2626", bg: "#DC262620" },
};

export default function ParentFees() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const { data: invoices = [], isLoading, refetch, isRefetching } = useQuery<FeeInvoice[]>({
    queryKey: ["fee-invoices"],
    queryFn: () => apiGet("/fee-invoices"),
  });

  const totalAmount = invoices.reduce((s, i) => s + (i.amount ?? 0), 0);
  const totalPaid = invoices.reduce((s, i) => s + (i.amountPaid ?? 0), 0);
  const totalDue = invoices.reduce((s, i) => s + (i.netDue ?? 0), 0);

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 0);
  const botPad = insets.bottom + (Platform.OS === "web" ? 34 : 0) + 90;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[hdr.wrap, { paddingTop: topPad + 16, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[hdr.title, { color: colors.foreground }]}>Fee Statement</Text>
      </View>

      <FlatList
        data={invoices}
        keyExtractor={(i) => i.id}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />}
        contentContainerStyle={{ padding: 16, paddingBottom: botPad, gap: 10 }}
        ListHeaderComponent={
          <>
            {/* Summary */}
            <View style={[summary.card, { backgroundColor: colors.primary }]}>
              <Text style={summary.heading}>Fee Summary</Text>
              <View style={summary.row}>
                {[
                  { l: "Total Billed", v: `PKR ${totalAmount.toLocaleString()}` },
                  { l: "Paid", v: `PKR ${totalPaid.toLocaleString()}` },
                  { l: "Balance Due", v: `PKR ${totalDue.toLocaleString()}` },
                ].map((s, i, a) => (
                  <View key={s.l} style={[summary.stat, i < a.length - 1 && { borderRightWidth: 1, borderRightColor: "rgba(255,255,255,0.3)" }]}>
                    <Text style={summary.val}>{s.v}</Text>
                    <Text style={summary.lbl}>{s.l}</Text>
                  </View>
                ))}
              </View>
            </View>

            <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 4, marginTop: 8 }}>
              Invoices ({invoices.length})
            </Text>
          </>
        }
        ListEmptyComponent={
          isLoading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} /> : (
            <View style={{ alignItems: "center", padding: 40, gap: 8 }}>
              <Ionicons name="receipt-outline" size={48} color={colors.mutedForeground} />
              <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_500Medium" }}>No invoices found</Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const meta = STATUS_META[item.status] ?? STATUS_META.unpaid;
          return (
            <View style={[invCard.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                <View style={{ flex: 1 }}>
                  <Text style={[invCard.desc, { color: colors.foreground }]} numberOfLines={1}>{item.description}</Text>
                  {item.month && <Text style={[invCard.month, { color: colors.mutedForeground }]}>{item.month}</Text>}
                </View>
                <View style={[invCard.badge, { backgroundColor: meta.bg }]}>
                  <Text style={[invCard.badgeText, { color: meta.color }]}>{meta.label}</Text>
                </View>
              </View>
              <View style={[invCard.divider, { backgroundColor: colors.border }]} />
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 8 }}>
                <View>
                  <Text style={[invCard.amtLabel, { color: colors.mutedForeground }]}>Invoice</Text>
                  <Text style={[invCard.amt, { color: colors.foreground }]}>PKR {Number(item.amount).toLocaleString()}</Text>
                </View>
                {item.concessionAmount > 0 && (
                  <View>
                    <Text style={[invCard.amtLabel, { color: colors.mutedForeground }]}>Discount</Text>
                    <Text style={[invCard.amt, { color: "#8B5CF6" }]}>- PKR {Number(item.concessionAmount).toLocaleString()}</Text>
                  </View>
                )}
                <View>
                  <Text style={[invCard.amtLabel, { color: colors.mutedForeground }]}>Paid</Text>
                  <Text style={[invCard.amt, { color: "#10B981" }]}>PKR {Number(item.amountPaid).toLocaleString()}</Text>
                </View>
                <View>
                  <Text style={[invCard.amtLabel, { color: colors.mutedForeground }]}>Due</Text>
                  <Text style={[invCard.amt, { color: item.netDue > 0 ? "#EF4444" : "#10B981", fontFamily: "Inter_700Bold" }]}>PKR {Number(item.netDue).toLocaleString()}</Text>
                </View>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const hdr = StyleSheet.create({ wrap: { paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1 }, title: { fontSize: 24, fontFamily: "Inter_700Bold" } });

const summary = StyleSheet.create({
  card: { borderRadius: 16, padding: 20, marginBottom: 16 },
  heading: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "rgba(255,255,255,0.8)", marginBottom: 12 },
  row: { flexDirection: "row" },
  stat: { flex: 1, alignItems: "center" },
  val: { fontSize: 14, fontFamily: "Inter_700Bold", color: "#FFF" },
  lbl: { fontSize: 11, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.75)", marginTop: 2 },
});

const invCard = StyleSheet.create({
  card: { borderRadius: 14, borderWidth: 1, padding: 14 },
  desc: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  month: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
  badgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  divider: { height: 1, marginVertical: 2 },
  amtLabel: { fontSize: 10, fontFamily: "Inter_500Medium", marginBottom: 2 },
  amt: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
});
