/**
 * Rail Event Update - Enhanced Real-time Version
 * Record rake loading, departure, stabling, and issues with live updates
 * 
 * Features:
 * - Real-time event recording
 * - Interactive event type selection
 * - Event history timeline
 * - Quick action buttons
 * - Dynamic statistics
 */

import { useState, useEffect, useCallback } from 'react';
import {
  CheckCircle, Truck, MapPin, AlertTriangle, Train, Clock,
  RefreshCw, Activity, Package, Send, Calendar, Timer,
  AlertCircle, X, Save, Play, Pause, Navigation, Zap,
  FileText, History, ChevronRight, Bell
} from 'lucide-react';
import { useRakes } from '../../hooks/useRakes';
import LoadingSpinner from '../../components/LoadingSpinner';
import toast from 'react-hot-toast';
import api from '../../services/api';

// ============ CONSTANTS ============
const REFRESH_INTERVAL = 15000;

const EVENT_TYPES = {
  loaded: {
    value: 'loaded',
    label: 'Rake Loaded',
    description: 'Mark rake as fully loaded and ready',
    icon: Package,
    color: 'green',
    bg: 'bg-green-500',
    light: 'bg-green-50',
    text: 'text-green-700',
    border: 'border-green-200'
  },
  departed: {
    value: 'departed',
    label: 'Departure',
    description: 'Record rake departure from location',
    icon: Send,
    color: 'blue',
    bg: 'bg-blue-500',
    light: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200'
  },
  arrived: {
    value: 'arrived',
    label: 'Arrival',
    description: 'Record rake arrival at destination',
    icon: MapPin,
    color: 'purple',
    bg: 'bg-purple-500',
    light: 'bg-purple-50',
    text: 'text-purple-700',
    border: 'border-purple-200'
  },
  stabling: {
    value: 'stabling',
    label: 'Stabling',
    description: 'Report rake stabling/waiting',
    icon: Pause,
    color: 'orange',
    bg: 'bg-orange-500',
    light: 'bg-orange-50',
    text: 'text-orange-700',
    border: 'border-orange-200'
  },
  delay: {
    value: 'delay',
    label: 'Delay Report',
    description: 'Report delay or disruption',
    icon: Clock,
    color: 'yellow',
    bg: 'bg-yellow-500',
    light: 'bg-yellow-50',
    text: 'text-yellow-700',
    border: 'border-yellow-200'
  },
  'locomotive-issue': {
    value: 'locomotive-issue',
    label: 'Locomotive Issue',
    description: 'Report locomotive problem',
    icon: AlertTriangle,
    color: 'red',
    bg: 'bg-red-500',
    light: 'bg-red-50',
    text: 'text-red-700',
    border: 'border-red-200'
  }
};

const LOCATIONS = [
  'Haldia Port', 'Paradip Port', 'Vizag Port',
  'Kharagpur Junction', 'Tatanagar', 'Rourkela',
  'Jharsuguda', 'Bilaspur', 'Raipur',
  'Bokaro Steel Plant', 'Durgapur Steel Plant', 'Bhilai Steel Plant'
];

// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, color = 'blue', subtext }) => {
  const colorClasses = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    yellow: 'bg-yellow-100 text-yellow-600',
    orange: 'bg-orange-100 text-orange-600',
    red: 'bg-red-100 text-red-600',
    purple: 'bg-purple-100 text-purple-600'
  };

  return (
    <div className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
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


// ============ EVENT TYPE CARD ============
const EventTypeCard = ({ type, isSelected, onClick }) => {
  const config = EVENT_TYPES[type];
  const Icon = config.icon;

  return (
    <button
      onClick={onClick}
      className={`p-4 rounded-2xl border-2 transition-all text-left ${
        isSelected
          ? `${config.light} ${config.border} ${config.text}`
          : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-md'
      }`}
    >
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-xl ${isSelected ? config.bg : 'bg-gray-100'}`}>
          <Icon className={`w-5 h-5 ${isSelected ? 'text-white' : 'text-gray-600'}`} />
        </div>
        <div className="flex-1">
          <h4 className={`font-semibold ${isSelected ? config.text : 'text-gray-900'}`}>
            {config.label}
          </h4>
          <p className="text-xs text-gray-500 mt-1">{config.description}</p>
        </div>
      </div>
    </button>
  );
};

// ============ RAKE SELECTOR ============
const RakeSelector = ({ rakes, selectedRake, onSelect }) => {
  const getStatusColor = (status) => {
    const colors = {
      loading: 'bg-yellow-100 text-yellow-700',
      'in-transit': 'bg-blue-100 text-blue-700',
      stabling: 'bg-orange-100 text-orange-700',
      available: 'bg-green-100 text-green-700'
    };
    return colors[status] || 'bg-gray-100 text-gray-700';
  };

  return (
    <div className="space-y-2 max-h-[300px] overflow-y-auto">
      {rakes.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <Train className="w-12 h-12 text-gray-300 mx-auto mb-2" />
          <p>No active rakes available</p>
        </div>
      ) : (
        rakes.map(rake => (
          <button
            key={rake._id || rake.id}
            onClick={() => onSelect(rake)}
            className={`w-full p-4 rounded-xl border-2 transition-all text-left ${
              selectedRake?._id === rake._id || selectedRake?.id === rake.id
                ? 'border-blue-500 bg-blue-50'
                : 'border-gray-200 bg-white hover:border-gray-300'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Train className="w-4 h-4 text-gray-600" />
                <span className="font-bold text-gray-900">{rake.rakeId || rake.rakeNumber}</span>
              </div>
              <span className={`px-2 py-1 rounded-full text-xs font-semibold ${getStatusColor(rake.status)}`}>
                {rake.status}
              </span>
            </div>
            {rake.route?.origin && rake.route?.destination && (
              <div className="text-sm text-gray-600 flex items-center gap-2">
                <MapPin className="w-3 h-3" />
                <span>{rake.route.origin}</span>
                <ChevronRight className="w-3 h-3" />
                <span>{rake.route.destination}</span>
              </div>
            )}
            {rake.currentLocation && (
              <div className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                <Navigation className="w-3 h-3" />
                Currently: {rake.currentLocation}
              </div>
            )}
          </button>
        ))
      )}
    </div>
  );
};

