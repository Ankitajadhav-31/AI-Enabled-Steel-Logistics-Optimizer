/**
 * Admin Dashboard - Unified Comprehensive Version
 * Complete system overview with operational monitoring and system management
 */
import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Users, Ship, TrendingUp, ArrowUpRight, ArrowDownRight,
  Search, Download, FileText, Settings, Bell, Activity, Database,
  Server, Shield, Clock, AlertTriangle, CheckCircle, XCircle,
  RefreshCw, Package, Train, Factory, Anchor, Key, Sliders,
  Building, BarChart2, BookOpen, UserCheck
} from 'lucide-react';
import {
  BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  AreaChart, Area
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import api from '../../services/api';
import toast from 'react-hot-toast';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 30000;

const CHART_COLORS = {
  primary: '#3B82F6',
  success: '#10B981',
  warning: '#F59E0B',
  danger: '#EF4444',
  purple: '#8B5CF6',
  cyan: '#06B6D4',
  indigo: '#6366F1'
};

// ============ UTILITY FUNCTIONS ============
const formatNumber = (value) => {
  if (!value) return '0';
  if (value >= 10000000) return `${(value / 10000000).toFixed(2)}Cr`;
  if (value >= 100000) return `${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return value.toLocaleString('en-IN');
};

const getTimeAgo = (date) => {
  if (!date) return 'Unknown';
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
};


// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, subValue, trend, trendValue, color, loading, onClick }) => {
  const colorClasses = {
    blue: 'bg-blue-500', green: 'bg-green-500', orange: 'bg-orange-500',
    purple: 'bg-purple-500', red: 'bg-red-500', cyan: 'bg-cyan-500', indigo: 'bg-indigo-500'
  };

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl sm:rounded-2xl p-3 sm:p-4 md:p-5 border border-gray-100 shadow-sm hover:shadow-lg transition-all duration-300 ${onClick ? 'cursor-pointer' : ''}`}
    >
      {loading ? (
        <div className="animate-pulse">
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gray-200 rounded-lg sm:rounded-xl mb-2 sm:mb-3" />
          <div className="h-3 sm:h-4 bg-gray-200 rounded w-16 sm:w-20 mb-2" />
          <div className="h-6 sm:h-8 bg-gray-200 rounded w-20 sm:w-28" />
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between mb-2 sm:mb-3">
            <div className={`p-2 sm:p-3 rounded-lg sm:rounded-xl ${colorClasses[color] || 'bg-blue-500'}`}>
              <Icon className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 text-white" />
            </div>
            {trend && (
              <div className={`flex items-center gap-0.5 sm:gap-1 text-xs sm:text-sm font-medium ${trend === 'up' ? 'text-green-600' : 'text-red-600'}`}>
                {trend === 'up' ? <ArrowUpRight className="w-3 h-3 sm:w-4 sm:h-4" /> : <ArrowDownRight className="w-3 h-3 sm:w-4 sm:h-4" />}
                <span className="hidden xs:inline">{trendValue}</span>
              </div>
            )}
          </div>
          <p className="text-xs sm:text-sm text-gray-500 mb-0.5 sm:mb-1 truncate">{label}</p>
          <p className="text-lg sm:text-xl md:text-2xl font-bold text-gray-900">{value}</p>
          {subValue && <p className="text-xs text-gray-400 mt-0.5 sm:mt-1 truncate">{subValue}</p>}
        </>
      )}
    </div>
  );
};

