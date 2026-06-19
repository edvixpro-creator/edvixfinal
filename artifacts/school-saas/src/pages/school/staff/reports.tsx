import { BarChart2, FileText, TrendingUp, Users, Clock, PieChart, Calendar, Award } from "lucide-react";

const PLANNED_REPORTS = [
  { icon: Users, label: "Staff Headcount Report", desc: "Total staff by department, role, and status" },
  { icon: TrendingUp, label: "Attendance Summary", desc: "Monthly attendance rates per staff member" },
  { icon: BarChart2, label: "Performance Overview", desc: "Assessment scores and grade distribution" },
  { icon: FileText, label: "Payroll Summary", desc: "Salary breakdowns, deductions, and net pay" },
  { icon: Clock, label: "Leave Utilization", desc: "Leave taken vs. remaining per employee" },
  { icon: PieChart, label: "Department Analytics", desc: "Staff distribution across departments" },
  { icon: Calendar, label: "Joining & Exit Report", desc: "New hires and separations by period" },
  { icon: Award, label: "Top Performers", desc: "Ranked staff by assessment results" },
];

export default function StaffReportsPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-indigo-50/40 flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-16">
        <div className="w-full max-w-3xl">
          {/* Hero */}
          <div className="text-center mb-12">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 shadow-lg shadow-indigo-200 mb-6">
              <BarChart2 className="w-9 h-9 text-white" />
            </div>
            <div className="inline-flex items-center gap-2 bg-amber-100 text-amber-700 text-xs font-semibold px-3 py-1 rounded-full mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
              Coming Soon
            </div>
            <h1 className="text-3xl font-bold text-slate-800 mb-3">Staff Reports</h1>
            <p className="text-slate-500 max-w-md mx-auto text-sm leading-relaxed">
              Comprehensive HR analytics and reporting tools are in development. Here's a preview of what's coming.
            </p>
          </div>

          {/* Planned reports grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {PLANNED_REPORTS.map(({ icon: Icon, label, desc }) => (
              <div
                key={label}
                className="flex items-start gap-4 bg-white/80 backdrop-blur-sm border border-slate-100 rounded-xl p-4 shadow-sm opacity-70 select-none"
              >
                <div className="flex-shrink-0 w-9 h-9 rounded-lg bg-indigo-50 flex items-center justify-center">
                  <Icon className="w-4 h-4 text-indigo-500" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-700">{label}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Footer note */}
          <p className="text-center text-xs text-slate-400 mt-10">
            We're building these reports right now. They'll appear here automatically once ready.
          </p>
        </div>
      </div>
    </div>
  );
}
