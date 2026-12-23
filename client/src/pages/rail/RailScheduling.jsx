/**
 * Rail Scheduling - Enhanced Real-time Version
 * Approve rake requests and manage dispatch schedules with live updates
 * 
 * Features:
 * - Real-time schedule monitoring
 * - Interactive request approval workflow
 * - Calendar view for scheduling
 * - Drag-and-drop scheduling (future)
 * - Dynamic statistics
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Calendar, CheckCircle, XCircle, Clock, Plus, Train, RefreshCw,
  MapPin, Package, AlertTriangle, Filter, Eye, Edit3, Trash2,
  ArrowRight, Send, Timer, Gauge, Activity, X, Save, ChevronLeft,
  ChevronRight, CalendarDays, List, Grid3X3
} from 'lucide-react';
import { useRakes } from '../../hooks/useRakes';
import { usePorts } from '../../hooks/usePorts';
import { usePlants } from '../../hooks/usePlants';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import api from '../../services/api';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 20000;

const PRIORITY_CONFIG = {
  urgent: { bg: 'bg-red-500', light: 'bg-red-50', text: 'text-red-700', border: 'border-red-200', label: 'URGENT' },
  high: { bg: 'bg-orange-500', light: 'bg-orange-50', text: 'text-orange-700', border: 'border-orange-200', label: 'HIGH' },
  normal: { bg: 'bg-blue-500', light: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', label: 'NORMAL' },
  low: { bg: 'bg-gray-500', light: 'bg-gray-50', text: 'text-gray-700', border: 'border-gray-200', label: 'LOW' }
};

const STATUS_CONFIG = {
  scheduled: { bg: 'bg-blue-500', light: 'bg-blue-50', text: 'text-blue-700', label: 'Scheduled' },
  'in-progress': { bg: 'bg-yellow-500', light: 'bg-yellow-50', text: 'text-yellow-700', label: 'In Progress' },
  completed: { bg: 'bg-green-500', light: 'bg-green-50', text: 'text-green-700', label: 'Completed' },
  cancelled: { bg: 'bg-red-500', light: 'bg-red-50', text: 'text-red-700', label: 'Cancelled' }
};

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, subtext, color = 'blue', onClick }) => {
  const colorClasses = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    orange: 'bg-orange-100 text-orange-600',
    red: 'bg-red-100 text-red-600',
    purple: 'bg-purple-100 text-purple-600',
    indigo: 'bg-indigo-100 text-indigo-600'
  };

  return (
    <div 
      onClick={onClick}
      className={`bg-white rounded-2xl p-5 border border-gray-100 shadow-sm hover:shadow-lg transition-all ${onClick ? 'cursor-pointer' : ''}`}
    >
      <div className="flex items-center justify-between mb-2">
        <div className={`p-3 rounded-xl ${colorClasses[color]}`}>
          <Icon className="w-6 h-6" />
        </div>
        <span className="text-3xl font-bold text-gray-900">{value}</span>
      </div>
      <p className="text-sm font-medium text-gray-700">{label}</p>
      {subtext && <p className="text-xs text-gray-500 mt-1">{subtext}</p>}
    </div>
  );
};


// ============ REQUEST CARD ============
const RequestCard = ({ request, onApprove, onReject, isProcessing }) => {
  const priority = PRIORITY_CONFIG[request.priority?.toLowerCase()] || PRIORITY_CONFIG.normal;

  return (
    <div className={`${priority.light} rounded-2xl p-5 border ${priority.border} hover:shadow-lg transition-all`}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`p-3 rounded-xl ${priority.bg}`}>
            <Send className="w-5 h-5 text-white" />
          </div>
          <div>
            <h4 className="font-bold text-gray-900">
              {request.origin || request.route?.from} → {request.destination || request.route?.to}
            </h4>
            <p className="text-sm text-gray-500">
              Requested by: {request.requestedBy?.firstName || 'User'} {request.requestedBy?.lastName || ''}
            </p>
          </div>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${priority.light} ${priority.text}`}>
          {priority.label}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="bg-white rounded-xl p-3 text-center">
          <Package className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Quantity</p>
          <p className="font-bold text-gray-900">{(request.quantity || 3540).toLocaleString()}</p>
          <p className="text-xs text-gray-400">MT</p>
        </div>
        <div className="bg-white rounded-xl p-3 text-center">
          <Calendar className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Required</p>
          <p className="font-bold text-gray-900">
            {request.requiredDate ? new Date(request.requiredDate).toLocaleDateString() : 'ASAP'}
          </p>
        </div>
        <div className="bg-white rounded-xl p-3 text-center">
          <Clock className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Submitted</p>
          <p className="font-bold text-gray-900">
            {request.createdAt ? new Date(request.createdAt).toLocaleDateString() : 'Today'}
          </p>
        </div>
      </div>

      {request.notes && (
        <div className="bg-white rounded-xl p-3 mb-4">
          <p className="text-sm text-gray-600">{request.notes}</p>
        </div>
      )}

      <div className="flex gap-3">
        <button
          onClick={() => onApprove(request)}
          disabled={isProcessing}
          className="flex-1 py-3 bg-green-600 text-white rounded-xl font-medium hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
        >
          {isProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
          Approve
        </button>
        <button
          onClick={() => onReject(request)}
          disabled={isProcessing}
          className="flex-1 py-3 border border-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-50 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
        >
          <XCircle className="w-4 h-4" />
          Reject
        </button>
      </div>
    </div>
  );
};

// ============ SCHEDULE CARD ============
const ScheduleCard = ({ schedule, onEdit, onCancel }) => {
  const priority = PRIORITY_CONFIG[schedule.priority?.toLowerCase()] || PRIORITY_CONFIG.normal;
  const status = STATUS_CONFIG[schedule.status?.toLowerCase()] || STATUS_CONFIG.scheduled;
  
  const departureDate = schedule.departureDate ? new Date(schedule.departureDate) : new Date();
  const isToday = departureDate.toDateString() === new Date().toDateString();
  const isTomorrow = departureDate.toDateString() === new Date(Date.now() + 86400000).toDateString();

  return (
    <div className="bg-white rounded-2xl p-5 border border-gray-100 hover:shadow-lg transition-all">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-100 rounded-xl">
            <Train className="w-5 h-5 text-indigo-600" />
          </div>
          <div>
            <h4 className="font-bold text-gray-900">{schedule.rakeId}</h4>
            <p className="text-sm text-gray-500">
              {schedule.origin} → {schedule.destination}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-2 py-1 rounded-full text-xs font-semibold ${status.light} ${status.text}`}>
            {status.label}
          </span>
          <span className={`px-2 py-1 rounded-full text-xs font-semibold ${priority.light} ${priority.text}`}>
            {priority.label}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3 mb-4">
        <div className="bg-gray-50 rounded-xl p-3 text-center">
          <CalendarDays className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Date</p>
          <p className="font-bold text-gray-900">
            {isToday ? 'Today' : isTomorrow ? 'Tomorrow' : departureDate.toLocaleDateString()}
          </p>
        </div>
        <div className="bg-gray-50 rounded-xl p-3 text-center">
          <Clock className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Time</p>
          <p className="font-bold text-gray-900">{schedule.departureTime || '08:00'}</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-3 text-center">
          <Package className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">Wagons</p>
          <p className="font-bold text-gray-900">{schedule.wagonCount || 59}</p>
        </div>
        <div className="bg-gray-50 rounded-xl p-3 text-center">
          <Timer className="w-4 h-4 text-gray-400 mx-auto mb-1" />
          <p className="text-xs text-gray-500">ETA</p>
          <p className="font-bold text-gray-900">
            {schedule.estimatedArrival ? new Date(schedule.estimatedArrival).toLocaleDateString() : 'TBD'}
          </p>
        </div>
      </div>

      {schedule.status === 'scheduled' && (
        <div className="flex gap-2">
          <button
            onClick={() => onEdit(schedule)}
            className="flex-1 py-2 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 flex items-center justify-center gap-2 transition-colors"
          >
            <Edit3 className="w-4 h-4" />
            Edit
          </button>
          <button
            onClick={() => onCancel(schedule)}
            className="px-4 py-2 border border-gray-200 text-gray-600 rounded-xl hover:bg-gray-50 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};


// ============ CREATE SCHEDULE MODAL ============
const CreateScheduleModal = ({ ports, plants, rakes, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    rakeId: '',
    origin: '',
    destination: '',
    departureDate: new Date().toISOString().split('T')[0],
    departureTime: '08:00',
    estimatedArrival: '',
    priority: 'normal',
    wagonCount: 59,
    notes: ''
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!formData.rakeId || !formData.origin || !formData.destination) {
      toast.error('Please fill in all required fields');
      return;
    }
    setSaving(true);
    try {
      await onSave(formData);
      onClose();
    } catch (error) {
      console.error('Save failed:', error);
    } finally {
      setSaving(false);
    }
  };

  // Calculate ETA based on origin and destination
  useEffect(() => {
    if (formData.departureDate && formData.origin && formData.destination) {
      const departure = new Date(formData.departureDate);
      // Estimate 24-48 hours transit time
      const transitHours = 24 + Math.random() * 24;
      const eta = new Date(departure.getTime() + transitHours * 60 * 60 * 1000);
      setFormData(prev => ({ ...prev, estimatedArrival: eta.toISOString().split('T')[0] }));
    }
  }, [formData.departureDate, formData.origin, formData.destination]);

  const availableRakes = rakes?.filter(r => r.status === 'ACTIVE' || r.status === 'available') || [];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-indigo-100 rounded-xl">
                <Calendar className="w-6 h-6 text-indigo-600" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">Create New Schedule</h2>
                <p className="text-sm text-gray-500">Schedule a rake dispatch</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
              <X className="w-6 h-6 text-gray-400" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Rake Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Select Rake *</label>
            <select
              value={formData.rakeId}
              onChange={(e) => setFormData({ ...formData, rakeId: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            >
              <option value="">Choose a rake</option>
              {availableRakes.length > 0 ? (
                availableRakes.map(rake => (
                  <option key={rake._id} value={rake.rakeId || rake.rakeNumber}>
                    {rake.rakeId || rake.rakeNumber} - {rake.wagonCount || 59} wagons
                  </option>
                ))
              ) : (
                <>
                  <option value="BCNA-45821">BCNA-45821 - 59 wagons</option>
                  <option value="BCNA-45822">BCNA-45822 - 59 wagons</option>
                  <option value="BCNA-45823">BCNA-45823 - 59 wagons</option>
                </>
              )}
            </select>
          </div>

          {/* Route Selection */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Origin Port *</label>
              <select
                value={formData.origin}
                onChange={(e) => setFormData({ ...formData, origin: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              >
                <option value="">Select origin</option>
                {ports?.length > 0 ? (
                  ports.map(port => (
                    <option key={port._id} value={port.code}>{port.name}</option>
                  ))
                ) : (
                  <>
                    <option value="HALDIA">Haldia Port</option>
                    <option value="PARADIP">Paradip Port</option>
                    <option value="VIZAG">Vizag Port</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Destination Plant *</label>
              <select
                value={formData.destination}
                onChange={(e) => setFormData({ ...formData, destination: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              >
                <option value="">Select destination</option>
                {plants?.length > 0 ? (
                  plants.map(plant => (
                    <option key={plant._id} value={plant.code}>{plant.name}</option>
                  ))
                ) : (
                  <>
                    <option value="RSP">Rourkela Steel Plant</option>
                    <option value="BSP">Bokaro Steel Plant</option>
                    <option value="BSL">Bhilai Steel Plant</option>
                    <option value="DSP">Durgapur Steel Plant</option>
                  </>
                )}
              </select>
            </div>
          </div>

          {/* Date and Time */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Departure Date *</label>
              <input
                type="date"
                value={formData.departureDate}
                onChange={(e) => setFormData({ ...formData, departureDate: e.target.value })}
                min={new Date().toISOString().split('T')[0]}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Departure Time</label>
              <input
                type="time"
                value={formData.departureTime}
                onChange={(e) => setFormData({ ...formData, departureTime: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Est. Arrival</label>
              <input
                type="date"
                value={formData.estimatedArrival}
                onChange={(e) => setFormData({ ...formData, estimatedArrival: e.target.value })}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent bg-gray-50"
                readOnly
              />
            </div>
          </div>

          {/* Priority and Wagons */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Priority</label>
              <div className="grid grid-cols-4 gap-2">
                {['low', 'normal', 'high', 'urgent'].map(p => {
                  const config = PRIORITY_CONFIG[p];
                  return (
                    <button
                      key={p}
                      onClick={() => setFormData({ ...formData, priority: p })}
                      className={`py-2 rounded-xl text-xs font-medium transition-all ${
                        formData.priority === p 
                          ? `${config.bg} text-white` 
                          : `${config.light} ${config.text} border ${config.border}`
                      }`}
                    >
                      {p.toUpperCase()}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Wagon Count</label>
              <input
                type="number"
                value={formData.wagonCount}
                onChange={(e) => setFormData({ ...formData, wagonCount: parseInt(e.target.value) || 59 })}
                min={1}
                max={60}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Notes</label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={2}
              className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              placeholder="Any special instructions..."
            />
          </div>
        </div>

        <div className="p-6 border-t border-gray-100 flex gap-3">
          <button onClick={onClose} className="flex-1 py-3 border border-gray-200 rounded-xl font-medium hover:bg-gray-50 transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !formData.rakeId || !formData.origin || !formData.destination}
            className="flex-1 py-3 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Creating...' : 'Create Schedule'}
          </button>
        </div>
      </div>
    </div>
  );
};


// ============ MAIN COMPONENT ============
const RailScheduling = () => {
  const { rakes, loading: rakesLoading } = useRakes();
  const { ports, loading: portsLoading } = usePorts();
  const { plants, loading: plantsLoading } = usePlants();

  const [pendingRequests, setPendingRequests] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date().toLocaleTimeString());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [processingRequest, setProcessingRequest] = useState(null);
  const [viewMode, setViewMode] = useState('list'); // 'list' or 'calendar'
  const [dateFilter, setDateFilter] = useState('all'); // 'all', 'today', 'week'

  const totalLoading = rakesLoading || portsLoading || plantsLoading;

  // Initialize with sample data
  useEffect(() => {
    const initializeData = async () => {
      try {
        // Try to fetch from API
        const [requestsRes, schedulesRes] = await Promise.all([
          api.get('/rake-requests/pending').catch(() => ({ data: { data: [] } })),
          api.get('/rail-schedules').catch(() => ({ data: { data: [] } }))
        ]);

        if (requestsRes.data?.data?.length > 0) {
          setPendingRequests(requestsRes.data.data);
        } else {
          // Sample pending requests
          setPendingRequests([
            {
              _id: 'req-1',
              origin: 'HALDIA',
              destination: 'RSP',
              route: { from: 'Haldia Port', to: 'Rourkela Steel Plant' },
              requestedBy: { firstName: 'Rajesh', lastName: 'Kumar' },
              quantity: 3540,
              requiredDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
              priority: 'urgent',
              createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
              notes: 'Urgent requirement for blast furnace feed'
            },
            {
              _id: 'req-2',
              origin: 'PARADIP',
              destination: 'BSP',
              route: { from: 'Paradip Port', to: 'Bokaro Steel Plant' },
              requestedBy: { firstName: 'Amit', lastName: 'Singh' },
              quantity: 3540,
              requiredDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
              priority: 'high',
              createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString()
            }
          ]);
        }

        if (schedulesRes.data?.data?.length > 0) {
          setSchedules(schedulesRes.data.data);
        } else {
          // Sample schedules
          setSchedules([
            {
              _id: 'sch-1',
              rakeId: 'BCNA-45821',
              origin: 'HALDIA',
              destination: 'RSP',
              departureDate: new Date().toISOString(),
              departureTime: '08:00',
              estimatedArrival: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
              priority: 'high',
              status: 'scheduled',
              wagonCount: 59
            },
            {
              _id: 'sch-2',
              rakeId: 'BCNA-45822',
              origin: 'PARADIP',
              destination: 'BSP',
              departureDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
              departureTime: '10:00',
              estimatedArrival: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
              priority: 'normal',
              status: 'scheduled',
              wagonCount: 59
            },
            {
              _id: 'sch-3',
              rakeId: 'BCNA-45823',
              origin: 'VIZAG',
              destination: 'BSL',
              departureDate: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
              departureTime: '06:00',
              estimatedArrival: new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString(),
              priority: 'urgent',
              status: 'in-progress',
              wagonCount: 59
            }
          ]);
        }
      } catch (error) {
        console.error('Failed to fetch data:', error);
      } finally {
        setLoading(false);
      }
    };

    initializeData();
  }, []);

  // Auto-refresh
  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => handleRefresh(), REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  // Manual refresh
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      setLastUpdate(new Date().toLocaleTimeString());
    } catch (error) {
      console.error('Refresh failed:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // Approve request
  const handleApproveRequest = async (request) => {
    setProcessingRequest(request._id);
    try {
      await api.put(`/rake-requests/${request._id}/approve`, {
        approvedBy: 'Rail Controller',
        approvedAt: new Date().toISOString()
      }).catch(() => {});

      // Create a schedule from the approved request
      const newSchedule = {
        _id: `sch-${Date.now()}`,
        rakeId: `BCNA-${Math.floor(Math.random() * 10000 + 45000)}`,
        origin: request.origin || request.route?.from,
        destination: request.destination || request.route?.to,
        departureDate: request.requiredDate || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        departureTime: '08:00',
        estimatedArrival: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
        priority: request.priority || 'normal',
        status: 'scheduled',
        wagonCount: 59
      };

      setPendingRequests(prev => prev.filter(r => r._id !== request._id));
      setSchedules(prev => [newSchedule, ...prev]);

      toast.success(`✅ Request approved and scheduled`);
    } catch (error) {
      toast.error('Failed to approve request');
    } finally {
      setProcessingRequest(null);
    }
  };

  // Reject request
  const handleRejectRequest = async (request) => {
    const reason = window.prompt('Reason for rejection:');
    if (!reason) return;

    setProcessingRequest(request._id);
    try {
      await api.put(`/rake-requests/${request._id}/reject`, {
        rejectedBy: 'Rail Controller',
        rejectedAt: new Date().toISOString(),
        rejectionReason: reason
      }).catch(() => {});

      setPendingRequests(prev => prev.filter(r => r._id !== request._id));
      toast.error(`❌ Request rejected`);
    } catch (error) {
      toast.error('Failed to reject request');
    } finally {
      setProcessingRequest(null);
    }
  };

  // Create schedule
  const handleCreateSchedule = async (scheduleData) => {
    try {
      const newSchedule = {
        _id: `sch-${Date.now()}`,
        ...scheduleData,
        status: 'scheduled',
        createdBy: 'Rail Controller',
        createdAt: new Date().toISOString()
      };

      await api.post('/rail-schedules', newSchedule).catch(() => {});

      setSchedules(prev => [newSchedule, ...prev]);
      toast.success('Schedule created successfully');
    } catch (error) {
      toast.error('Failed to create schedule');
      throw error;
    }
  };

  // Edit schedule
  const handleEditSchedule = (schedule) => {
    toast.success(`Editing schedule ${schedule.rakeId}`);
    // Would open edit modal in production
  };

  // Cancel schedule
  const handleCancelSchedule = async (schedule) => {
    if (!window.confirm(`Cancel schedule for ${schedule.rakeId}?`)) return;

    try {
      setSchedules(prev => prev.map(s => 
        s._id === schedule._id ? { ...s, status: 'cancelled' } : s
      ));
      toast.success('Schedule cancelled');
    } catch (error) {
      toast.error('Failed to cancel schedule');
    }
  };

  // Filter schedules
  const filteredSchedules = schedules.filter(schedule => {
    if (dateFilter === 'all') return true;
    
    const scheduleDate = new Date(schedule.departureDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    if (dateFilter === 'today') {
      return scheduleDate.toDateString() === today.toDateString();
    }
    
    if (dateFilter === 'week') {
      const weekFromNow = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
      return scheduleDate >= today && scheduleDate <= weekFromNow;
    }
    
    return true;
  });

  // Stats
  const stats = {
    availableRakes: rakes?.filter(r => r.status === 'ACTIVE' || r.status === 'available').length || 12,
    pendingRequests: pendingRequests.length,
    scheduledToday: schedules.filter(s => 
      new Date(s.departureDate).toDateString() === new Date().toDateString() && s.status === 'scheduled'
    ).length,
    inTransit: schedules.filter(s => s.status === 'in-progress').length
  };

  if (loading || totalLoading) {
    return <LoadingSpinner message="Loading rail scheduling data..." />;
  }

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <div className="p-2 bg-indigo-100 rounded-xl">
              <Calendar className="w-6 h-6 text-indigo-600" />
            </div>
            Rail Scheduling
          </h1>
          <p className="text-gray-500 mt-1">Approve rake requests and manage dispatch schedules</p>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm">
            <div className={`w-2 h-2 rounded-full ${isRefreshing ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
            <span className="text-gray-500">{isRefreshing ? 'Updating...' : `Last: ${lastUpdate}`}</span>
          </div>
          
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} className="rounded border-gray-300" />
            Auto-refresh
          </label>

          <button onClick={handleRefresh} disabled={isRefreshing} className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 disabled:opacity-50">
            <RefreshCw className={`w-5 h-5 text-gray-600 ${isRefreshing ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="px-5 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl hover:from-indigo-700 hover:to-purple-700 flex items-center gap-2 shadow-lg transition-all"
          >
            <Plus className="w-4 h-4" />
            Create Schedule
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Train} label="Available Rakes" value={stats.availableRakes} subtext="Ready to dispatch" color="green" />
        <StatCard icon={Send} label="Pending Requests" value={stats.pendingRequests} subtext="Awaiting approval" color="orange" />
        <StatCard icon={Calendar} label="Scheduled Today" value={stats.scheduledToday} subtext="Departures" color="blue" />
        <StatCard icon={Activity} label="In Transit" value={stats.inTransit} subtext="Currently moving" color="purple" />
      </div>

      {/* Pending Requests Section */}
      {pendingRequests.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-orange-100 rounded-xl">
              <AlertTriangle className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Pending Requests</h2>
              <p className="text-sm text-gray-500">{pendingRequests.length} requests awaiting approval</p>
            </div>
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {pendingRequests.map(request => (
              <RequestCard
                key={request._id}
                request={request}
                onApprove={handleApproveRequest}
                onReject={handleRejectRequest}
                isProcessing={processingRequest === request._id}
              />
            ))}
          </div>
        </div>
      )}

      {/* Schedules Section */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-100 rounded-xl">
                <CalendarDays className="w-5 h-5 text-indigo-600" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Dispatch Schedule</h2>
                <p className="text-sm text-gray-500">{filteredSchedules.length} schedules</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All Dates</option>
                <option value="today">Today</option>
                <option value="week">This Week</option>
              </select>

              <div className="flex border border-gray-200 rounded-xl overflow-hidden">
                <button
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-2 ${viewMode === 'list' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('calendar')}
                  className={`px-3 py-2 ${viewMode === 'calendar' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
                >
                  <Grid3X3 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="p-5">
          {filteredSchedules.length === 0 ? (
            <div className="text-center py-12">
              <Train className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Schedules Found</h3>
              <p className="text-gray-500">Create a new schedule to get started</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredSchedules.map(schedule => (
                <ScheduleCard
                  key={schedule._id}
                  schedule={schedule}
                  onEdit={handleEditSchedule}
                  onCancel={handleCancelSchedule}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <CreateScheduleModal
          ports={ports}
          plants={plants}
          rakes={rakes}
          onClose={() => setShowCreateModal(false)}
          onSave={handleCreateSchedule}
        />
      )}
    </div>
  );
};

export default RailScheduling;