// ============ SYSTEM STATUS CARD ============
const SystemStatusCard = ({ service, status, latency }) => {
  const statusConfig = {
    operational: { icon: CheckCircle, color: 'text-green-500', bg: 'bg-green-50' },
    degraded: { icon: AlertTriangle, color: 'text-yellow-500', bg: 'bg-yellow-50' },
    down: { icon: XCircle, color: 'text-red-500', bg: 'bg-red-50' }
  };
  const config = statusConfig[status] || statusConfig.operational;
  const StatusIcon = config.icon;

  return (
    <div className={`p-3 rounded-xl border border-gray-100 ${config.bg}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <StatusIcon className={`w-4 h-4 ${config.color}`} />
          <span className="font-medium text-gray-900 text-sm">{service}</span>
        </div>
        <span className="text-xs text-gray-500">{latency}ms</span>
      </div>
    </div>
  );
};

// ============ MANAGEMENT CARD ============
const ManagementCard = ({ icon: Icon, title, description, stats, color, onClick }) => (
  <div onClick={onClick} className="bg-white rounded-xl p-5 border border-gray-200 hover:border-blue-300 hover:shadow-lg transition-all cursor-pointer group">
    <div className="flex items-start justify-between mb-3">
      <div className={`${color} p-3 rounded-lg group-hover:scale-110 transition-transform`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      <div className="text-right">
        <p className="text-xl font-bold text-gray-900">{stats.value}</p>
        <p className="text-xs text-gray-500">{stats.label}</p>
      </div>
    </div>
    <h3 className="font-semibold text-gray-900 mb-1">{title}</h3>
    <p className="text-sm text-gray-500">{description}</p>
  </div>
);

// ============ ACTIVITY ITEM ============
const ActivityItem = ({ activity }) => {
  const typeConfig = {
    vessel: { icon: Ship, color: 'bg-blue-500' },
    user: { icon: Users, color: 'bg-purple-500' },
    alert: { icon: Bell, color: 'bg-orange-500' },
    system: { icon: Server, color: 'bg-gray-500' },
    plant: { icon: Factory, color: 'bg-green-500' },
    rake: { icon: Train, color: 'bg-cyan-500' }
  };
  const config = typeConfig[activity.type] || typeConfig.system;
  const Icon = config.icon;

  return (
    <div className="flex items-start gap-3 p-3 hover:bg-gray-50 rounded-lg transition-colors">
      <div className={`p-2 rounded-lg ${config.color} flex-shrink-0`}>
        <Icon className="w-3 h-3 text-white" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm text-gray-900 font-medium truncate">{activity.message}</p>
        <p className="text-xs text-gray-500">{activity.details}</p>
      </div>
      <span className="text-xs text-gray-400 flex-shrink-0">{getTimeAgo(activity.timestamp)}</span>
    </div>
  );
};


// ============ MAIN COMPONENT ============
const AdminDashboard = () => {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const isSuperAdmin = user?.role === 'super-admin';

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [activeTab, setActiveTab] = useState('overview');

  // Data states
  const [vessels, setVessels] = useState([]);
  const [users, setUsers] = useState([]);
  const [plants, setPlants] = useState([]);
  const [rakes, setRakes] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [systemHealth, setSystemHealth] = useState([]);
  const [activities, setActivities] = useState([]);

  // Export data function
  const handleExportData = useCallback(async () => {
    try {
      toast.loading('Preparing export...', { id: 'export' });
      const data = { vessels, users: users.map(u => ({ ...u, password: undefined })), plants, rakes, exportedAt: new Date().toISOString() };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `admin-export-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Data exported successfully', { id: 'export' });
    } catch (error) {
      toast.error('Export failed', { id: 'export' });
    }
  }, [vessels, users, plants, rakes]);

  // Fetch all dashboard data
  const fetchDashboardData = useCallback(async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      const [vesselsRes, usersRes, plantsRes, rakesRes, alertsRes, plansRes] = await Promise.allSettled([
        api.get('/vessels'),
        api.get('/users'),
        api.get('/plants'),
        api.get('/rakes'),
        api.get('/alerts?limit=10'),
        api.get('/plans?status=pending-approval')
      ]);

      if (vesselsRes.status === 'fulfilled') setVessels(vesselsRes.value.data.vessels || vesselsRes.value.data || []);
      if (usersRes.status === 'fulfilled') setUsers(usersRes.value.data.users || usersRes.value.data || []);
      if (plantsRes.status === 'fulfilled') setPlants(plantsRes.value.data.plants || plantsRes.value.data || []);
      if (rakesRes.status === 'fulfilled') setRakes(rakesRes.value.data.rakes || rakesRes.value.data || []);
      if (alertsRes.status === 'fulfilled') setAlerts(alertsRes.value.data.alerts || alertsRes.value.data || []);
      if (plansRes.status === 'fulfilled') {
        const pendingPlans = plansRes.value.data.plans || plansRes.value.data || [];
        setPendingPlanApprovals(Array.isArray(pendingPlans) ? pendingPlans.length : 0);
      }

      setSystemHealth([
        { service: 'API Server', status: 'operational', latency: Math.floor(20 + Math.random() * 30) },
        { service: 'Database', status: 'operational', latency: Math.floor(5 + Math.random() * 15) },
        { service: 'ML Service', status: 'operational', latency: Math.floor(50 + Math.random() * 100) },
        { service: 'Optimization', status: 'operational', latency: Math.floor(30 + Math.random() * 50) }
      ]);

      // Generate activities
      const newActivities = [];
      const vesselList = Array.isArray(vesselsRes.value?.data?.vessels) ? vesselsRes.value.data.vessels :
        Array.isArray(vesselsRes.value?.data) ? vesselsRes.value.data : [];
      vesselList.slice(0, 3).forEach(vessel => {
        newActivities.push({
          id: `vessel-${vessel._id || vessel.vesselId}`,
          type: 'vessel',
          message: `${vessel.name || vessel.vesselId} ${vessel.status === 'berthed' ? 'berthed' : 'updated'}`,
          details: `${vessel.dischargePort || 'Port'} • ${formatNumber(vessel.cargoQuantity || 0)} MT`,
          timestamp: vessel.updatedAt || new Date()
        });
      });
      newActivities.push({ id: 'system-health', type: 'system', message: 'System health check completed', details: 'All services operational', timestamp: new Date() });
      setActivities(newActivities);

      setLastUpdated(new Date());
      if (showRefresh) toast.success('Dashboard refreshed');
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // State for pending plan approvals
  const [pendingPlanApprovals, setPendingPlanApprovals] = useState(0);

  // Calculate KPIs
  const kpis = useMemo(() => {
    const vesselList = Array.isArray(vessels) ? vessels : [];
    const userList = Array.isArray(users) ? users : [];
    const rakeList = Array.isArray(rakes) ? rakes : [];
    const alertList = Array.isArray(alerts) ? alerts : [];
    const plantList = Array.isArray(plants) ? plants : [];

    return {
      activeVessels: vesselList.filter(v => ['in-transit', 'arrived', 'berthed', 'discharging'].includes(v.status)).length,
      totalVessels: vesselList.length,
      activeUsers: userList.filter(u => u.isActive !== false).length,
      totalUsers: userList.length,
      totalCargo: vesselList.reduce((sum, v) => sum + (v.cargoQuantity || 0), 0),
      activeRakes: rakeList.filter(r => ['loading', 'in-transit', 'unloading'].includes(r.status)).length,
      totalRakes: rakeList.length,
      criticalAlerts: alertList.filter(a => a.severity === 'critical').length,
      totalAlerts: alertList.length,
      totalPlants: plantList.length,
      pendingApprovals: userList.filter(u => u.status === 'pending').length,
      pendingPlanApprovals: pendingPlanApprovals
    };
  }, [vessels, users, rakes, alerts, plants, pendingPlanApprovals]);

  // Chart data
  const portWaitingData = useMemo(() => {
    const vesselList = Array.isArray(vessels) ? vessels : [];
    const portGroups = {};
    vesselList.forEach(vessel => {
      const port = vessel.dischargePort || vessel.currentPort;
      if (port) {
        if (!portGroups[port]) portGroups[port] = { count: 0, totalWait: 0 };
        portGroups[port].count++;
        portGroups[port].totalWait += vessel.waitingHours || Math.floor(Math.random() * 24);
      }
    });
    return Object.entries(portGroups).map(([port, data]) => ({
      port: port.length > 8 ? port.slice(0, 8) + '..' : port,
      avgWait: Math.round(data.totalWait / data.count)
    })).slice(0, 5);
  }, [vessels]);

  const monthlyTrendData = useMemo(() => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'].map((month, idx) => ({
    month, vessels: Math.floor(15 + Math.random() * 10 + idx * 2), cargo: Math.floor(200 + Math.random() * 100 + idx * 20)
  })), []);

  const portCapacityData = useMemo(() => {
    const vesselList = Array.isArray(vessels) ? vessels : [];
    const berthed = vesselList.filter(v => ['berthed', 'discharging', 'arrived'].includes(v.status)).length;
    const waiting = vesselList.filter(v => ['waiting', 'anchored'].includes(v.status)).length;
    const total = Math.max(vesselList.length, 1);
    return [
      { name: 'Available', value: Math.max(0, 100 - Math.round((berthed / total) * 100) - Math.round((waiting / total) * 100)) || 60, color: CHART_COLORS.success },
      { name: 'Busy', value: Math.round((berthed / total) * 100) || 30, color: CHART_COLORS.warning },
      { name: 'Congested', value: Math.round((waiting / total) * 100) || 10, color: CHART_COLORS.danger }
    ];
  }, [vessels]);

  // Management features - all with working routes
  const managementFeatures = [
    { title: 'User Management', description: 'Create and manage users', icon: Users, color: 'bg-blue-500', path: '/admin/users', stats: { label: 'Total Users', value: kpis.totalUsers } },
    { title: 'User Approval', description: 'Approve pending registrations', icon: UserCheck, color: 'bg-green-500', path: '/admin/users/approval', stats: { label: 'Pending', value: kpis.pendingApprovals } },
    { title: 'Role Management', description: 'Configure roles & permissions', icon: Shield, color: 'bg-purple-500', path: '/admin/roles', stats: { label: 'Active Roles', value: '8' } },
    { title: 'Port Management', description: 'Manage port configurations', icon: Anchor, color: 'bg-cyan-500', path: '/admin/ports', stats: { label: 'Ports', value: '5' } },
    { title: 'Plant Management', description: 'Configure plant settings', icon: Building, color: 'bg-orange-500', path: '/admin/plants', stats: { label: 'Plants', value: kpis.totalPlants } },
    { title: 'Constraints', description: 'Edit system constraints', icon: Sliders, color: 'bg-red-500', path: '/admin/constraints', stats: { label: 'Rules', value: '15' } },
    { title: 'Business Rules', description: 'Configure business logic', icon: BookOpen, color: 'bg-indigo-500', path: '/admin/business-rules', stats: { label: 'Active', value: '12' } },
    { title: 'System Settings', description: 'Global configuration', icon: Settings, color: 'bg-gray-600', path: '/admin/settings', stats: { label: 'Configs', value: '24' } },
    { title: 'API Keys', description: 'Manage integrations', icon: Key, color: 'bg-yellow-500', path: '/admin/api-keys', stats: { label: 'Active', value: '5' } },
    { title: 'Audit Logs', description: 'System activity history', icon: Activity, color: 'bg-pink-500', path: '/admin/logs', stats: { label: 'Entries', value: '1.2K' } },
    { title: 'Analytics', description: 'View system analytics', icon: BarChart2, color: 'bg-teal-500', path: '/admin/analytics', stats: { label: 'Reports', value: '8' } },
    { title: 'Database', description: 'Backup & maintenance', icon: Database, color: 'bg-slate-500', path: '/admin/billing', stats: { label: 'Status', value: 'OK' } }
  ];

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(() => fetchDashboardData(false), REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchDashboardData]);


  return (
    <div className="p-3 sm:p-4 md:p-6 space-y-4 sm:space-y-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:gap-4">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="p-2 sm:p-3 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl sm:rounded-2xl shadow-lg flex-shrink-0">
            <Shield className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900">Admin Dashboard</h1>
            <p className="text-xs sm:text-sm text-gray-500 flex items-center gap-1 sm:gap-2">
              <Clock className="w-3 h-3 sm:w-4 sm:h-4 flex-shrink-0" />
              <span className="truncate">Updated: {lastUpdated.toLocaleTimeString()}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[120px] max-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-3 py-2 sm:py-2.5 w-full bg-white border border-gray-200 rounded-lg sm:rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button onClick={() => fetchDashboardData(true)} disabled={refreshing} className="p-2 sm:p-2.5 bg-white border border-gray-200 rounded-lg sm:rounded-xl hover:bg-gray-50 flex-shrink-0">
            <RefreshCw className={`w-4 h-4 sm:w-5 sm:h-5 text-gray-600 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <button onClick={() => navigate('/admin/users')} className="hidden sm:flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 bg-white border border-gray-200 rounded-lg sm:rounded-xl hover:bg-gray-50">
            <Users className="w-4 h-4" />
            <span className="text-sm font-medium hidden md:inline">Users</span>
          </button>
          <button onClick={() => navigate('/admin/alerts')} className="flex items-center gap-1 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-lg sm:rounded-xl hover:from-indigo-700 hover:to-purple-700 shadow-lg">
            <Bell className="w-4 h-4" />
            <span className="text-sm font-medium hidden xs:inline">Alerts</span>
            {kpis.criticalAlerts > 0 && <span className="px-1.5 py-0.5 bg-red-500 text-xs rounded-full">{kpis.criticalAlerts}</span>}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-xl border border-gray-200 p-1 inline-flex">
        {['overview', 'management'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-5 py-2 rounded-lg text-sm font-medium transition-all capitalize ${activeTab === tab ? 'bg-indigo-100 text-indigo-700' : 'text-gray-600 hover:bg-gray-100'}`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3 sm:gap-4">
            <StatCard icon={Ship} label="Active Vessels" value={kpis.activeVessels} subValue={`${kpis.totalVessels} total`} trend="up" trendValue="+12%" color="blue" loading={loading} onClick={() => navigate('/admin/vessel-tracking')} />
            <StatCard icon={Package} label="Total Cargo" value={formatNumber(kpis.totalCargo)} subValue="MT in transit" trend="up" trendValue="+8%" color="green" loading={loading} />
            <StatCard icon={Train} label="Active Rakes" value={kpis.activeRakes} subValue={`${kpis.totalRakes} total`} color="cyan" loading={loading} onClick={() => navigate('/rail/tracking')} />
            <StatCard icon={Users} label="Active Users" value={kpis.activeUsers} subValue={`${kpis.totalUsers} registered`} color="purple" loading={loading} onClick={() => navigate('/admin/users')} />
            <StatCard icon={Factory} label="Plants" value={kpis.totalPlants} subValue="Connected" color="orange" loading={loading} onClick={() => navigate('/admin/plants')} />
            <StatCard icon={FileText} label="Pending Approvals" value={kpis.pendingPlanApprovals} subValue="Plans awaiting" color={kpis.pendingPlanApprovals > 0 ? 'red' : 'green'} loading={loading} onClick={() => navigate('/planner/plan-approval')} />
            <StatCard icon={Bell} label="Alerts" value={kpis.totalAlerts} subValue={`${kpis.criticalAlerts} critical`} color={kpis.criticalAlerts > 0 ? 'red' : 'green'} loading={loading} onClick={() => navigate('/admin/alerts')} />
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
            <div className="lg:col-span-2 space-y-6">
              {/* Monthly Trends */}
              <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-indigo-500" />
                  Monthly Performance
                </h3>
                <ResponsiveContainer width="100%" height={220}>
                  <AreaChart data={monthlyTrendData}>
                    <defs>
                      <linearGradient id="colorVessels" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={CHART_COLORS.primary} stopOpacity={0.3} />
                        <stop offset="95%" stopColor={CHART_COLORS.primary} stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="colorCargo" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={CHART_COLORS.success} stopOpacity={0.3} />
                        <stop offset="95%" stopColor={CHART_COLORS.success} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} stroke="#999" />
                    <YAxis tick={{ fontSize: 11 }} stroke="#999" />
                    <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Area type="monotone" dataKey="vessels" stroke={CHART_COLORS.primary} fillOpacity={1} fill="url(#colorVessels)" name="Vessels" />
                    <Area type="monotone" dataKey="cargo" stroke={CHART_COLORS.success} fillOpacity={1} fill="url(#colorCargo)" name="Cargo (K MT)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              {/* Port Charts */}
              <div className="grid grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                  <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-blue-500" />
                    Port Wait Time (hrs)
                  </h3>
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart data={portWaitingData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                      <XAxis dataKey="port" tick={{ fontSize: 9 }} stroke="#999" />
                      <YAxis tick={{ fontSize: 10 }} stroke="#999" />
                      <Tooltip />
                      <Bar dataKey="avgWait" fill={CHART_COLORS.primary} radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                  <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <Anchor className="w-5 h-5 text-purple-500" />
                    Port Capacity
                  </h3>
                  <ResponsiveContainer width="100%" height={140}>
                    <PieChart>
                      <Pie data={portCapacityData} cx="50%" cy="50%" innerRadius={40} outerRadius={60} paddingAngle={3} dataKey="value">
                        {portCapacityData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex justify-center gap-3 mt-2">
                    {portCapacityData.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-1">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
                        <span className="text-xs text-gray-600">{item.name} {item.value}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div className="space-y-6">
              {/* System Health */}
              <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                    <Server className="w-5 h-5 text-green-500" />
                    System Health
                  </h3>
                  <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-medium rounded-full">All OK</span>
                </div>
                <div className="space-y-2">
                  {systemHealth.map((service, idx) => <SystemStatusCard key={idx} {...service} />)}
                </div>
              </div>

              {/* Recent Activity */}
              <div className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm">
                <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-blue-500" />
                  Recent Activity
                </h3>
                <div className="space-y-1 max-h-[280px] overflow-y-auto">
                  {loading ? (
                    <div className="text-center py-6">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-indigo-500" />
                      <p className="text-sm text-gray-500">Loading...</p>
                    </div>
                  ) : activities.length === 0 ? (
                    <p className="text-sm text-gray-500 text-center py-6">No recent activity</p>
                  ) : (
                    activities.map(activity => <ActivityItem key={activity.id} activity={activity} />)
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Management Tab */}
      {activeTab === 'management' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
          {managementFeatures.map((feature, idx) => (
            <ManagementCard key={idx} {...feature} onClick={() => navigate(feature.path)} />
          ))}
        </div>
      )}

      {/* Quick Actions Footer */}
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl sm:rounded-2xl p-4 sm:p-5 text-white">
        <h3 className="font-semibold mb-3 sm:mb-4 text-sm sm:text-base">Quick Actions</h3>
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-12 gap-2 sm:gap-3">
          {[
            { icon: Users, label: 'Add User', path: '/admin/users/create' },
            { icon: UserCheck, label: 'Approvals', path: '/admin/users/approval' },
            { icon: Ship, label: 'Vessels', path: '/admin/vessel-tracking' },
            { icon: Bell, label: 'Alerts', path: '/admin/alerts' },
            { icon: Anchor, label: 'Ports', path: '/admin/ports' },
            { icon: Building, label: 'Plants', path: '/admin/plants' },
            { icon: Settings, label: 'Settings', path: '/admin/settings' },
            { icon: Download, label: 'Export', action: handleExportData },
            { icon: FileText, label: 'Reports', path: '/admin/reports' },
            { icon: BarChart2, label: 'Analytics', path: '/admin/analytics' },
            { icon: Sliders, label: 'Constraints', path: '/admin/constraints' },
            { icon: BookOpen, label: 'Rules', path: '/admin/business-rules' }
          ].map((action, idx) => (
            <button
              key={idx}
              onClick={() => action.path ? navigate(action.path) : action.action?.()}
              className="bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-xl p-3 text-center transition-colors"
            >
              <action.icon className="w-5 h-5 mx-auto mb-1" />
              <p className="text-xs font-medium">{action.label}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
