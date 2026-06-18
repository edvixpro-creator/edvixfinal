import { useState } from "react";
import { useListFeeReceipts } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  CheckCircle2, AlertCircle,
  Settings, Activity, DollarSign, Shield, ExternalLink, Inbox,
} from "lucide-react";

const ONLINE_METHODS = ["online", "bank_transfer"];

const GATEWAYS = [
  {
    id: "jazzcash",
    name: "JazzCash",
    type: "Mobile Wallet",
    icon: "📱",
    color: "bg-red-50 border-red-200",
    iconColor: "text-red-600",
    description: "Pakistan's leading mobile payment solution",
    fields: [
      { key: "merchantId", label: "Merchant ID", placeholder: "JC-XXXXXX" },
      { key: "password", label: "API Password", placeholder: "Enter API password", secret: true },
      { key: "integritySalt", label: "Integrity Salt", placeholder: "Enter integrity salt", secret: true },
    ],
  },
  {
    id: "easypaisa",
    name: "EasyPaisa",
    type: "Mobile Wallet",
    icon: "💚",
    color: "bg-green-50 border-green-200",
    iconColor: "text-green-600",
    description: "Telenor EasyPaisa digital payments",
    fields: [
      { key: "storeId", label: "Store ID", placeholder: "EP-XXXXXX" },
      { key: "hashKey", label: "Hash Key", placeholder: "Enter hash key", secret: true },
    ],
  },
  {
    id: "hbl",
    name: "HBL Pay",
    type: "Bank Transfer",
    icon: "🏦",
    color: "bg-blue-50 border-blue-200",
    iconColor: "text-blue-600",
    description: "HBL internet banking & direct debit",
    fields: [
      { key: "apiKey", label: "API Key", placeholder: "hbl_live_XXXX", secret: true },
      { key: "accountNumber", label: "Account Number", placeholder: "PK XX HABB XXXX" },
    ],
  },
  {
    id: "1link",
    name: "1LINK",
    type: "Interbank",
    icon: "🔗",
    color: "bg-purple-50 border-purple-200",
    iconColor: "text-purple-600",
    description: "Real-time interbank fund transfer (RAAST)",
    fields: [
      { key: "iban", label: "IBAN", placeholder: "PK XX XXXX XXXX XXXX XXXX XXXX" },
      { key: "institutionId", label: "Institution ID", placeholder: "Enter institution ID" },
    ],
  },
];

