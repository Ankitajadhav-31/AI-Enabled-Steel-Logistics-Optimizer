/**
 * User Approval - Enhanced Version
 * Review and approve pending user registrations with advanced features
 */
import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  UserCheck, UserX, Search, Filter, RefreshCw, Clock, Mail,
  Phone, Building, MapPin, Shield, CheckCircle, XCircle, Eye,
  AlertTriangle, ChevronDown, Calendar, Users, ArrowLeft,
  Briefcase, Globe, FileText, MessageSquare, Send, X
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { userService } from '../../services/user.service';
import toast from 'react-hot-toast';

// ============ CONSTANTS ============
const ROLE_CONFIG = {
  'super-admin': { label: 'Super Admin', color: 'bg-red-100 text-red-700 border-red-200', icon: Shield },
  'admin': { label: 'Admin', color: 'bg-purple-100 text-purple-700 border-purple-200', icon: Shield },
  'central-logistics-planner': { label: 'Central Logistics Planner', color: 'bg-blue-100 text-blue-700 border-blue-200', icon: Briefcase },
  'port-operations-manager': { label: 'Port Operations Manager', color: 'bg-cyan-100 text-cyan-700 border-cyan-200', icon: Globe },
  'rail-movement-controller': { label: 'Rail Movement Controller', color: 'bg-orange-100 text-orange-700 border-orange-200', icon: MapPin },
  'plant-material-planner': { label: 'Plant Material Planner', color: 'bg-green-100 text-green-700 border-green-200', icon: Building },
  'field-operations': { label: 'Field Operations', color: 'bg-yellow-100 text-yellow-700 border-yellow-200', icon: Users }
};

// ============ UTILITY FUNCTIONS ============
const formatDate = (date) => {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric'
  });
};

const formatDateTime = (date) => {
  if (!date) return '-';
  return new Date(date).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
};

const getTimeAgo = (date) => {
  if (!date) return '';
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
};


// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, color }) => (
  <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
    <div className="flex items-center gap-3">
      <div className={`p-2.5 rounded-lg ${color}`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
      <div>
        <p className="text-2xl font-bold text-gray-900">{value}</p>
        <p className="text-sm text-gray-500">{label}</p>
      </div>
    </div>
  </div>
);

