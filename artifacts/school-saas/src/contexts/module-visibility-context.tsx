import React, { createContext, useContext, useCallback, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

export type ModuleVisibilityMap = Record<string, Record<string, boolean>>;

export const MODULE_DEFAULTS: ModuleVisibilityMap = {
  admin: {
    // dashboard widgets — Student & Staff Stats
    stat_active_students: true,
    stat_active_staff: true,
    stat_families: true,
    stat_transporters: true,
    // dashboard widgets — Daily Stats
    stat_today_fee: true,
    stat_today_expenses: true,
    stat_new_admissions: true,
    stat_withdrawals: true,
    // dashboard widgets — Fee Statistics
    fee_total_amount: true,
    fee_bad_debts: true,
    fee_received: true,
    fee_defaulters_count: true,
    // dashboard widgets — Fee Charts
    fee_defaulters_chart: true,
    fee_breakdown_chart: true,
    // dashboard widgets — Other panels
    payroll_overview: true,
    attendance_student: true,
    attendance_staff: true,
    syllabus_completion: true,
    upcoming_ptms: true,
    quick_actions: true,
    staff_assessment: true,
    recent_announcements: true,
    // sidebar modules
    front_desk: true,
    students: true,
    hr_staff: true,
    classes: true,
    attendance: true,
    fee: true,
    examination: true,
    curriculum: true,
    performance_tests: true,
    timetable: true,
    date_sheet: true,
    payroll: true,
    accounting: true,
    activity_calendar: true,
    ptm: true,
    circulars: true,
    user_management: true,
    campus_setting: true,
    module_manager: true,
    messages: true,
    announcements: true,
    subscription: true,
  },
  teacher: {
    classes: true,
    attendance: true,
    grades: true,
    curriculum: true,
    timetable: true,
    messages: true,
    announcements: true,
    performance_tests: false,
    date_sheet: false,
    exam_results: false,
    payroll_view: false,
    fee_view: false,
    student_profiles: false,
    leave_requests: false,
    ptm: false,
    add_test: false,
  },
  student: {
    timetable: true,
    attendance: true,
    grades: true,
    fees: true,
    messages: true,
    announcements: true,
    performance: false,
    date_sheet: false,
    certificates: false,
  },
  parent: {
    children: true,
    fee_payments: true,
    messages: true,
    announcements: true,
    attendance_view: false,
    performance_view: false,
    date_sheet: false,
    timetable: false,
    ptm: false,
  },
};

export const MODULE_VISIBILITY_QUERY_KEY = ["module-visibility"] as const;

const SEEN_AT_KEY = "modules_visibility_seen_at";
const NOTICE_KEY = "modules_updated_notice";

interface ModuleVisibilityContextValue {
  visibility: ModuleVisibilityMap;
  isLoading: boolean;
  isEnabled: (role: string, moduleKey: string) => boolean;
  invalidate: () => void;
  showModulesUpdatedNotice: boolean;
  dismissModulesUpdatedNotice: () => void;
}

const ModuleVisibilityContext = createContext<ModuleVisibilityContextValue>({
  visibility: MODULE_DEFAULTS,
  isLoading: false,
  isEnabled: () => true,
  invalidate: () => {},
  showModulesUpdatedNotice: false,
  dismissModulesUpdatedNotice: () => {},
});

interface VisibilityResponse {
  visibility: ModuleVisibilityMap;
  updatedAt: string | null;
}

async function fetchVisibility(): Promise<VisibilityResponse> {
  const res = await fetch("/api/modules/visibility");
  if (!res.ok) throw new Error("Failed to fetch module visibility");
  return res.json();
}

export function ModuleVisibilityProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [showNotice, setShowNotice] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(NOTICE_KEY) === "1";
    } catch {
      return false;
    }
  });

  const { data, isLoading } = useQuery({
    queryKey: MODULE_VISIBILITY_QUERY_KEY,
    queryFn: fetchVisibility,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  useEffect(() => {
    if (!data?.updatedAt) return;
    try {
      const seenAt = sessionStorage.getItem(SEEN_AT_KEY);
      if (seenAt && data.updatedAt > seenAt) {
        sessionStorage.setItem(NOTICE_KEY, "1");
        setShowNotice(true);
      }
      sessionStorage.setItem(SEEN_AT_KEY, data.updatedAt);
    } catch {
    }
  }, [data?.updatedAt]);

  const visibility = data?.visibility ?? MODULE_DEFAULTS;

  const isEnabled = useCallback(
    (role: string, moduleKey: string): boolean => {
      const roleMap = visibility[role];
      if (!roleMap) return true;
      if (!(moduleKey in roleMap)) return true;
      return roleMap[moduleKey];
    },
    [visibility],
  );

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: MODULE_VISIBILITY_QUERY_KEY });
  }, [queryClient]);

  const dismissModulesUpdatedNotice = useCallback(() => {
    try {
      sessionStorage.removeItem(NOTICE_KEY);
    } catch {
    }
    setShowNotice(false);
  }, []);

  return (
    <ModuleVisibilityContext.Provider value={{ visibility, isLoading, isEnabled, invalidate, showModulesUpdatedNotice: showNotice, dismissModulesUpdatedNotice }}>
      {children}
    </ModuleVisibilityContext.Provider>
  );
}

export function useModuleVisibility() {
  return useContext(ModuleVisibilityContext);
}
