import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { Staff } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  Bell, BellOff, CheckCheck, TrendingUp, Clock, AlertTriangle,
  CalendarClock, User, ChevronRight, Info,
} from "lucide-react";

const apiFetch = async (path: string, opts?: RequestInit) => {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
  if (!res.ok) throw new Error(await res.text());
  if (res.status === 204) return null;
  return res.json();
};

const fmt = (n?: number | null) => "Rs " + Math.round(n ?? 0).toLocaleString("en-PK");

function daysUntil(dateStr: string): number {
  const target = new Date(dateStr);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function relativeTime(isoStr: string): string {
  const ms = Date.now() - new Date(isoStr).getTime();
  const mins = Math.floor(ms / 60000);
  const hrs = Math.floor(mins / 60);
  const days = Math.floor(hrs / 24);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (hrs < 24) return `${hrs}h ago`;
  if (days < 30) return `${days}d ago`;
  return new Date(isoStr).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });
}

const ROLE_COLORS: Record<string, string> = {
  employee: "bg-blue-100 text-blue-700",
  hr:       "bg-purple-100 text-purple-700",
  admin:    "bg-amber-100 text-amber-700",
};

const ROLE_LABELS: Record<string, string> = {
  employee: "Employee",
  hr:       "HR",
  admin:    "Admin",
};

interface AlertRow {
  staff_id: string;
  next_increment_date: string;
  current_salary: number;
  increment_date: string;
  reason: string | null;
  first_name: string;
  last_name: string;
  designation: string | null;
  department: string | null;
}

interface NotifRow {
  id: string;
  staffId: string;
  type: string;
  recipientRole: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  staffFirstName: string | null;
  staffLastName: string | null;
  staffDesignation: string | null;
}