// ============ USER CARD ============
const UserCard = ({ user, onReview, onQuickApprove, onQuickReject }) => {
  const roleConfig = ROLE_CONFIG[user.role] || { label: user.role, color: 'bg-gray-100 text-gray-700', icon: Users };
  const RoleIcon = roleConfig.icon;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 hover:shadow-lg hover:border-blue-300 transition-all">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg">
            {user.firstName?.[0]}{user.lastName?.[0]}
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">{user.firstName} {user.lastName}</h3>
            <p className="text-sm text-gray-500 flex items-center gap-1">
              <Mail className="w-3 h-3" />
              {user.email}
            </p>
          </div>
        </div>
        <span className="text-xs text-gray-400 flex items-center gap-1">
          <Clock className="w-3 h-3" />
          {getTimeAgo(user.createdAt)}
        </span>
      </div>

      {/* Role Badge */}
      <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border ${roleConfig.color} mb-4`}>
        <RoleIcon className="w-4 h-4" />
        <span className="text-sm font-medium">{roleConfig.label}</span>
      </div>

      {/* Details */}
      <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
        {user.metadata?.phone && (
          <div className="flex items-center gap-2 text-gray-600">
            <Phone className="w-4 h-4 text-gray-400" />
            {user.metadata.phone}
          </div>
        )}
        {user.metadata?.department && (
          <div className="flex items-center gap-2 text-gray-600">
            <Building className="w-4 h-4 text-gray-400" />
            {user.metadata.department}
          </div>
        )}
        {user.plantAccess?.length > 0 && (
          <div className="flex items-center gap-2 text-gray-600 col-span-2">
            <MapPin className="w-4 h-4 text-gray-400" />
            Plants: {user.plantAccess.join(', ')}
          </div>
        )}
        {user.portAccess?.length > 0 && (
          <div className="flex items-center gap-2 text-gray-600 col-span-2">
            <Globe className="w-4 h-4 text-gray-400" />
            Ports: {user.portAccess.join(', ')}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
        <button
          onClick={() => onReview(user)}
          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm font-medium"
        >
          <Eye className="w-4 h-4" />
          Review
        </button>
        <button
          onClick={() => onQuickReject(user)}
          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          title="Quick Reject"
        >
          <XCircle className="w-5 h-5" />
        </button>
        <button
          onClick={() => onQuickApprove(user)}
          className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
          title="Quick Approve"
        >
          <CheckCircle className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
};


// ============ REVIEW MODAL ============
const ReviewModal = ({ user, onClose, onApprove, onReject, processing }) => {
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [notes, setNotes] = useState('');

  const roleConfig = ROLE_CONFIG[user.role] || { label: user.role, color: 'bg-gray-100 text-gray-700', icon: Users };
  const RoleIcon = roleConfig.icon;

  const handleReject = () => {
    if (showRejectForm && !rejectReason.trim()) {
      toast.error('Please provide a reason for rejection');
      return;
    }
    onReject(user._id, rejectReason);
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-indigo-500 to-purple-600 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center text-2xl font-bold">
                {user.firstName?.[0]}{user.lastName?.[0]}
              </div>
              <div>
                <h2 className="text-xl font-bold">{user.firstName} {user.lastName}</h2>
                <p className="text-white/80">{user.email}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-lg transition-colors">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[50vh]">
          {/* Role Section */}
          <div className="mb-6">
            <h3 className="text-sm font-medium text-gray-500 mb-2">Requested Role</h3>
            <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border ${roleConfig.color}`}>
              <RoleIcon className="w-5 h-5" />
              <span className="font-semibold">{roleConfig.label}</span>
            </div>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="p-4 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500 mb-1">Phone</p>
              <p className="font-medium text-gray-900 flex items-center gap-2">
                <Phone className="w-4 h-4 text-gray-400" />
                {user.metadata?.phone || 'Not provided'}
              </p>
            </div>
            <div className="p-4 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500 mb-1">Organization</p>
              <p className="font-medium text-gray-900 flex items-center gap-2">
                <Building className="w-4 h-4 text-gray-400" />
                {user.metadata?.department || 'Not provided'}
              </p>
            </div>
            <div className="p-4 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500 mb-1">Registration Date</p>
              <p className="font-medium text-gray-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-gray-400" />
                {formatDateTime(user.createdAt)}
              </p>
            </div>
            <div className="p-4 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500 mb-1">Status</p>
              <p className="font-medium text-yellow-600 flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Pending Approval
              </p>
            </div>
          </div>

          {/* Access Scope */}
          {(user.plantAccess?.length > 0 || user.portAccess?.length > 0) && (
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-500 mb-2">Access Scope</h3>
              <div className="p-4 bg-blue-50 rounded-xl border border-blue-200">
                {user.plantAccess?.length > 0 && (
                  <div className="flex items-center gap-2 text-blue-700 mb-2">
                    <MapPin className="w-4 h-4" />
                    <span className="font-medium">Plants:</span> {user.plantAccess.join(', ')}
                  </div>
                )}
                {user.portAccess?.length > 0 && (
                  <div className="flex items-center gap-2 text-blue-700">
                    <Globe className="w-4 h-4" />
                    <span className="font-medium">Ports:</span> {user.portAccess.join(', ')}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Review Checklist */}
          <div className="mb-6 p-4 bg-yellow-50 rounded-xl border border-yellow-200">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-yellow-800 mb-2">Review Checklist</p>
                <ul className="text-sm text-yellow-700 space-y-1">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> Verify role matches user's function
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> Validate organization assignment
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" /> Confirm access requirements
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Admin Notes */}
          <div className="mb-4">
            <label className="text-sm font-medium text-gray-700 mb-2 block">Admin Notes (Optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add any notes about this approval..."
              className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              rows={2}
            />
          </div>

          {/* Reject Reason */}
          {showRejectForm && (
            <div className="mb-4 p-4 bg-red-50 rounded-xl border border-red-200">
              <label className="text-sm font-medium text-red-700 mb-2 block">Rejection Reason</label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Please provide a reason for rejection..."
                className="w-full px-4 py-3 border border-red-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500 resize-none bg-white"
                rows={2}
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-6 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-5 py-2.5 text-gray-700 hover:bg-gray-200 rounded-xl transition-colors font-medium"
          >
            Cancel
          </button>
          <div className="flex items-center gap-3">
            {!showRejectForm ? (
              <button
                onClick={() => setShowRejectForm(true)}
                disabled={processing}
                className="px-5 py-2.5 bg-red-100 text-red-700 rounded-xl hover:bg-red-200 transition-colors font-medium flex items-center gap-2"
              >
                <UserX className="w-4 h-4" />
                Reject
              </button>
            ) : (
              <button
                onClick={handleReject}
                disabled={processing}
                className="px-5 py-2.5 bg-red-600 text-white rounded-xl hover:bg-red-700 transition-colors font-medium flex items-center gap-2 disabled:opacity-50"
              >
                {processing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <UserX className="w-4 h-4" />}
                Confirm Reject
              </button>
            )}
            <button
              onClick={() => onApprove(user._id, notes)}
              disabled={processing}
              className="px-5 py-2.5 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-colors font-medium flex items-center gap-2 disabled:opacity-50"
            >
              {processing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
              Approve & Activate
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


// ============ MAIN COMPONENT ============
const UserApproval = () => {
  const navigate = useNavigate();
  const [pendingUsers, setPendingUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRole, setFilterRole] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  // Fetch pending users
  const fetchPendingUsers = useCallback(async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      const users = await userService.getAllUsers();
      const pending = Array.isArray(users) 
        ? users.filter(u => u.isActive === false || u.status === 'pending')
        : [];
      setPendingUsers(pending);

      if (showRefresh) toast.success('Refreshed successfully');
    } catch (error) {
      console.error('Error fetching users:', error);
      toast.error('Failed to load pending users');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchPendingUsers();
  }, [fetchPendingUsers]);

  // Filter and sort users
  const filteredUsers = useMemo(() => {
    let result = [...pendingUsers];

    // Search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(u =>
        u.firstName?.toLowerCase().includes(term) ||
        u.lastName?.toLowerCase().includes(term) ||
        u.email?.toLowerCase().includes(term) ||
        u.metadata?.department?.toLowerCase().includes(term)
      );
    }

    // Role filter
    if (filterRole !== 'all') {
      result = result.filter(u => u.role === filterRole);
    }

    // Sort
    result.sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.createdAt) - new Date(a.createdAt);
      if (sortBy === 'oldest') return new Date(a.createdAt) - new Date(b.createdAt);
      if (sortBy === 'name') return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
      return 0;
    });

    return result;
  }, [pendingUsers, searchTerm, filterRole, sortBy]);

  // Stats
  const stats = useMemo(() => {
    const roleCount = {};
    pendingUsers.forEach(u => {
      roleCount[u.role] = (roleCount[u.role] || 0) + 1;
    });
    const topRole = Object.entries(roleCount).sort((a, b) => b[1] - a[1])[0];
    
    return {
      total: pendingUsers.length,
      today: pendingUsers.filter(u => {
        const created = new Date(u.createdAt);
        const today = new Date();
        return created.toDateString() === today.toDateString();
      }).length,
      topRole: topRole ? ROLE_CONFIG[topRole[0]]?.label || topRole[0] : 'N/A',
      topRoleCount: topRole ? topRole[1] : 0
    };
  }, [pendingUsers]);

  // Handle approve
  const handleApprove = async (userId, notes) => {
    try {
      setProcessing(true);
      await userService.updateUser(userId, { 
        isActive: true, 
        status: 'active',
        approvedAt: new Date().toISOString(),
        approvalNotes: notes 
      });
      toast.success('User approved successfully');
      setSelectedUser(null);
      fetchPendingUsers();
    } catch (error) {
      console.error('Error approving user:', error);
      toast.error('Failed to approve user');
    } finally {
      setProcessing(false);
    }
  };

  // Handle reject
  const handleReject = async (userId, reason) => {
    try {
      setProcessing(true);
      await userService.deleteUser(userId);
      toast.success('User registration rejected');
      setSelectedUser(null);
      fetchPendingUsers();
    } catch (error) {
      console.error('Error rejecting user:', error);
      toast.error('Failed to reject user');
    } finally {
      setProcessing(false);
    }
  };

  // Quick approve
  const handleQuickApprove = async (user) => {
    if (!window.confirm(`Approve ${user.firstName} ${user.lastName} as ${ROLE_CONFIG[user.role]?.label || user.role}?`)) return;
    await handleApprove(user._id, 'Quick approved');
  };

  // Quick reject
  const handleQuickReject = async (user) => {
    if (!window.confirm(`Reject registration for ${user.firstName} ${user.lastName}?`)) return;
    await handleReject(user._id, 'Quick rejected');
  };

  // Bulk approve all
  const handleBulkApprove = async () => {
    if (!window.confirm(`Approve all ${filteredUsers.length} pending users?`)) return;
    
    try {
      setProcessing(true);
      toast.loading('Approving users...', { id: 'bulk' });
      
      for (const user of filteredUsers) {
        await userService.updateUser(user._id, { isActive: true, status: 'active' });
      }
      
      toast.success(`Approved ${filteredUsers.length} users`, { id: 'bulk' });
      fetchPendingUsers();
    } catch (error) {
      toast.error('Some approvals failed', { id: 'bulk' });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="p-6 space-y-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/admin/users')} className="p-2 hover:bg-gray-200 rounded-lg transition-colors">
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </button>
          <div className="p-3 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl shadow-lg">
            <UserCheck className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">User Approval</h1>
            <p className="text-gray-500">Review and approve pending registrations</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => fetchPendingUsers(true)}
            disabled={refreshing}
            className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors"
          >
            <RefreshCw className={`w-5 h-5 text-gray-600 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          {filteredUsers.length > 0 && (
            <button
              onClick={handleBulkApprove}
              disabled={processing}
              className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl hover:from-green-700 hover:to-emerald-700 shadow-lg disabled:opacity-50"
            >
              <CheckCircle className="w-4 h-4" />
              Approve All ({filteredUsers.length})
            </button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={Users} label="Total Pending" value={stats.total} color="bg-yellow-500" />
        <StatCard icon={Clock} label="Today's Requests" value={stats.today} color="bg-blue-500" />
        <StatCard icon={Briefcase} label="Top Role Request" value={stats.topRoleCount} color="bg-purple-500" />
        <StatCard icon={CheckCircle} label="Ready to Review" value={filteredUsers.length} color="bg-green-500" />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-200 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search by name, email, organization..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
          </div>
          <select
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value)}
            className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
          >
            <option value="all">All Roles</option>
            {Object.entries(ROLE_CONFIG).map(([key, config]) => (
              <option key={key} value={key}>{config.label}</option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="name">By Name</option>
          </select>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <RefreshCw className="w-8 h-8 animate-spin text-green-500" />
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-10 h-10 text-green-500" />
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            {pendingUsers.length === 0 ? 'No Pending Approvals' : 'No Results Found'}
          </h3>
          <p className="text-gray-500">
            {pendingUsers.length === 0 
              ? 'All user registrations have been processed'
              : 'Try adjusting your search or filters'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredUsers.map(user => (
            <UserCard
              key={user._id}
              user={user}
              onReview={setSelectedUser}
              onQuickApprove={handleQuickApprove}
              onQuickReject={handleQuickReject}
            />
          ))}
        </div>
      )}

      {/* Review Modal */}
      {selectedUser && (
        <ReviewModal
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
          onApprove={handleApprove}
          onReject={handleReject}
          processing={processing}
        />
      )}
    </div>
  );
};

export default UserApproval;
