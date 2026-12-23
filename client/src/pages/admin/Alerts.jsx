import { Bell, AlertTriangle, Info, CheckCircle } from 'lucide-react';
import { useAlerts } from '../../hooks/useAlerts';
import LoadingSpinner from '../../components/LoadingSpinner';
import ErrorMessage from '../../components/ErrorMessage';
import EmptyState from '../../components/EmptyState';

const Alerts = () => {
  const { alerts, loading, error, markAsRead, resolveAlert, fetchAlerts } = useAlerts();

  if (loading) return <LoadingSpinner message="Loading alerts..." />;
  if (error) return <ErrorMessage error={error} onRetry={fetchAlerts} />;

  if (!alerts || alerts.length === 0) {
    return (
      <EmptyState 
        icon={Bell}
        title="No Alerts" 
        message="All clear! No alerts at this time."
      />
    );
  }

  const handleMarkAsRead = async (alertId) => {
    await markAsRead(alertId);
  };

  const handleResolve = async (alertId) => {
    await resolveAlert(alertId);
  };

  const getIcon = (type) => {
    switch (type) {
      case 'delay':
      case 'demurrage':
        return AlertTriangle;
      case 'stock':
      case 'congestion':
        return Bell;
      default:
        return Info;
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-100 text-red-700 border-red-200';
      case 'warning':
        return 'bg-orange-100 text-orange-700 border-orange-200';
      default:
        return 'bg-blue-100 text-blue-700 border-blue-200';
    }
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Alerts & Notifications</h1>
        <button className="px-4 py-2 border rounded-lg hover:bg-gray-50">
          Mark All as Read
        </button>
      </div>

      {/* Alert Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <div className="card">
          <div className="flex items-center gap-3 mb-2">
            <AlertTriangle className="w-5 h-5 text-red-600" />
            <span className="text-sm text-gray-600">Critical</span>
          </div>
          <p className="text-3xl font-bold">{alerts.filter(a => a.severity === 'critical' && a.status !== 'resolved').length}</p>
        </div>
        <div className="card">
          <div className="flex items-center gap-3 mb-2">
            <Bell className="w-5 h-5 text-orange-600" />
            <span className="text-sm text-gray-600">Warning</span>
          </div>
          <p className="text-3xl font-bold">{alerts.filter(a => a.severity === 'warning' && a.status !== 'resolved').length}</p>
        </div>
        <div className="card">
          <div className="flex items-center gap-3 mb-2">
            <Info className="w-5 h-5 text-blue-600" />
            <span className="text-sm text-gray-600">Info</span>
          </div>
          <p className="text-3xl font-bold">{alerts.filter(a => a.severity === 'info' && a.status !== 'resolved').length}</p>
        </div>
        <div className="card">
          <div className="flex items-center gap-3 mb-2">
            <CheckCircle className="w-5 h-5 text-green-600" />
            <span className="text-sm text-gray-600">Resolved</span>
          </div>
          <p className="text-3xl font-bold">{alerts.filter(a => a.status === 'resolved').length}</p>
        </div>
      </div>

      {/* Alerts List */}
      <div className="card">
        <h3 className="text-lg font-semibold mb-4">All Alerts</h3>
        <div className="space-y-3">
          {alerts.map((alert) => {
            const Icon = getIcon(alert.type);
            return (
              <div
                key={alert.id}
                className={`p-4 rounded-lg border-l-4 ${getSeverityColor(alert.severity)} ${
                  !alert.isRead ? 'bg-opacity-100' : 'bg-opacity-50'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <Icon className="w-5 h-5 mt-1" />
                    <div>
                      <h4 className="font-semibold mb-1">{alert.title}</h4>
                      <p className="text-sm mb-2">{alert.message}</p>
                      <p className="text-xs opacity-75">{new Date(alert.createdAt).toLocaleString()}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {!alert.isRead && (
                      <button 
                        onClick={() => handleMarkAsRead(alert._id)}
                        className="px-3 py-1 bg-white rounded-lg text-sm hover:bg-gray-50"
                      >
                        Mark Read
                      </button>
                    )}
                    {alert.status !== 'resolved' && (
                      <button 
                        onClick={() => handleResolve(alert._id)}
                        className="px-3 py-1 bg-white rounded-lg text-sm hover:bg-gray-50"
                      >
                        Resolve
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Alerts;