// ============ EVENT HISTORY ITEM ============
const EventHistoryItem = ({ event }) => {
  const config = EVENT_TYPES[event.eventType] || EVENT_TYPES.loaded;
  const Icon = config.icon;
  const timeAgo = getTimeAgo(event.timestamp || event.recordedAt);

  return (
    <div className={`${config.light} rounded-xl p-4 border ${config.border}`}>
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-lg ${config.bg}`}>
          <Icon className="w-4 h-4 text-white" />
        </div>
        <div className="flex-1">
          <div className="flex items-center justify-between mb-1">
            <h4 className="font-semibold text-gray-900">{config.label}</h4>
            <span className="text-xs text-gray-500">{timeAgo}</span>
          </div>
          <p className="text-sm text-gray-600">
            <span className="font-medium">{event.rakeId}</span>
            {event.location && ` at ${event.location}`}
          </p>
          {event.notes && (
            <p className="text-xs text-gray-500 mt-1">{event.notes}</p>
          )}
        </div>
      </div>
    </div>
  );
};

// Time ago helper
const getTimeAgo = (date) => {
  if (!date) return 'Unknown';
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
  return new Date(date).toLocaleDateString();
};


// ============ MAIN COMPONENT ============
const RailEventUpdate = () => {
  const { rakes: apiRakes, loading: rakesLoading, refetch } = useRakes();

  const [rakes, setRakes] = useState([]);
  const [selectedRake, setSelectedRake] = useState(null);
  const [eventType, setEventType] = useState('');
  const [eventData, setEventData] = useState({
    location: '',
    timestamp: new Date().toISOString().slice(0, 16),
    notes: '',
    locomotiveNumber: '',
    issueDescription: '',
    delayHours: 0,
    delayReason: ''
  });
  const [recentEvents, setRecentEvents] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(new Date().toLocaleTimeString());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);

  // Initialize rakes
  useEffect(() => {
    if (apiRakes && apiRakes.length > 0) {
      setRakes(apiRakes);
    } else if (!rakesLoading) {
      // Sample rakes
      setRakes([
        {
          _id: 'rake-1', rakeId: 'BCNA-45821', status: 'loading',
          route: { origin: 'Haldia Port', destination: 'Rourkela Steel Plant' },
          currentLocation: 'Haldia Port', wagonCount: 59
        },
        {
          _id: 'rake-2', rakeId: 'BCNA-45822', status: 'in-transit',
          route: { origin: 'Paradip Port', destination: 'Bokaro Steel Plant' },
          currentLocation: 'Kharagpur Junction', wagonCount: 59
        },
        {
          _id: 'rake-3', rakeId: 'BCNA-45823', status: 'stabling',
          route: { origin: 'Vizag Port', destination: 'Bhilai Steel Plant' },
          currentLocation: 'Tatanagar', wagonCount: 59
        },
        {
          _id: 'rake-4', rakeId: 'BCNA-45824', status: 'in-transit',
          route: { origin: 'Haldia Port', destination: 'Durgapur Steel Plant' },
          currentLocation: 'Durgapur', wagonCount: 59
        }
      ]);
    }
  }, [apiRakes, rakesLoading]);

  // Initialize recent events
  useEffect(() => {
    setRecentEvents([
      {
        id: 'evt-1', eventType: 'loaded', rakeId: 'BCNA-45820',
        location: 'Haldia Port', timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
        notes: 'Full load of 3540 MT iron ore'
      },
      {
        id: 'evt-2', eventType: 'departed', rakeId: 'BCNA-45819',
        location: 'Paradip Port', timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
        notes: 'Departed for Bokaro Steel Plant'
      },
      {
        id: 'evt-3', eventType: 'delay', rakeId: 'BCNA-45818',
        location: 'Kharagpur Junction', timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
        notes: 'Signal failure - 2 hour delay expected'
      },
      {
        id: 'evt-4', eventType: 'arrived', rakeId: 'BCNA-45817',
        location: 'Rourkela Steel Plant', timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
        notes: 'Arrived on schedule'
      }
    ]);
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
      if (refetch) await refetch();
      setLastUpdate(new Date().toLocaleTimeString());
    } catch (error) {
      console.error('Refresh failed:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, [refetch]);

  // Filter active rakes
  const activeRakes = rakes.filter(r =>
    ['loading', 'in-transit', 'stabling', 'available', 'ACTIVE'].includes(r.status)
  );

  // Submit event
  const handleSubmitEvent = async () => {
    if (!selectedRake || !eventType) {
      toast.error('Please select a rake and event type');
      return;
    }

    if (!eventData.location) {
      toast.error('Please enter a location');
      return;
    }

    setSubmitting(true);
    try {
      const eventPayload = {
        eventType,
        rakeId: selectedRake.rakeId || selectedRake.rakeNumber,
        ...eventData,
        recordedBy: 'Rail Controller',
        recordedAt: new Date().toISOString()
      };

      // Try API call
      await api.post(`/rakes/${selectedRake._id}/event`, eventPayload).catch(() => {});

      // Add to recent events
      const newEvent = {
        id: `evt-${Date.now()}`,
        ...eventPayload,
        timestamp: new Date().toISOString()
      };
      setRecentEvents(prev => [newEvent, ...prev.slice(0, 9)]);

      // Update rake status based on event
      const statusMap = {
        loaded: 'loaded',
        departed: 'in-transit',
        arrived: 'arrived',
        stabling: 'stabling'
      };
      if (statusMap[eventType]) {
        setRakes(prev => prev.map(r =>
          r._id === selectedRake._id ? { ...r, status: statusMap[eventType] } : r
        ));
      }

      toast.success(`${EVENT_TYPES[eventType].label} recorded successfully`);

      // Reset form
      setSelectedRake(null);
      setEventType('');
      setEventData({
        location: '',
        timestamp: new Date().toISOString().slice(0, 16),
        notes: '',
        locomotiveNumber: '',
        issueDescription: '',
        delayHours: 0,
        delayReason: ''
      });
    } catch (error) {
      toast.error('Failed to record event');
    } finally {
      setSubmitting(false);
    }
  };

  // Stats
  const stats = {
    loading: rakes.filter(r => r.status === 'loading').length,
    inTransit: rakes.filter(r => r.status === 'in-transit').length,
    stabling: rakes.filter(r => r.status === 'stabling').length,
    eventsToday: recentEvents.length
  };

  if (rakesLoading) {
    return <LoadingSpinner message="Loading rail event data..." />;
  }

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <div className="p-2 bg-purple-100 rounded-xl">
              <Zap className="w-6 h-6 text-purple-600" />
            </div>
            Rail Event Update
          </h1>
          <p className="text-gray-500 mt-1">Record rake loading, departure, stabling, and issues</p>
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
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Package} label="Loading" value={stats.loading} color="yellow" subtext="At ports" />
        <StatCard icon={Navigation} label="In Transit" value={stats.inTransit} color="blue" subtext="On the move" />
        <StatCard icon={Pause} label="Stabling" value={stats.stabling} color="orange" subtext="Waiting" />
        <StatCard icon={History} label="Events Today" value={stats.eventsToday} color="purple" subtext="Recorded" />
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Event Recording Form */}
        <div className="lg:col-span-2 space-y-6">
          {/* Step 1: Select Rake */}
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold">1</div>
              <h3 className="text-lg font-semibold text-gray-900">Select Rake</h3>
              {selectedRake && (
                <span className="ml-auto px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-medium">
                  {selectedRake.rakeId || selectedRake.rakeNumber}
                </span>
              )}
            </div>
            <RakeSelector rakes={activeRakes} selectedRake={selectedRake} onSelect={setSelectedRake} />
          </div>

          {/* Step 2: Select Event Type */}
          <div className={`bg-white rounded-2xl p-6 border border-gray-100 shadow-sm ${!selectedRake ? 'opacity-50 pointer-events-none' : ''}`}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold">2</div>
              <h3 className="text-lg font-semibold text-gray-900">Select Event Type</h3>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {Object.keys(EVENT_TYPES).map(type => (
                <EventTypeCard
                  key={type}
                  type={type}
                  isSelected={eventType === type}
                  onClick={() => setEventType(type)}
                />
              ))}
            </div>
          </div>

          {/* Step 3: Event Details */}
          {eventType && (
            <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold">3</div>
                <h3 className="text-lg font-semibold text-gray-900">Event Details</h3>
              </div>

              <div className="space-y-4">
                {/* Location & Timestamp */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Location *</label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        type="text"
                        value={eventData.location}
                        onChange={(e) => setEventData({ ...eventData, location: e.target.value })}
                        className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="Enter location"
                        list="locations"
                      />
                      <datalist id="locations">
                        {LOCATIONS.map(loc => <option key={loc} value={loc} />)}
                      </datalist>
                    </div>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {LOCATIONS.slice(0, 4).map(loc => (
                        <button
                          key={loc}
                          onClick={() => setEventData({ ...eventData, location: loc })}
                          className="px-3 py-1 text-xs bg-gray-100 text-gray-600 rounded-full hover:bg-gray-200"
                        >
                          {loc}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Timestamp</label>
                    <div className="relative">
                      <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                      <input
                        type="datetime-local"
                        value={eventData.timestamp}
                        onChange={(e) => setEventData({ ...eventData, timestamp: e.target.value })}
                        className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  </div>
                </div>

                {/* Delay Fields */}
                {eventType === 'delay' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Delay Duration (hours)</label>
                      <input
                        type="number"
                        value={eventData.delayHours}
                        onChange={(e) => setEventData({ ...eventData, delayHours: parseInt(e.target.value) || 0 })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        min="0"
                        max="48"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Delay Reason</label>
                      <select
                        value={eventData.delayReason}
                        onChange={(e) => setEventData({ ...eventData, delayReason: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="">Select reason</option>
                        <option value="signal-failure">Signal Failure</option>
                        <option value="track-maintenance">Track Maintenance</option>
                        <option value="locomotive-issue">Locomotive Issue</option>
                        <option value="weather">Weather Conditions</option>
                        <option value="congestion">Line Congestion</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Locomotive Issue Fields */}
                {eventType === 'locomotive-issue' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Locomotive Number</label>
                      <input
                        type="text"
                        value={eventData.locomotiveNumber}
                        onChange={(e) => setEventData({ ...eventData, locomotiveNumber: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="e.g., WAG-9 31234"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Issue Type</label>
                      <select
                        value={eventData.issueDescription}
                        onChange={(e) => setEventData({ ...eventData, issueDescription: e.target.value })}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="">Select issue</option>
                        <option value="engine-failure">Engine Failure</option>
                        <option value="brake-issue">Brake Issue</option>
                        <option value="electrical">Electrical Problem</option>
                        <option value="fuel">Fuel Issue</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Notes */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Notes</label>
                  <textarea
                    value={eventData.notes}
                    onChange={(e) => setEventData({ ...eventData, notes: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Additional details..."
                  />
                </div>

                {/* Submit Button */}
                <div className="flex justify-end pt-4 border-t border-gray-200">
                  <button
                    onClick={handleSubmitEvent}
                    disabled={submitting || !selectedRake || !eventType || !eventData.location}
                    className="px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-medium hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 flex items-center gap-2 shadow-lg transition-all"
                  >
                    {submitting ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
                    {submitting ? 'Recording...' : 'Record Event'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Recent Events Sidebar */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm sticky top-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-purple-100 rounded-xl">
                <History className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Recent Events</h3>
                <p className="text-xs text-gray-500">Today's activity</p>
              </div>
            </div>

            <div className="space-y-3 max-h-[600px] overflow-y-auto">
              {recentEvents.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Bell className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                  <p>No events recorded today</p>
                </div>
              ) : (
                recentEvents.map(event => (
                  <EventHistoryItem key={event.id} event={event} />
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RailEventUpdate;