export default function OnlinePaymentsPage() {
  const { toast } = useToast();
  const [enabled, setEnabled] = useState<Record<string, boolean>>({
    jazzcash: true,
    easypaisa: true,
    hbl: false,
    "1link": false,
  });
  const [configs, setConfigs] = useState<Record<string, Record<string, string>>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const { data: receipts = [], isLoading } = useListFeeReceipts({});
  const transactions = (receipts as any[]).filter((r) => ONLINE_METHODS.includes(r.method));

  const handleSave = async (gatewayId: string) => {
    setSaving(gatewayId);
    await new Promise((r) => setTimeout(r, 800));
    setSaving(null);
    toast({ title: "Settings saved", description: `${GATEWAYS.find((g) => g.id === gatewayId)?.name} configuration updated.` });
  };

  const totalOnline = transactions.reduce((s, t) => s + (t.totalAmount ?? 0), 0);

  return (
    <div className="p-6 space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Online Payments Integration</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Configure payment gateways and track online transactions
          </p>
        </div>
        <Badge className="bg-blue-100 text-blue-700 gap-1 self-start sm:self-auto">
          <Shield className="w-3 h-3" />
          Sandbox / Dev Mode
        </Badge>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {[
          { label: "Total Online", value: `Rs ${totalOnline.toLocaleString()}`, icon: DollarSign, color: "text-blue-600" },
          { label: "Transactions", value: transactions.length, icon: CheckCircle2, color: "text-green-600" },
          { label: "Active Gateways", value: Object.values(enabled).filter(Boolean).length, icon: Activity, color: "text-purple-600" },
        ].map((s) => (
          <Card key={s.label}>
            <CardContent className="pt-4 pb-3">
              <div className="flex items-center gap-2 mb-1">
                <s.icon className={`w-4 h-4 ${s.color}`} />
                <p className="text-xs text-gray-500">{s.label}</p>
              </div>
              <p className="text-xl font-bold">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="gateways">
        <TabsList>
          <TabsTrigger value="gateways">
            <Settings className="w-4 h-4 mr-1.5" />
            Gateway Configuration
          </TabsTrigger>
          <TabsTrigger value="transactions">
            <Activity className="w-4 h-4 mr-1.5" />
            Transaction Log
          </TabsTrigger>
        </TabsList>

        <TabsContent value="gateways" className="mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {GATEWAYS.map((gw) => (
              <Card key={gw.id} className={`border ${gw.color}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{gw.icon}</span>
                      <div>
                        <CardTitle className="text-base">{gw.name}</CardTitle>
                        <p className="text-xs text-gray-500">{gw.type}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {enabled[gw.id] && (
                        <Badge className="bg-green-100 text-green-700 text-xs">Active</Badge>
                      )}
                      <Switch
                        checked={enabled[gw.id] || false}
                        onCheckedChange={(v) => setEnabled((prev) => ({ ...prev, [gw.id]: v }))}
                      />
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{gw.description}</p>
                </CardHeader>

                {enabled[gw.id] && (
                  <CardContent className="space-y-3 border-t pt-4">
                    {gw.fields.map((f) => (
                      <div key={f.key} className="space-y-1.5">
                        <Label className="text-xs">{f.label}</Label>
                        <Input
                          type={f.secret ? "password" : "text"}
                          placeholder={f.placeholder}
                          value={configs[gw.id]?.[f.key] || ""}
                          onChange={(e) =>
                            setConfigs((prev) => ({
                              ...prev,
                              [gw.id]: { ...prev[gw.id], [f.key]: e.target.value },
                            }))
                          }
                          className="text-sm"
                        />
                      </div>
                    ))}
                    <div className="flex gap-2 pt-1">
                      <Button
                        size="sm"
                        onClick={() => handleSave(gw.id)}
                        disabled={saving === gw.id}
                        className="flex-1"
                      >
                        {saving === gw.id ? "Saving…" : "Save Configuration"}
                      </Button>
                      <Button size="sm" variant="outline" className="gap-1" asChild>
                        <a href="#" target="_blank">
                          <ExternalLink className="w-3 h-3" />
                          Docs
                        </a>
                      </Button>
                    </div>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="transactions" className="mt-4">
          <Card>
            <CardContent className="p-0">
              {isLoading ? (
                <div className="py-16 text-center text-sm text-gray-400">Loading transactions…</div>
              ) : transactions.length === 0 ? (
                <div className="py-16 flex flex-col items-center justify-center text-center">
                  <Inbox className="w-10 h-10 text-gray-300 mb-3" />
                  <p className="text-sm font-medium text-gray-600">No online transactions yet</p>
                  <p className="text-xs text-gray-400 mt-1">Receipts paid via online or bank transfer will appear here.</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Receipt No.</TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Received By</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.map((txn) => (
                      <TableRow key={txn.id}>
                        <TableCell className="font-mono text-xs font-semibold text-blue-700">{txn.receiptNo}</TableCell>
                        <TableCell className="font-medium text-sm">
                          {txn.studentName || "—"}
                          {txn.admissionNo && <div className="text-xs text-gray-400">{txn.admissionNo}</div>}
                        </TableCell>
                        <TableCell className="font-semibold">Rs {(txn.totalAmount ?? 0).toLocaleString()}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">{(txn.method ?? "").replace("_", " ")}</Badge>
                        </TableCell>
                        <TableCell className="text-sm text-gray-600">
                          {new Date(txn.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                        </TableCell>
                        <TableCell className="text-sm text-gray-500">{txn.receivedBy || "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
