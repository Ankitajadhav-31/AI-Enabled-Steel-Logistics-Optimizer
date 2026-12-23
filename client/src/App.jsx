import { Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import AlertNotification from './components/alerts/AlertNotification';
import Home from './pages/public/Home';
import About from './pages/public/About';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import UserManagement from './pages/admin/UserManagement';
import CreateUser from './pages/admin/CreateUser';
import UserApproval from './pages/admin/UserApproval';

import Settings from './pages/admin/Settings';
import ApiKeys from './pages/admin/ApiKeys';
import Billing from './pages/admin/Billing';
import AuditLogs from './pages/admin/AuditLogs';
import ConstraintManagement from './pages/admin/ConstraintManagement';
import PortManagement from './pages/admin/PortManagement';
import PlantManagement from './pages/admin/PlantManagement';
import Analytics from './pages/admin/Analytics';
import Reports from './pages/admin/Reports';
import Alerts from './pages/admin/Alerts';
import AlertManagement from './pages/admin/AlertManagement';
import BusinessRulesPage from './pages/admin/BusinessRulesPage';
import SAPIntegration from './pages/admin/SAPIntegration';

// Planner Pages
import PlannerDashboard from './pages/planner/PlannerDashboard';
import VesselInput from './pages/planner/VesselInput';
import Optimization from './pages/planner/Optimization';
import WhatIfAnalysis from './pages/planner/WhatIfAnalysis';
import DispatchPlan from './pages/planner/DispatchPlan';
import PlanSubmission from './pages/planner/PlanSubmission';
import PlanHistory from './pages/planner/PlanHistory';
import AIPrediction from './pages/planner/AIPrediction';
import SensitivityAnalysis from './pages/planner/SensitivityAnalysis';
import ReconciliationDashboard from './pages/planner/ReconciliationDashboard';
import ExecutionIngest from './pages/planner/ExecutionIngest';
import MonthlyPlannerPage from './pages/planner/MonthlyPlannerPage';
import DailyScheduleBoard from './pages/planner/DailyScheduleBoard';
import PlanApproval from './pages/planner/PlanApproval';

// Port Pages
import PortOperationsDashboard from './pages/port/PortOperationsDashboard';
import VesselUnloading from './pages/port/VesselUnloading';
import PortAlerts from './pages/port/PortAlerts';
import PortStockyard from './pages/port/PortStockyard';
import PortMasterData from './pages/port/PortMasterData';

// Rail Pages
import RailDashboard from './pages/rail/RailDashboard';
import RakeTracking from './pages/rail/RakeTracking';
import RailScheduling from './pages/rail/RailScheduling';
import RailEventUpdate from './pages/rail/RailEventUpdate';
import RailFreightRate from './pages/rail/RailFreightRate';

// Plant Pages
import PlantDashboard from './pages/plant/PlantDashboard';
import DemandSubmission from './pages/plant/DemandSubmission';
import IncomingRakes from './pages/plant/IncomingRakes';
import ReceivingConfirmation from './pages/plant/ReceivingConfirmation';
import PlantMasterSetup from './pages/plant/PlantMasterSetup';

// Operations Pages
import OperationsDashboard from './pages/operations/OperationsDashboard';
import RakeStatusUpdate from './pages/operations/RakeStatusUpdate';
import IncidentReporting from './pages/operations/IncidentReporting';
import DocumentationUpload from './pages/operations/DocumentationUpload';

// Shared Pages
import VesselTracking from './pages/shared/VesselTracking';

import Layout from './components/layout/Layout';
import PrivateRoute from './components/shared/PrivateRoute';
import { useAuthStore } from './store/authStore';
import { useEffect } from 'react';

function App() {
  const initAuth = useAuthStore((state) => state.initAuth);

  // Initialize auth state from localStorage on app load
  useEffect(() => {
    initAuth();
  }, [initAuth]);

  return (
    <>
      <AlertNotification />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3000,
          style: {
            background: '#363636',
            color: '#fff',
          },
          success: {
            duration: 3000,
            iconTheme: {
              primary: '#10b981',
              secondary: '#fff',
            },
          },
          error: {
            duration: 4000,
            iconTheme: {
              primary: '#ef4444',
              secondary: '#fff',
            },
          },
        }}
      />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* Protected Routes with Layout */}
        <Route element={<PrivateRoute><Layout /></PrivateRoute>}>
          {/* Admin Routes - For admin and super-admin */}
          <Route path="/admin/dashboard" element={
            <PrivateRoute allowedRoles={['admin', 'super-admin']}>
              <AdminDashboard />
            </PrivateRoute>
          } />
          <Route path="/admin/users" element={
            <PrivateRoute allowedRoles={['admin', 'super-admin']}>
              <UserManagement />
            </PrivateRoute>
          } />
          <Route path="/admin/users/create" element={
            <PrivateRoute allowedRoles={['admin', 'super-admin']}>
              <CreateUser />
            </PrivateRoute>
          } />
          <Route path="/admin/users/approval" element={
            <PrivateRoute allowedRoles={['admin', 'super-admin']}>
              <UserApproval />
            </PrivateRoute>
          } />

          <Route path="/admin/settings" element={
            <PrivateRoute allowedRoles={['admin', 'super-admin']}>
              <Settings />
            </PrivateRoute>
          } />
          <Route path="/admin/api-keys" element={
            <PrivateRoute allowedRoles={['super-admin']}>
              <ApiKeys />
            </PrivateRoute>
          } />
          <Route path="/admin/billing" element={
            <PrivateRoute allowedRoles={['super-admin']}>
              <Billing />
            </PrivateRoute>
          } />
          <Route path="/admin/logs" element={
            <PrivateRoute allowedRoles={['admin', 'super-admin']}>
              <AuditLogs />
            </PrivateRoute>
          } />
          <Route path="/admin/constraints" element={
            <PrivateRoute allowedRoles={['admin', 'super-admin']}>
              <ConstraintManagement />
            </PrivateRoute>
          } />
          <Route path="/admin/ports" element={
            <PrivateRoute allowedRoles={['admin', 'super-admin']}>
              <PortManagement />
            </PrivateRoute>
          } />
          <Route path="/admin/plants" element={
            <PrivateRoute allowedRoles={['admin', 'super-admin']}>
              <PlantManagement />
            </PrivateRoute>
          } />
          <Route path="/admin/vessel-tracking" element={
            <PrivateRoute allowedRoles={['admin', 'super-admin']}>
              <VesselTracking />
            </PrivateRoute>
          } />
          <Route path="/admin/analytics" element={
            <PrivateRoute allowedRoles={['admin', 'super-admin']}>
              <Analytics />
            </PrivateRoute>
          } />
          <Route path="/admin/reports" element={
            <PrivateRoute allowedRoles={['admin', 'super-admin']}>
              <Reports />
            </PrivateRoute>
          } />
          <Route path="/admin/alerts" element={
            <PrivateRoute allowedRoles={['admin', 'super-admin']}>
              <AlertManagement />
            </PrivateRoute>
          } />
          <Route path="/admin/business-rules" element={
            <PrivateRoute allowedRoles={['admin', 'super-admin']}>
              <BusinessRulesPage />
            </PrivateRoute>
          } />
          <Route path="/admin/sap-integration" element={
            <PrivateRoute allowedRoles={['admin', 'super-admin']}>
              <SAPIntegration />
            </PrivateRoute>
          } />

          {/* Planner Routes - For central-logistics-planner */}
          <Route path="/planner/dashboard" element={
            <PrivateRoute allowedRoles={['central-logistics-planner']}>
              <PlannerDashboard />
            </PrivateRoute>
          } />
          <Route path="/planner/vessel-input" element={
            <PrivateRoute allowedRoles={['central-logistics-planner']}>
              <VesselInput />
            </PrivateRoute>
          } />
          <Route path="/planner/optimization" element={
            <PrivateRoute allowedRoles={['central-logistics-planner']}>
              <Optimization />
            </PrivateRoute>
          } />
          <Route path="/planner/dispatch-plan" element={
            <PrivateRoute allowedRoles={['central-logistics-planner']}>
              <DispatchPlan />
            </PrivateRoute>
          } />
          <Route path="/planner/what-if" element={
            <PrivateRoute allowedRoles={['central-logistics-planner']}>
              <WhatIfAnalysis />
            </PrivateRoute>
          } />
          <Route path="/planner/plan-submission" element={
            <PrivateRoute allowedRoles={['central-logistics-planner']}>
              <PlanSubmission />
            </PrivateRoute>
          } />
          <Route path="/planner/plan-history" element={
            <PrivateRoute allowedRoles={['central-logistics-planner']}>
              <PlanHistory />
            </PrivateRoute>
          } />
          <Route path="/planner/alerts" element={
            <PrivateRoute allowedRoles={['central-logistics-planner']}>
              <Alerts />
            </PrivateRoute>
          } />
          <Route path="/planner/ai-prediction" element={
            <PrivateRoute allowedRoles={['central-logistics-planner']}>
              <AIPrediction />
            </PrivateRoute>
          } />
          <Route path="/planner/sensitivity" element={
            <PrivateRoute allowedRoles={['central-logistics-planner']}>
              <SensitivityAnalysis />
            </PrivateRoute>
          } />
          <Route path="/planner/reconciliation" element={
            <PrivateRoute allowedRoles={['central-logistics-planner', 'admin', 'super-admin']}>
              <ReconciliationDashboard />
            </PrivateRoute>
          } />
          <Route path="/planner/execution-ingest" element={
            <PrivateRoute allowedRoles={['central-logistics-planner', 'admin', 'super-admin']}>
              <ExecutionIngest />
            </PrivateRoute>
          } />
          <Route path="/planner/monthly-planner" element={
            <PrivateRoute allowedRoles={['central-logistics-planner', 'admin', 'super-admin']}>
              <MonthlyPlannerPage />
            </PrivateRoute>
          } />
          <Route path="/planner/daily-schedule" element={
            <PrivateRoute allowedRoles={['central-logistics-planner', 'admin', 'super-admin']}>
              <DailyScheduleBoard />
            </PrivateRoute>
          } />
          <Route path="/planner/plan-approval" element={
            <PrivateRoute allowedRoles={['central-logistics-planner', 'admin', 'super-admin']}>
              <PlanApproval />
            </PrivateRoute>
          } />

          {/* Port Operations Routes - For port-operations-manager */}
          <Route path="/port/dashboard" element={
            <PrivateRoute allowedRoles={['port-operations-manager']}>
              <PortOperationsDashboard />
            </PrivateRoute>
          } />
          <Route path="/port/vessel-unloading" element={
            <PrivateRoute allowedRoles={['port-operations-manager']}>
              <VesselUnloading />
            </PrivateRoute>
          } />
          <Route path="/port/port-alerts" element={
            <PrivateRoute allowedRoles={['port-operations-manager']}>
              <PortAlerts />
            </PrivateRoute>
          } />
          <Route path="/port/stockyard" element={
            <PrivateRoute allowedRoles={['port-operations-manager']}>
              <PortStockyard />
            </PrivateRoute>
          } />
          <Route path="/port/master-data" element={
            <PrivateRoute allowedRoles={['port-operations-manager']}>
              <PortMasterData />
            </PrivateRoute>
          } />
          <Route path="/port/alerts" element={
            <PrivateRoute allowedRoles={['port-operations-manager']}>
              <Alerts />
            </PrivateRoute>
          } />

          {/* Rail Movement Routes - For rail-movement-controller */}
          <Route path="/rail/dashboard" element={
            <PrivateRoute allowedRoles={['rail-movement-controller']}>
              <RailDashboard />
            </PrivateRoute>
          } />
          <Route path="/rail/tracking" element={
            <PrivateRoute allowedRoles={['rail-movement-controller']}>
              <RakeTracking />
            </PrivateRoute>
          } />
          <Route path="/rail/scheduling" element={
            <PrivateRoute allowedRoles={['rail-movement-controller']}>
              <RailScheduling />
            </PrivateRoute>
          } />
          <Route path="/rail/event-update" element={
            <PrivateRoute allowedRoles={['rail-movement-controller']}>
              <RailEventUpdate />
            </PrivateRoute>
          } />
          <Route path="/rail/freight-rates" element={
            <PrivateRoute allowedRoles={['rail-movement-controller']}>
              <RailFreightRate />
            </PrivateRoute>
          } />
          <Route path="/rail/reports" element={
            <PrivateRoute allowedRoles={['rail-movement-controller']}>
              <Reports />
            </PrivateRoute>
          } />
          <Route path="/rail/alerts" element={
            <PrivateRoute allowedRoles={['rail-movement-controller']}>
              <Alerts />
            </PrivateRoute>
          } />

          {/* Plant Material Planning Routes - For plant-material-planner */}
          <Route path="/plant/dashboard" element={
            <PrivateRoute allowedRoles={['plant-material-planner']}>
              <PlantDashboard />
            </PrivateRoute>
          } />
          <Route path="/plant/demand-submission" element={
            <PrivateRoute allowedRoles={['plant-material-planner']}>
              <DemandSubmission />
            </PrivateRoute>
          } />
          <Route path="/plant/incoming-rakes" element={
            <PrivateRoute allowedRoles={['plant-material-planner']}>
              <IncomingRakes />
            </PrivateRoute>
          } />
          <Route path="/plant/receiving-confirmation" element={
            <PrivateRoute allowedRoles={['plant-material-planner']}>
              <ReceivingConfirmation />
            </PrivateRoute>
          } />
          <Route path="/plant/master-setup" element={
            <PrivateRoute allowedRoles={['plant-material-planner']}>
              <PlantMasterSetup />
            </PrivateRoute>
          } />
          <Route path="/plant/alerts" element={
            <PrivateRoute allowedRoles={['plant-material-planner']}>
              <Alerts />
            </PrivateRoute>
          } />

          {/* Field Operations Routes - For field-operations */}
          <Route path="/operations/dashboard" element={
            <PrivateRoute allowedRoles={['field-operations']}>
              <OperationsDashboard />
            </PrivateRoute>
          } />
          <Route path="/operations/rake-status" element={
            <PrivateRoute allowedRoles={['field-operations']}>
              <RakeStatusUpdate />
            </PrivateRoute>
          } />
          <Route path="/operations/incident-reporting" element={
            <PrivateRoute allowedRoles={['field-operations']}>
              <IncidentReporting />
            </PrivateRoute>
          } />
          <Route path="/operations/documentation-upload" element={
            <PrivateRoute allowedRoles={['field-operations']}>
              <DocumentationUpload />
            </PrivateRoute>
          } />
          <Route path="/operations/rake-tracking" element={
            <PrivateRoute allowedRoles={['field-operations']}>
              <RakeTracking />
            </PrivateRoute>
          } />
          <Route path="/operations/alerts" element={
            <PrivateRoute allowedRoles={['field-operations']}>
              <Alerts />
            </PrivateRoute>
          } />
        </Route>
      </Routes>
    </>
  );
}

export default App;