export default function IncrementNotifications({ staff }: { staff: Staff[] }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = useState("alerts");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  const { data: alerts = [] } = useQuery<AlertRow[]>({
    queryKey: ["increment-alerts"],
    queryFn: () => apiFetch("/api/payroll/increment-alerts"),
  });

  const { data: notifications = [] } = useQuery<NotifRow[]>({
    queryKey: ["increment-notifications"],
    queryFn: () => apiFetch("/api/payroll/increment-notifications"),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/payroll/increment-notifications/${id}/read`, { method: "PATCH" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["increment-notifications"] }),
  });

  const markAllRead = useMutation({
    mutationFn: () => apiFetch("/api/payroll/increment-notifications/mark-all-read", { method: "PATCH" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["increment-notifications"] });
      toast({ title: "All notifications marked as read" });
    },
  });

  const today = new Date();
  const thisMonthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  const next30 = new Date(today); next30.setDate(today.getDate() + 30);

  const dueThisMonth = useMemo(() =>
    alerts.filter(a => {
      const d = new Date(a.next_increment_date);
      return d >= today && d <= thisMonthEnd;
    }), [alerts]);

  const dueNext30 = useMemo(() =>
    alerts.filter(a => {
      const d = new Date(a.next_increment_date);
      return d >= today && d <= next30;
    }), [alerts]);

  const overdue = useMemo(() =>
    alerts.filter(a => new Date(a.next_increment_date) < today), [alerts]);

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const filteredNotifs = useMemo(() =>
    notifications.filter(n => roleFilter === "all" || n.recipientRole === roleFilter),
    [notifications, roleFilter]);

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="p-3">
            <p className="text-xs text-muted-foreground">Total Notifications</p>
            <p className="text-2xl font-bold">{notifications.length}</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-red-500">
          <CardContent className="p-3">
            <p className="text-xs text-muted-foreground">Unread</p>
            <p className="text-2xl font-bold text-red-600">{unreadCount}</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="p-3">
            <p className="text-xs text-muted-foreground">Due This Month</p>
            <p className="text-2xl font-bold text-amber-600">{dueThisMonth.length}</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-green-500">
          <CardContent className="p-3">
            <p className="text-xs text-muted-foreground">Due in 30 Days</p>
            <p className="text-2xl font-bold text-green-600">{dueNext30.length}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="h-auto flex-wrap gap-1 bg-muted p-1">
          <TabsTrigger value="alerts" className="text-xs flex items-center gap-1.5">
            <CalendarClock size={13} /> Upcoming Alerts
            {(dueThisMonth.length + overdue.length) > 0 && (
              <span className="ml-1 bg-red-500 text-white rounded-full text-[10px] px-1.5 leading-4">
                {dueThisMonth.length + overdue.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="feed" className="text-xs flex items-center gap-1.5">
            <Bell size={13} /> Notification Feed
            {unreadCount > 0 && (
              <span className="ml-1 bg-red-500 text-white rounded-full text-[10px] px-1.5 leading-4">
                {unreadCount}
              </span>
            )}
          </TabsTrigger>
        </TabsList>

        {/* ── Upcoming Alerts ── */}
        <TabsContent value="alerts" className="mt-4 space-y-4">
          {overdue.length > 0 && (
            <Card className="border-red-200 bg-red-50">
              <CardHeader className="pb-2 pt-3 px-4">
                <CardTitle className="text-sm text-red-700 flex items-center gap-2">
                  <AlertTriangle size={15} /> Overdue Increments ({overdue.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-3">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Staff</TableHead>
                      <TableHead>Designation</TableHead>
                      <TableHead>Current Salary</TableHead>
                      <TableHead>Was Due</TableHead>
                      <TableHead>Days Overdue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {overdue.map(a => {
                      const d = Math.abs(daysUntil(a.next_increment_date));
                      return (
                        <TableRow key={a.staff_id}>
                          <TableCell className="font-medium text-sm">
                            {a.first_name} {a.last_name}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{a.designation ?? "—"}</TableCell>
                          <TableCell className="text-sm">{fmt(a.current_salary)}</TableCell>
                          <TableCell className="text-sm">{a.next_increment_date}</TableCell>
                          <TableCell>
                            <Badge variant="destructive">{d} day{d !== 1 ? "s" : ""} overdue</Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm flex items-center gap-2">
                <Clock size={15} className="text-amber-500" /> Upcoming Increments
                <span className="text-muted-foreground font-normal">— next 30 days</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              {alerts.filter(a => new Date(a.next_increment_date) >= today).length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <CalendarClock size={36} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No upcoming increments scheduled.</p>
                  <p className="text-xs mt-1">Set a "Next Increment Date" when adding an increment to enable alerts.</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Staff</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead>Current Salary</TableHead>
                      <TableHead>Increment Due</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Suggested Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {alerts
                      .filter(a => new Date(a.next_increment_date) >= today)
                      .sort((a, b) => a.next_increment_date.localeCompare(b.next_increment_date))
                      .map(a => {
                        const d = daysUntil(a.next_increment_date);
                        const isThisMonth = new Date(a.next_increment_date) <= thisMonthEnd;
                        return (
                          <TableRow key={a.staff_id}>
                            <TableCell>
                              <div className="font-medium text-sm">{a.first_name} {a.last_name}</div>
                              <div className="text-xs text-muted-foreground">{a.designation ?? "—"}</div>
                            </TableCell>
                            <TableCell className="text-sm">{a.department ?? "—"}</TableCell>
                            <TableCell className="text-sm">{fmt(a.current_salary)}</TableCell>
                            <TableCell className="text-sm font-medium">{a.next_increment_date}</TableCell>
                            <TableCell>
                              {isThisMonth ? (
                                <Badge className="bg-amber-100 text-amber-700 border-amber-200">
                                  Due this month
                                </Badge>
                              ) : d <= 7 ? (
                                <Badge className="bg-orange-100 text-orange-700 border-orange-200">
                                  In {d} day{d !== 1 ? "s" : ""}
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-muted-foreground">
                                  In {d} day{d !== 1 ? "s" : ""}
                                </Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <span className="text-xs text-blue-600 flex items-center gap-1">
                                <TrendingUp size={12} /> Review & Process
                              </span>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── Notification Feed ── */}
        <TabsContent value="feed" className="mt-4">
          <Card>
            <CardHeader className="pb-2 pt-3 px-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Bell size={15} /> Notification Feed
                </CardTitle>
                <div className="flex items-center gap-2">
                  <div className="flex gap-1">
                    {["all", "employee", "hr", "admin"].map(r => (
                      <Button
                        key={r}
                        size="sm"
                        variant={roleFilter === r ? "default" : "outline"}
                        className="h-6 text-[11px] px-2"
                        onClick={() => setRoleFilter(r)}
                      >
                        {r === "all" ? "All" : ROLE_LABELS[r]}
                      </Button>
                    ))}
                  </div>
                  {unreadCount > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 text-[11px] px-2 gap-1"
                      onClick={() => markAllRead.mutate()}
                      disabled={markAllRead.isPending}
                    >
                      <CheckCheck size={11} /> Mark all read
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              {filteredNotifs.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <BellOff size={36} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No notifications yet.</p>
                  <p className="text-xs mt-1">Notifications are created automatically when an increment is approved.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredNotifs.map(n => (
                    <div
                      key={n.id}
                      className={`rounded-lg border p-3 transition-colors ${n.isRead ? "bg-white" : "bg-blue-50 border-blue-200"}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 flex-1 min-w-0">
                          <div className={`mt-0.5 flex-shrink-0 p-1.5 rounded-full ${n.isRead ? "bg-gray-100" : "bg-blue-100"}`}>
                            <TrendingUp size={13} className={n.isRead ? "text-gray-500" : "text-blue-600"} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className={`text-sm font-medium ${n.isRead ? "text-gray-700" : "text-gray-900"}`}>
                                {n.title}
                              </p>
                              <Badge className={`text-[10px] px-1.5 py-0 ${ROLE_COLORS[n.recipientRole] ?? "bg-gray-100 text-gray-700"}`}>
                                {ROLE_LABELS[n.recipientRole] ?? n.recipientRole}
                              </Badge>
                              {!n.isRead && (
                                <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" />
                              )}
                            </div>
                            {n.staffFirstName && (
                              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                                <User size={10} /> {n.staffFirstName} {n.staffLastName}
                                {n.staffDesignation && ` · ${n.staffDesignation}`}
                              </p>
                            )}
                            <p className={`text-xs mt-1 ${expanded === n.id ? "" : "line-clamp-2"} ${n.isRead ? "text-gray-500" : "text-gray-700"}`}>
                              {n.message}
                            </p>
                            {n.message.length > 120 && (
                              <button
                                className="text-[11px] text-blue-600 hover:underline mt-0.5"
                                onClick={() => setExpanded(expanded === n.id ? null : n.id)}
                              >
                                {expanded === n.id ? "Show less" : "Show more"}
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1 flex-shrink-0">
                          <p className="text-[11px] text-muted-foreground whitespace-nowrap">{relativeTime(n.createdAt)}</p>
                          {!n.isRead && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-5 text-[10px] px-1.5 text-blue-600 hover:text-blue-800"
                              onClick={() => markRead.mutate(n.id)}
                            >
                              Mark read
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
