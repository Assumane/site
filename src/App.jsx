import { lazy, Suspense } from 'react'
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import NavigationTracker from '@/lib/NavigationTracker'
import { pagesConfig } from './pages.config'
import { SyncProvider } from '@/lib/realtimeSyncContext'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider } from '@/lib/AuthContext';
import { CustomizationProvider } from '@/lib/customizationContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import { LanguageProvider } from '@/lib/i18n';

// Lazy-loaded pages — loaded on demand for faster initial load & smooth mobile navigation
const AuditCenter = lazy(() => import('./pages/AuditCenter'));
const AutomationCenter = lazy(() => import('./pages/AutomationCenter'));
const SupportCenter = lazy(() => import('./pages/SupportCenter'));
const NOCSOCFullScreen = lazy(() => import('./pages/NOCSOCFullScreen'));
const SecurityCenter = lazy(() => import('./pages/SecurityCenter'));
const PerformanceCenter = lazy(() => import('./pages/PerformanceCenter'));
const KanbanBoard = lazy(() => import('./pages/KanbanBoard'));
const CommunicationCenter = lazy(() => import('./pages/CommunicationCenter'));
const About = lazy(() => import('./pages/About'));
const Contact = lazy(() => import('./pages/Contact'));
const CabinManagement = lazy(() => import('./pages/CabinManagement'));
const SealReconciliation = lazy(() => import('./pages/SealReconciliation'));
const ReportsCenter = lazy(() => import('./pages/ReportsCenter'));
const AdminReports = lazy(() => import('./pages/AdminReports'));

// Shared loading fallback — shown while a lazy page chunk downloads (prevents white flash)
const PageLoader = () => (
  <div className="flex items-center justify-center min-h-[60vh] w-full">
    <div className="w-8 h-8 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin" />
  </div>
);

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : <></>;

const LayoutWrapper = ({ children, currentPageName }) => Layout ?
  <Layout currentPageName={currentPageName}><Suspense fallback={<PageLoader />}>{children}</Suspense></Layout>
  : <Suspense fallback={<PageLoader />}>{children}</Suspense>;

const AuthenticatedApp = () => {
  return (
    <Routes>
      {/* Public auth routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* All app routes gated by ProtectedRoute — unauthenticated users land on /login */}
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route path="/" element={
          <LayoutWrapper currentPageName={mainPageKey}>
            <MainPage />
          </LayoutWrapper>
        } />
        {Object.entries(Pages).map(([path, Page]) => (
          <Route
            key={path}
            path={`/${path}`}
            element={
              <LayoutWrapper currentPageName={path}>
                <Page />
              </LayoutWrapper>
            }
          />
        ))}
        <Route path="/AuditCenter" element={
          <LayoutWrapper currentPageName="AuditCenter">
            <AuditCenter />
          </LayoutWrapper>
        } />
        <Route path="/AutomationCenter" element={
          <LayoutWrapper currentPageName="AutomationCenter">
            <AutomationCenter />
          </LayoutWrapper>
        } />
        <Route path="/SupportCenter" element={
          <LayoutWrapper currentPageName="SupportCenter">
            <SupportCenter />
          </LayoutWrapper>
        } />
        <Route path="/SecurityCenter" element={
          <LayoutWrapper currentPageName="SecurityCenter">
            <SecurityCenter />
          </LayoutWrapper>
        } />
        <Route path="/PerformanceCenter" element={
          <LayoutWrapper currentPageName="PerformanceCenter">
            <PerformanceCenter />
          </LayoutWrapper>
        } />
        <Route path="/KanbanBoard" element={
          <LayoutWrapper currentPageName="KanbanBoard">
            <KanbanBoard />
          </LayoutWrapper>
        } />
        <Route path="/CommunicationCenter" element={
          <LayoutWrapper currentPageName="CommunicationCenter">
            <CommunicationCenter />
          </LayoutWrapper>
        } />
        <Route path="/NOC" element={
          <LayoutWrapper currentPageName="NOC">
            <NOCSOCFullScreen />
          </LayoutWrapper>
        } />
        <Route path="/CabinManagement" element={
          <LayoutWrapper currentPageName="CabinManagement">
            <CabinManagement />
          </LayoutWrapper>
        } />
        <Route path="/SealReconciliation" element={
          <LayoutWrapper currentPageName="SealReconciliation">
            <SealReconciliation />
          </LayoutWrapper>
        } />
        <Route path="/ReportsCenter" element={
          <LayoutWrapper currentPageName="ReportsCenter">
            <ReportsCenter />
          </LayoutWrapper>
        } />
        <Route path="/AdminReports" element={
          <LayoutWrapper currentPageName="AdminReports">
            <AdminReports />
          </LayoutWrapper>
        } />
        <Route path="/About" element={
          <LayoutWrapper currentPageName="About">
            <About />
          </LayoutWrapper>
        } />
        <Route path="/Contact" element={
          <LayoutWrapper currentPageName="Contact">
            <Contact />
          </LayoutWrapper>
        } />
      </Route>

      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <SyncProvider>
        <CustomizationProvider>
          <LanguageProvider>
          <Router>
            <NavigationTracker />
            <AuthenticatedApp />
          </Router>
          <Toaster />
          </LanguageProvider>
        </CustomizationProvider>
        </SyncProvider>
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App