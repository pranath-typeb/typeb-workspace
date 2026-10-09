import { Routes, Route, useLocation } from 'react-router-dom'
import Home from './pages/Home'
import Directory from './pages/People/Directory'
import Profile from './pages/People/Profile'
import OrgChart from './pages/People/OrgChart'
import MyTeam from './pages/People/MyTeam'
import Insights from './pages/People/Insights'
import EmployeeRecords from './pages/People/EmployeeRecords'
import EmployeeRecordDetail from './pages/People/EmployeeRecordDetail'
import MyLeave from './pages/HR/MyLeave'
import MyLetters from './pages/HR/MyLetters'
import Benefits from './pages/HR/Benefits'
import Expenses from './pages/HR/Expenses'
import FinancialSupport from './pages/HR/FinancialSupport'
import MyReferrals from './pages/HR/MyReferrals'
import MyMilestones from './pages/HR/MyMilestones'
import Library from './pages/Hub/Library'
import DocView from './pages/Hub/DocView'
import Knowledge from './pages/Hub/Knowledge'
import SharedAccess from './pages/Hub/SharedAccess'
import { ManageDocuments, ManageKnowledge, ManageAccess } from './pages/Hub/Manage'
import Policies from './pages/HR/Policies'
import PolicyDetail from './pages/HR/PolicyDetail'
import HrOverview from './pages/HR/HrOverview'
import LetterPreview from './pages/HR/LetterPreview'
import Referrals from './pages/HR/Referrals'
import FinanceSupport from './pages/HR/FinanceSupport'
import Compensation from './pages/HR/Compensation'
import Forms from './pages/HR/Forms'
import TeamMilestones from './pages/HR/TeamMilestones'
import CheckIns from './pages/HR/CheckIns'
import PoliciesAdmin from './pages/HR/PoliciesAdmin'
import Offboarding from './pages/HR/Offboarding'
import Onboarding from './pages/HR/Onboarding'
import PreOnboarding from './pages/HR/PreOnboarding'
import Holidays from './pages/HR/Holidays'
import Templates from './pages/HR/Templates'
import LetterDesk from './pages/HR/LetterDesk'
import TemplateEditor from './pages/HR/TemplateEditor'
import SignatureRequests from './pages/HR/SignatureRequests'
import LetterReview from './pages/HR/LetterReview'
import LeaveApprovals from './pages/HR/LeaveApprovals'
import Guard from './components/Guard'
import HrSidebar from './components/HrSidebar'
import ProjectsList from './pages/Projects/List'
import ProjectDetail from './pages/Projects/Detail'
import Clients from './pages/Projects/Clients'
import ClientDetail from './pages/Projects/ClientDetail'
import Staffing from './pages/Projects/Staffing'
import MyTime from './pages/Time/MyTime'
import Timesheets from './pages/Time/Timesheets'
import TimesheetDetail from './pages/Time/TimesheetDetail'
import TimeCalendar from './pages/Time/Calendar'
import Reporting from './pages/Time/Reporting'
import Approvals from './pages/Time/Approvals'
import PayrollDashboard from './pages/Payroll/Dashboard'
import PayrollSettings from './pages/Payroll/Settings'
import PayrollReviews from './pages/Payroll/Reviews'
import MyPayroll from './pages/Payroll/MyPayroll'
import PayrollPeriodDetail from './pages/Payroll/PeriodDetail'
import Payslip from './pages/Payroll/Payslip'
import Invoice from './pages/Payroll/Invoice'
import CompanyCalendar from './pages/Calendar'
import Analytics from './pages/Analytics'
import StandaloneComingSoon from './pages/StandaloneComingSoon'
import SignIn from './pages/Auth/SignIn'
import SignUp from './pages/Auth/SignUp'
import ForgotPassword from './pages/Auth/ForgotPassword'
import CheckEmail from './pages/Auth/CheckEmail'
import ResetPassword from './pages/Auth/ResetPassword'
import Settings from './pages/Settings'
import BottomNav from './components/BottomNav'
import ToastContainer from './components/ToastContainer'
import ScrollToTopButton from './components/ScrollToTopButton'
import TimerLiveWidget from './components/TimerLiveWidget'
import ScreenRippleOverlay from './components/ScreenRippleOverlay'
import Focus from './pages/Focus'
import Challenges from './pages/Challenges'
import MoveReminder from './components/MoveReminder'
import FocusMini from './components/FocusMini'

const AUTH_ROUTES = ['/login', '/signup', '/forgot-password', '/check-email', '/reset-password']

