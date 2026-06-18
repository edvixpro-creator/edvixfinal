import { CATEGORIES, STATUSES } from "./event-dialog";
import { Bell, Shield, Info } from "lucide-react";

export default function CalendarSettings() {
  return (
    <div className="p-5 space-y-6 max-w-3xl">
      <div>
        <h1 className="text-lg font-bold text-[#1e3a5f]">Calendar Settings</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Manage event categories, visibility rules, and notification preferences.</p>
      </div>

      {/* Event Categories */}
      <div className="bg-white rounded-xl border">
        <div className="px-4 py-3 border-b">
          <h2 className="text-sm font-bold text-[#1e3a5f]">Event Categories</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Each category has a unique color used across all calendar views.</p>
        </div>
        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {CATEGORIES.map(cat => (
            <div key={cat.id} className="flex items-center gap-3 p-3 rounded-lg border" style={{ background: cat.bg }}>
              <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: cat.color }}>
                <div className="w-3 h-3 rounded-full bg-white opacity-80" />
              </div>
              <div>
                <div className="text-sm font-semibold" style={{ color: cat.color }}>{cat.label}</div>
                <div className="text-[10px] text-gray-400 font-mono">{cat.id}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Event Statuses */}
      <div className="bg-white rounded-xl border">
        <div className="px-4 py-3 border-b">
          <h2 className="text-sm font-bold text-[#1e3a5f]">Event Statuses</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Track the lifecycle of every event.</p>
        </div>
        <div className="p-4 flex flex-wrap gap-3">
          {STATUSES.map(st => (
            <div key={st.id} className="flex items-center gap-2 px-4 py-2.5 rounded-lg border" style={{ background: st.color + "10" }}>
              <div className="w-2 h-2 rounded-full" style={{ background: st.color }} />
              <span className="text-sm font-semibold" style={{ color: st.color }}>{st.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Visibility Rules */}
      <div className="bg-white rounded-xl border">
        <div className="px-4 py-3 border-b flex items-center gap-2">
          <Shield size={14} className="text-[#1e3a5f]" />
          <h2 className="text-sm font-bold text-[#1e3a5f]">Visibility Rules</h2>
        </div>
        <div className="p-4 space-y-3">
          {[
            { role: "School Admin", desc: "Full access — can create, edit, and delete all events.", icon: "👤" },
            { role: "Teachers", desc: "Can view events marked visible to teachers. Cannot create events by default.", icon: "🧑‍🏫" },
            { role: "Students", desc: "Can view academic and school events marked visible to students.", icon: "🎒" },
            { role: "Parents", desc: "Can view holiday, PTM, and events marked visible to parents.", icon: "👪" },
          ].map(r => (
            <div key={r.role} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
              <div className="text-lg">{r.icon}</div>
              <div>
                <div className="text-sm font-semibold text-gray-700">{r.role}</div>
                <div className="text-xs text-gray-500 mt-0.5">{r.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Notifications */}
      <div className="bg-white rounded-xl border">
        <div className="px-4 py-3 border-b flex items-center gap-2">
          <Bell size={14} className="text-[#1e3a5f]" />
          <h2 className="text-sm font-bold text-[#1e3a5f]">Notifications</h2>
        </div>
        <div className="p-4">
          <div className="flex items-start gap-3 bg-blue-50 rounded-lg p-3 border border-blue-100">
            <Info size={15} className="text-blue-500 mt-0.5 shrink-0" />
            <p className="text-xs text-blue-700">
              Event notifications (Email, SMS, and Parent App alerts) are sent through the <strong>Communications</strong> module.
              Go to <strong>Circulars / Announcements</strong> to send event reminders to specific audiences.
            </p>
          </div>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { label: "In-App Alerts", status: "Active", icon: "🔔" },
              { label: "Email Notifications", status: "Via Comms Module", icon: "📧" },
              { label: "SMS Reminders", status: "Via Comms Module", icon: "📱" },
            ].map(n => (
              <div key={n.label} className="p-3 rounded-lg border bg-gray-50">
                <div className="text-base mb-1">{n.icon}</div>
                <div className="text-xs font-semibold text-gray-700">{n.label}</div>
                <div className="text-[10px] text-gray-400 mt-0.5">{n.status}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
