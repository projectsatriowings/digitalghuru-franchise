import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useDevMode } from '../utils/devMode';
import {
  LayoutDashboard,
  Building2,
  TrendingUp,
  Users,
  GraduationCap,
  BookOpen,
  Calendar,
  Layers,
  FileText,
  Award,
  Sparkles,
  FileQuestion,
  MessageSquare,
  CreditCard,
  Bell,
  User,
  Compass,
  Laptop,
  Video,
  Wallet,
  Receipt,
  X,
} from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const { user } = useAuth();
  const { isDevMode } = useDevMode();
  const role = user?.role;

  const handleSelect = (tab: string) => {
    onSelectTab(tab);
    onCloseMobile?.();
  };

  const navItemClass = (tab: string) => `
    flex items-center gap-2.5 lg:gap-3 px-3 lg:px-3.5 py-2.5 lg:py-3 rounded-xl text-xs lg:text-sm font-semibold transition-all duration-150 cursor-pointer w-full text-left
    ${currentTab === tab
      ? 'bg-[#006FFF] text-white shadow-md shadow-[#006FFF]/30 font-bold'
      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
    }
  `;

  const sidebarContent = (isDrawer: boolean) => (
    <aside
      className={`w-64 lg:w-68 xl:w-72 border-r border-slate-800 bg-[#0F172A] h-full p-3 lg:p-4 flex flex-col justify-between shrink-0 overflow-y-auto select-none ${
        isDrawer ? 'shadow-2xl w-72' : ''
      }`}
    >
      <div className="space-y-1.5">
        <div className="flex items-center justify-between px-3 py-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 font-display">
            Main Menu
          </span>
          {isDrawer && onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Super Admin Nav Items */}
        {role === 'SUPER_ADMIN' && (
          <>
            <button
              onClick={() => handleSelect('super_admin_dashboard')}
              className={navItemClass('super_admin_dashboard')}
            >
              <LayoutDashboard className="w-5 h-5 shrink-0" /> Dashboard
            </button>
            <button
              onClick={() => handleSelect('franchise_management')}
              className={navItemClass('franchise_management')}
            >
              <Building2 className="w-5 h-5 shrink-0 text-[#FEDC32]" /> Franchise Management
            </button>
            <button
              onClick={() => handleSelect('course_management')}
              className={navItemClass('course_management')}
            >
              <BookOpen className="w-5 h-5 shrink-0 text-emerald-400" /> Course Management
            </button>
            <button
              onClick={() => handleSelect('fees')}
              className={navItemClass('fees')}
            >
              <Receipt className="w-5 h-5 shrink-0 text-emerald-400" /> Student Fee Collections
            </button>
            <button
              onClick={() => handleSelect('monthly_settlements')}
              className={navItemClass('monthly_settlements')}
            >
              <TrendingUp className="w-5 h-5 shrink-0 text-[#FEDC32]" /> Monthly Settlements
            </button>
            <button
              onClick={() => handleSelect('payroll')}
              className={navItemClass('payroll')}
            >
              <Wallet className="w-5 h-5 shrink-0 text-emerald-400" /> Payroll Management
            </button>
            <button
              onClick={() => handleSelect('staff')}
              className={navItemClass('staff')}
            >
              <Users className="w-5 h-5 shrink-0 text-sky-400" /> Trainer Directory
            </button>
            <button
              onClick={() => handleSelect('students')}
              className={navItemClass('students')}
            >
              <GraduationCap className="w-5 h-5 shrink-0 text-amber-400" /> Student Directory
            </button>
          </>
        )}

        {/* Franchisee Admin Nav Items */}
        {role === 'FRANCHISE_OWNER' && (
          <>
            <button
              onClick={() => handleSelect('franchise_owner_dashboard')}
              className={navItemClass('franchise_owner_dashboard')}
            >
              <LayoutDashboard className="w-5 h-5 shrink-0 text-[#FEDC32]" /> Dashboard
            </button>
            <button
              onClick={() => handleSelect('franchise_courses')}
              className={navItemClass('franchise_courses')}
            >
              <BookOpen className="w-5 h-5 shrink-0 text-emerald-400" /> Course Management
            </button>

            <button
              onClick={() => handleSelect('academics')}
              className={navItemClass('academics')}
            >
              <Layers className="w-5 h-5 shrink-0" /> Batch
            </button>
            <button
              onClick={() => handleSelect('staff')}
              className={navItemClass('staff')}
            >
              <Users className="w-5 h-5 shrink-0" /> Trainer Management
            </button>
            <button
              onClick={() => handleSelect('staff_attendance')}
              className={navItemClass('staff_attendance')}
            >
              <Calendar className="w-5 h-5 shrink-0" /> Trainer Attendance
            </button>
            <button
              onClick={() => handleSelect('franchise_payroll_status')}
              className={navItemClass('franchise_payroll_status')}
            >
              <Wallet className="w-5 h-5 shrink-0 text-emerald-400" /> Trainer Payroll Status
            </button>
            <button
              onClick={() => handleSelect('students')}
              className={navItemClass('students')}
            >
              <GraduationCap className="w-5 h-5 shrink-0" /> Students
            </button>
            <button
              onClick={() => handleSelect('exams')}
              className={navItemClass('exams')}
            >
              <Award className="w-5 h-5 shrink-0" /> Exams & Marks
            </button>
            {isDevMode && (
              <button
                onClick={() => handleSelect('question_generator')}
                className={navItemClass('question_generator')}
                title="Question Papers (Developer Mode Active)"
              >
                <FileQuestion className="w-5 h-5 shrink-0 text-amber-300" />
                <span className="flex-1 text-left">Question Papers</span>
                <span className="px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-amber-400/20 text-amber-300 rounded border border-amber-400/30">
                  DEV
                </span>
              </button>
            )}
            <button
              onClick={() => handleSelect('progress_reviews')}
              className={navItemClass('progress_reviews')}
            >
              <Sparkles className="w-5 h-5 shrink-0" /> Progress Reviews
            </button>
            <button
              onClick={() => handleSelect('fees')}
              className={navItemClass('fees')}
            >
              <CreditCard className="w-5 h-5 shrink-0" /> Course Fees
            </button>
            <button
              onClick={() => handleSelect('messaging')}
              className={navItemClass('messaging')}
            >
              <MessageSquare className="w-5 h-5 shrink-0" /> Messages
            </button>
          </>
        )}

        {/* Academic Admin Nav Items (Admin does NOT mark student attendance) */}
        {role === 'ACADEMIC_ADMIN' && (
          <>
            <button
              onClick={() => handleSelect('academic_dashboard')}
              className={navItemClass('academic_dashboard')}
            >
              <LayoutDashboard className="w-5 h-5 shrink-0" /> Dashboard
            </button>

            <button
              onClick={() => handleSelect('franchise_courses')}
              className={navItemClass('franchise_courses')}
            >
              <BookOpen className="w-5 h-5 shrink-0 text-emerald-400" /> Course Management
            </button>


            <button
              onClick={() => handleSelect('staff')}
              className={navItemClass('staff')}
            >
              <Users className="w-5 h-5 shrink-0" /> Trainer Management
            </button>

            <button
              onClick={() => handleSelect('staff_attendance')}
              className={navItemClass('staff_attendance')}
            >
              <Calendar className="w-5 h-5 shrink-0" /> Trainer Attendance
            </button>
            <button
              onClick={() => handleSelect('franchise_payroll_status')}
              className={navItemClass('franchise_payroll_status')}
            >
              <Wallet className="w-5 h-5 shrink-0 text-emerald-400" /> Trainer Payroll Status
            </button>

            <button
              onClick={() => handleSelect('students')}
              className={navItemClass('students')}
            >
              <GraduationCap className="w-5 h-5 shrink-0" /> Students
            </button>

            <button
              onClick={() => handleSelect('academics')}
              className={navItemClass('academics')}
            >
              <Layers className="w-5 h-5 shrink-0" /> Batch
            </button>

            <button
              onClick={() => handleSelect('exams')}
              className={navItemClass('exams')}
            >
              <Award className="w-5 h-5 shrink-0" /> Exams & Marks
            </button>

            {isDevMode && (
              <button
                onClick={() => handleSelect('question_generator')}
                className={navItemClass('question_generator')}
                title="Question Papers (Developer Mode Active)"
              >
                <FileQuestion className="w-5 h-5 shrink-0 text-amber-300" />
                <span className="flex-1 text-left">Question Papers</span>
                <span className="px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider bg-amber-400/20 text-amber-300 rounded border border-amber-400/30">
                  DEV
                </span>
              </button>
            )}

            <button
              onClick={() => handleSelect('progress_reviews')}
              className={navItemClass('progress_reviews')}
            >
              <Sparkles className="w-5 h-5 shrink-0" /> Progress Reviews
            </button>

            <button
              onClick={() => handleSelect('messaging')}
              className={navItemClass('messaging')}
            >
              <MessageSquare className="w-5 h-5 shrink-0" /> Messages
            </button>

            <button
              onClick={() => handleSelect('fees')}
              className={navItemClass('fees')}
            >
              <CreditCard className="w-5 h-5 shrink-0" /> Fees & Payments
            </button>
          </>
        )}

        {/* Teaching Staff Nav Items (Own GPS Attendance + Student Class Attendance) */}
        {role === 'STAFF' && (
          <>
            <button
              onClick={() => handleSelect('my_attendance')}
              className={navItemClass('my_attendance')}
            >
              <Compass className="w-4 h-4" /> My Attendance (GPS)
            </button>

            <button
              onClick={() => handleSelect('my_payslips')}
              className={navItemClass('my_payslips')}
            >
              <Wallet className="w-4 h-4 text-emerald-400" /> My Payslips
            </button>

            <button
              onClick={() => onSelectTab('attendance')}
              className={navItemClass('attendance')}
            >
              <Calendar className="w-4 h-4" /> Student Attendance
            </button>

            <button
              onClick={() => onSelectTab('academic_dashboard')}
              className={navItemClass('academic_dashboard')}
            >
              <LayoutDashboard className="w-4 h-4" /> Dashboard
            </button>

            <button
              onClick={() => onSelectTab('exams')}
              className={navItemClass('exams')}
            >
              <Award className="w-4 h-4" /> Exams & Grading
            </button>

            <button
              onClick={() => onSelectTab('progress_reviews')}
              className={navItemClass('progress_reviews')}
            >
              <Sparkles className="w-4 h-4" /> Progress & Reviews
            </button>

            <button
              onClick={() => onSelectTab('messaging')}
              className={navItemClass('messaging')}
            >
              <MessageSquare className="w-4 h-4" /> Parent Messages
            </button>
            <button
              onClick={() => onSelectTab('recorded_sessions')}
              className={navItemClass('recorded_sessions')}
            >
              <Video className="w-4 h-4 text-rose-400" /> Recorded Sessions
            </button>
          </>
        )}

        {/* Parent Portal Nav Items */}
        {role === 'PARENT' && (
          <>
            <button
              onClick={() => onSelectTab('parent_dashboard')}
              className={navItemClass('parent_dashboard')}
            >
              <LayoutDashboard className="w-4 h-4" /> Parent Dashboard
            </button>

            <button
              onClick={() => onSelectTab('parent_courses')}
              className={navItemClass('parent_courses')}
            >
              <Laptop className="w-4 h-4 text-emerald-400" /> My Courses & Certs
            </button>

            <button
              onClick={() => onSelectTab('parent_recordings')}
              className={navItemClass('parent_recordings')}
            >
              <Video className="w-4 h-4 text-rose-400" /> Recorded Sessions
            </button>

            <button
              onClick={() => onSelectTab('parent_attendance')}
              className={navItemClass('parent_attendance')}
            >
              <Calendar className="w-4 h-4" /> Attendance Report
            </button>

            <button
              onClick={() => onSelectTab('parent_communication')}
              className={navItemClass('parent_communication')}
            >
              <MessageSquare className="w-4 h-4" /> Message Trainers
            </button>

            <button
              onClick={() => onSelectTab('parent_fees')}
              className={navItemClass('parent_fees')}
            >
              <CreditCard className="w-4 h-4" /> Fee Payments
            </button>

            <button
              onClick={() => onSelectTab('parent_academics')}
              className={navItemClass('parent_academics')}
            >
              <BookOpen className="w-4 h-4" /> Academic Reports
            </button>

            <button
              onClick={() => onSelectTab('parent_results')}
              className={navItemClass('parent_results')}
            >
              <Award className="w-4 h-4" /> Test Results
            </button>

            <button
              onClick={() => onSelectTab('parent_notifications')}
              className={navItemClass('parent_notifications')}
            >
              <Bell className="w-4 h-4" /> Notifications
            </button>

            <button
              onClick={() => onSelectTab('parent_profile')}
              className={navItemClass('parent_profile')}
            >
              <User className="w-4 h-4" /> Student Profile
            </button>

            <button
              onClick={() => onSelectTab('progress_reviews')}
              className={navItemClass('progress_reviews')}
            >
              <Sparkles className="w-4 h-4" /> Feedback & Reviews
            </button>
          </>
        )}

        {/* Student Portal Nav Items */}
        {role === 'STUDENT' && (
          <>
            <button
              onClick={() => onSelectTab('student_portal')}
              className={navItemClass('student_portal')}
            >
              <GraduationCap className="w-4 h-4" /> My Profile
            </button>

            <button
              onClick={() => onSelectTab('student_courses')}
              className={navItemClass('student_courses')}
            >
              <Laptop className="w-4 h-4" /> My Courses & Player
            </button>

            <button
              onClick={() => onSelectTab('recorded_sessions')}
              className={navItemClass('recorded_sessions')}
            >
              <Video className="w-4 h-4 text-rose-400" /> Recorded Sessions
            </button>

            <button
              onClick={() => onSelectTab('student_fees')}
              className={navItemClass('student_fees')}
            >
              <CreditCard className="w-4 h-4 text-emerald-400" /> Fee Invoices & Payments
            </button>

            <button
              onClick={() => onSelectTab('exams')}
              className={navItemClass('exams')}
            >
              <Award className="w-4 h-4" /> Exams & Test Results
            </button>

            <button
              onClick={() => onSelectTab('progress_reviews')}
              className={navItemClass('progress_reviews')}
            >
              <Sparkles className="w-4 h-4" /> Academic Progress
            </button>
          </>
        )}
      </div>

      <div className="pt-4 border-t border-slate-800 text-[11px] text-slate-400 font-display text-center">
        Digital Ghuru Franchise &bull; Enterprise v2.0
        {isDevMode && (
          <div className="mt-1 text-[10px] text-amber-400 font-semibold tracking-wide flex items-center justify-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
            Developer Mode Active
          </div>
        )}
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden md:flex h-full shrink-0">
        {sidebarContent(false)}
      </div>

      {/* Mobile slide-over drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div
            className="relative z-10 flex h-full"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent(true)}
          </div>
        </div>
      )}
    </>
  );
};
