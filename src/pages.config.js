
import { lazy } from 'react';
import __Layout from './Layout.jsx';

// Lazy-loaded pages
const DailyReports = lazy(() => import('./pages/DailyReports'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Equipment = lazy(() => import('./pages/Equipment'));
const Parts = lazy(() => import('./pages/Parts'));
const Technicians = lazy(() => import('./pages/Technicians'));
const PreventiveMaintenance = lazy(() => import('./pages/PreventiveMaintenance'));
const Logistics = lazy(() => import('./pages/Logistics'));
const Supervisors = lazy(() => import('./pages/Supervisors'));
const Users = lazy(() => import('./pages/Users'));
const DataManagement = lazy(() => import('./pages/DataManagement'));
const AnalyticsDashboard = lazy(() => import('./pages/AnalyticsDashboard'));
const TechnicianProfile = lazy(() => import('./pages/TechnicianProfile'));
const StockComponents = lazy(() => import('./pages/StockComponents'));
const MonthlyReport = lazy(() => import('./pages/MonthlyReport'));
const KpiDashboard = lazy(() => import('./pages/KpiDashboard'));
const AlertSettings = lazy(() => import('./pages/AlertSettings'));
const Settings = lazy(() => import('./pages/Settings'));
const SealDatabase = lazy(() => import('./pages/SealDatabase'));
const ExecutiveDashboard = lazy(() => import('./pages/ExecutiveDashboard'));
const CustomizationCenter = lazy(() => import('./pages/CustomizationCenter'));
const RFQList = lazy(() => import('./pages/RFQList'));
const AuditCenter = lazy(() => import('./pages/AuditCenter'));
const AutomationCenter = lazy(() => import('./pages/AutomationCenter'));
const SupportCenter = lazy(() => import('./pages/SupportCenter'));

// Authentication and password recovery pages
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));

export const PAGES = {
    "DailyReports": DailyReports,
    "Dashboard": Dashboard,
    "Equipment": Equipment,
    "Parts": Parts,
    "Technicians": Technicians,
    "PreventiveMaintenance": PreventiveMaintenance,
    "Logistics": Logistics,
    "Supervisors": Supervisors,
    "Users": Users,
    "DataManagement": DataManagement,
    "AnalyticsDashboard": AnalyticsDashboard,
    "TechnicianProfile": TechnicianProfile,
    "StockComponents": StockComponents,
    "MonthlyReport": MonthlyReport,
    "KpiDashboard": KpiDashboard,
    "AlertSettings": AlertSettings,
    "Settings": Settings,
    "SealDatabase": SealDatabase,
    "ExecutiveDashboard": ExecutiveDashboard,
    "CustomizationCenter": CustomizationCenter,
    "RFQList": RFQList,
    "AuditCenter": AuditCenter,
    "AutomationCenter": AutomationCenter,
    "SupportCenter": SupportCenter,

    // Password recovery
    "ForgotPassword": ForgotPassword,
    "ResetPassword": ResetPassword,
};

export const pagesConfig = {
    mainPage: "Dashboard",
    Pages: PAGES,
    Layout: __Layout,
};
