import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Ship, Users, Settings, Brain, TrendingUp,
  GitCompare, Map, MessageSquare, Activity, Anchor, Factory,
  Package, BarChart3, FileText, Bell, LogOut, Shield, Key,
  DollarSign, Lock, Database, Server, Scale, Upload, FileCheck, X
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

const Sidebar = ({ isOpen, onClose, isMobile }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleLinkClick = () => {
    if (isMobile) {
      onClose();
    }
  };

  // Super Admin Links - Complete System Control
  const superAdminLinks = [
    { to: '/admin/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/planner/plan-approval', icon: FileCheck, label: 'Plan Approval' },
    { to: '/admin/users/approval', icon: Shield, label: 'User Approval' },
    { to: '/admin/users', icon: Users, label: 'User Management' },
    { to: '/admin/roles', icon: Shield, label: 'Role Management' },
    { to: '/admin/ports', icon: Anchor, label: 'Port Management' },
    { to: '/admin/plants', icon: Factory, label: 'Plant Management' },
    { to: '/admin/constraints', icon: Settings, label: 'Constraints' },
    { to: '/admin/analytics', icon: BarChart3, label: 'Analytics' },
    { to: '/admin/reports', icon: FileText, label: 'Reports' },
    { to: '/admin/alerts', icon: Bell, label: 'Alerts' },
    { to: '/admin/business-rules', icon: Shield, label: 'Business Rules' },
    { to: '/admin/logs', icon: FileText, label: 'Audit Logs' },
    { to: '/planner/reconciliation', icon: Scale, label: 'Reconciliation' },
    { to: '/admin/settings', icon: Settings, label: 'Settings' },
  ];

  // Central Logistics Planner Links
  const centralPlannerLinks = [
    { to: '/planner/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/planner/vessel-input', icon: Ship, label: 'Vessel Input' },
    { to: '/planner/dispatch-plan', icon: FileText, label: 'Dispatch Plan' },
    { to: '/planner/plan-submission', icon: FileText, label: 'Plan Submission' },
    { to: '/planner/plan-history', icon: FileText, label: 'Plan History' },
    { to: '/planner/optimization', icon: TrendingUp, label: 'Optimization' },
    { to: '/planner/plan-approval', icon: FileCheck, label: 'Plan Approval' },
    { to: '/planner/what-if', icon: GitCompare, label: 'What-If Analysis' },
    { to: '/planner/ai-prediction', icon: Brain, label: 'AI Predictions' },
    { to: '/planner/sensitivity', icon: Activity, label: 'Sensitivity Analysis' },
    { to: '/planner/reconciliation', icon: Scale, label: 'Reconciliation' },
    { to: '/planner/execution-ingest', icon: Upload, label: 'Execution Ingest' },
    { to: '/planner/monthly-planner', icon: LayoutDashboard, label: 'Monthly Planner' },
    { to: '/planner/daily-schedule', icon: Activity, label: 'Daily Schedule' },
  ];

  // Port Operations Manager Links
  const portOperationsLinks = [
    { to: '/port/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/port/vessel-unloading', icon: Ship, label: 'Vessel Unloading' },
    { to: '/port/stockyard', icon: Package, label: 'Port Stockyard' },
    { to: '/port/master-data', icon: Settings, label: 'Port Master Data' },
    { to: '/port/port-alerts', icon: Bell, label: 'Port Alerts' },
  ];

  // Rail Movement Controller Links
  const railControllerLinks = [
    { to: '/rail/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/rail/scheduling', icon: Activity, label: 'Rake Scheduling' },
    { to: '/rail/tracking', icon: Map, label: 'Rake Tracking' },
    { to: '/rail/event-update', icon: Activity, label: 'Rail Event Update' },
    { to: '/rail/freight-rates', icon: DollarSign, label: 'Freight Rates' },
  ];

  // Plant Material Planner Links
  const plantPlannerLinks = [
    { to: '/plant/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/plant/demand-submission', icon: FileText, label: 'Material Demand' },
    { to: '/plant/incoming-rakes', icon: Activity, label: 'Incoming Rakes' },
    { to: '/plant/receiving-confirmation', icon: Package, label: 'Receiving Confirmation' },
    { to: '/plant/master-setup', icon: Settings, label: 'Plant Master Setup' },
  ];

  // Field Operations Links
  const fieldOperationsLinks = [
    { to: '/operations/dashboard', icon: LayoutDashboard, label: 'Task List' },
    { to: '/operations/rake-status', icon: Activity, label: 'Rake Status Update' },
    { to: '/operations/incident-reporting', icon: Bell, label: 'Incident Reporting' },
    { to: '/operations/documentation-upload', icon: FileText, label: 'Documentation Upload' },
  ];

  // Select links based on role
  const getLinks = () => {
    switch (user?.role) {
      case 'super-admin':
      case 'admin':
        return superAdminLinks;
      case 'central-logistics-planner':
        return centralPlannerLinks;
      case 'port-operations-manager':
        return portOperationsLinks;
      case 'rail-movement-controller':
        return railControllerLinks;
      case 'plant-material-planner':
        return plantPlannerLinks;
      case 'field-operations':
        return fieldOperationsLinks;
      default:
        return centralPlannerLinks;
    }
  };

  const links = getLinks();

  const sidebarClasses = isMobile
    ? `fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 flex flex-col transform transition-transform duration-300 ease-in-out ${isOpen ? 'translate-x-0' : '-translate-x-full'
    }`
    : 'hidden lg:flex w-64 bg-white border-r border-gray-200 flex-col h-screen';

  return (
    <aside className={sidebarClasses}>
      {/* Logo Section */}
      <div className="p-4 sm:p-6 border-b border-gray-200 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-primary rounded-xl flex items-center justify-center flex-shrink-0">
            <Ship className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-bold text-gray-900 truncate">LogisticAI</h1>
            <p className="text-xs text-gray-500 truncate">
              {user?.role === 'super-admin' || user?.role === 'admin' ? 'Admin Portal' :
                user?.role === 'central-logistics-planner' ? 'Logistics Planner' :
                  user?.role === 'port-operations-manager' ? 'Port Operations' :
                    user?.role === 'rail-movement-controller' ? 'Rail Controller' :
                      user?.role === 'plant-material-planner' ? 'Plant Planner' :
                        user?.role === 'field-operations' ? 'Field Operations' :
                          'Portal'}
            </p>
          </div>
        </div>
        {/* Close button for mobile */}
        {isMobile && (
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg lg:hidden"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-2 sm:p-3 overflow-y-auto">
        {links.map((link) => {
          const Icon = link.icon;
          const isActive = location.pathname === link.to;
          return (
            <Link
              key={link.to}
              to={link.to}
              onClick={handleLinkClick}
              className={`flex items-center gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg mb-1 transition-colors ${isActive
                ? 'bg-blue-50 text-primary'
                : 'text-gray-600 hover:bg-gray-50'
                }`}
            >
              <Icon className="w-5 h-5 flex-shrink-0" />
              <span className="text-sm font-medium truncate">{link.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Logout Button at Bottom */}
      <div className="p-2 sm:p-3 border-t border-gray-200">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg w-full text-red-600 hover:bg-red-50 transition-colors"
        >
          <LogOut className="w-5 h-5 flex-shrink-0" />
          <span className="text-sm font-medium">Logout</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
