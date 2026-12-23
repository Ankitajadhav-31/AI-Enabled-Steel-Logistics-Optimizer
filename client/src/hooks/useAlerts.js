import { useState, useEffect } from 'react';
import { alertService } from '../services/alert.service';
import { toast } from 'react-hot-toast';

export const useAlerts = () => {
  const [alerts, setAlerts] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAlerts = async () => {
    try {
      setLoading(true);
      const data = await alertService.getAllAlerts();
      setAlerts(data);
      setError(null);
    } catch (err) {
      setError(err.message);
      toast.error('Failed to fetch alerts');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const data = await alertService.getAlertStats();
      setStats(data);
    } catch (err) {
      console.error('Failed to fetch alert stats:', err);
    }
  };

  const markAsRead = async (id) => {
    try {
      await alertService.markAsRead(id);
      setAlerts(alerts.map(a => a.id === id ? { ...a, isRead: true } : a));
      toast.success('Alert marked as read');
    } catch (err) {
      toast.error('Failed to mark alert as read');
    }
  };

  const markAllAsRead = async () => {
    try {
      await alertService.markAllAsRead();
      setAlerts(alerts.map(a => ({ ...a, isRead: true })));
      toast.success('All alerts marked as read');
    } catch (err) {
      toast.error('Failed to mark all alerts as read');
    }
  };

  const resolveAlert = async (id) => {
    try {
      await alertService.resolveAlert(id);
      setAlerts(alerts.filter(a => a.id !== id));
      toast.success('Alert resolved');
    } catch (err) {
      toast.error('Failed to resolve alert');
    }
  };

  useEffect(() => {
    fetchAlerts();
    fetchStats();
  }, []);

  return {
    alerts,
    stats,
    loading,
    error,
    fetchAlerts,
    markAsRead,
    markAllAsRead,
    resolveAlert,
  };
};