export default function App() {
  const location = useLocation()
  const isAuthRoute = AUTH_ROUTES.includes(location.pathname)

  return (
    <>
    <Routes>
      <Route path="/" element={<Home />} />

      <Route path="/login" element={<SignIn />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/check-email" element={<CheckEmail />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route path="/people" element={<Directory />} />
      <Route path="/people/org-chart" element={<OrgChart />} />
      <Route path="/people/my-team" element={<MyTeam />} />
      <Route path="/people/insights" element={<Guard cap="people.insights"><Insights /></Guard>} />
      <Route path="/people/records" element={<Guard cap="people.records"><EmployeeRecords /></Guard>} />
      <Route path="/people/records/:id" element={<Guard cap="people.records"><EmployeeRecordDetail /></Guard>} />
      <Route path="/people/:id" element={<Profile />} />

      <Route path="/hr/leave" element={<MyLeave />} />
      <Route path="/hr/overview" element={<Guard cap="people.insights"><HrOverview /></Guard>} />
      <Route path="/hr/letters" element={<MyLetters />} />
      <Route path="/hr/letters/:id" element={<LetterPreview />} />
      <Route path="/hr/policies" element={<Policies />} />
      <Route path="/hr/policies/:policyId" element={<PolicyDetail />} />

      <Route path="/hr/benefits" element={<Benefits />} />
      <Route path="/hr/expenses" element={<Expenses />} />
      <Route path="/hr/financial-support" element={<FinancialSupport />} />
      <Route path="/hr/my-referrals" element={<MyReferrals />} />
      <Route path="/hr/my-milestones" element={<MyMilestones />} />

      <Route path="/hr/referrals" element={<Guard cap="hr.manage"><Referrals /></Guard>} />
      <Route path="/hr/leave-approvals" element={<Guard cap="leave.approve"><LeaveApprovals /></Guard>} />
      <Route path="/hr/letter-desk" element={<Guard cap="hr.manage"><LetterDesk /></Guard>} />
      <Route path="/hr/letter-desk/:id" element={<Guard cap="hr.manage"><LetterReview /></Guard>} />
      <Route path="/hr/templates/:id" element={<Guard cap="hr.manage"><TemplateEditor /></Guard>} />
      <Route path="/hr/signature-requests" element={<SignatureRequests />} />
      <Route path="/hr/templates" element={<Guard cap="hr.manage"><Templates /></Guard>} />
      <Route path="/hr/holidays" element={<Guard cap="hr.manage"><Holidays /></Guard>} />
      <Route path="/hr/pre-onboarding" element={<Guard cap="hr.lifecycle"><PreOnboarding /></Guard>} />
      <Route path="/hr/onboarding" element={<Guard cap="hr.lifecycle"><Onboarding /></Guard>} />
      <Route path="/hr/offboarding" element={<Guard cap="hr.lifecycle"><Offboarding /></Guard>} />
      <Route path="/hr/policies-admin" element={<Guard cap="hr.policies"><PoliciesAdmin /></Guard>} />
      <Route path="/hr/check-ins" element={<Guard cap="people.insights"><CheckIns /></Guard>} />
      <Route path="/hr/team-milestones" element={<Guard cap="people.insights"><TeamMilestones /></Guard>} />
      <Route path="/hr/forms" element={<Guard cap="hr.manage"><Forms /></Guard>} />
      <Route path="/hr/compensation" element={<Guard cap="hr.compensation"><Compensation /></Guard>} />
      <Route path="/hr/finance-support" element={<Guard cap="hr.finance"><FinanceSupport /></Guard>} />

      <Route path="/time" element={<MyTime />} />
      <Route path="/time/timesheets" element={<Timesheets />} />
      <Route path="/time/timesheets/:personId/:weekStart" element={<TimesheetDetail />} />
      <Route path="/time/calendar" element={<TimeCalendar />} />
      <Route path="/time/reporting" element={<Reporting />} />
      <Route path="/time/approvals" element={<Guard cap="time.approve"><Approvals /></Guard>} />

      <Route path="/payroll" element={<Guard cap="payroll.manage" redirect="/payroll/my"><PayrollDashboard /></Guard>} />
      <Route path="/payroll/reviews" element={<Guard cap="payroll.manage" redirect="/payroll/my"><PayrollReviews /></Guard>} />
      <Route path="/payroll/reviews/:periodId" element={<Guard cap="payroll.manage"><PayrollPeriodDetail mode="admin" /></Guard>} />
      <Route path="/payroll/settings" element={<Guard cap="payroll.manage" redirect="/payroll/my"><PayrollSettings /></Guard>} />
      <Route path="/payroll/my" element={<MyPayroll />} />
      <Route path="/payroll/my/:periodId" element={<PayrollPeriodDetail mode="self" />} />
      <Route path="/payroll/payslip/:periodId" element={<Payslip />} />
      <Route path="/payroll/invoice/:periodId" element={<Guard cap="payroll.manage"><Invoice /></Guard>} />

      <Route path="/projects" element={<ProjectsList />} />
      <Route path="/projects/:id" element={<ProjectDetail />} />
      <Route path="/projects/clients" element={<Guard cap="clients.manage"><Clients /></Guard>} />
      <Route path="/projects/clients/:name" element={<Guard cap="clients.manage"><ClientDetail /></Guard>} />
      <Route path="/projects/staffing" element={<Guard cap="projects.staffing"><Staffing /></Guard>} />

      <Route path="/hub" element={<Library />} />
      <Route path="/hub/library/:id" element={<DocView />} />
      <Route path="/hub/knowledge" element={<Knowledge />} />
      <Route path="/hub/access" element={<SharedAccess />} />
      <Route path="/hub/manage/documents" element={<Guard cap="hub.manage"><ManageDocuments /></Guard>} />
      <Route path="/hub/manage/knowledge" element={<Guard cap="hub.manage"><ManageKnowledge /></Guard>} />
      <Route path="/hub/manage/access" element={<Guard cap="hub.manage"><ManageAccess /></Guard>} />

      <Route path="/focus" element={<Focus />} />
      <Route path="/challenges" element={<Challenges />} />
      <Route path="/calendar" element={<CompanyCalendar />} />
      <Route path="/analytics" element={<Guard cap="analytics.view"><Analytics /></Guard>} />

      <Route path="/settings" element={<Settings />} />
      <Route
        path="/messages"
        element={<StandaloneComingSoon title="Messages" description="Messaging isn't wired up yet in this build." />}
      />

      <Route path="*" element={<Home />} />
    </Routes>
    {!isAuthRoute && <BottomNav />}
    {!isAuthRoute && <ScrollToTopButton />}
    {!isAuthRoute && <TimerLiveWidget />}
    {!isAuthRoute && <FocusMini />}
    {!isAuthRoute && <MoveReminder />}
    <ScreenRippleOverlay />
    <ToastContainer />
    </>
  )
}
