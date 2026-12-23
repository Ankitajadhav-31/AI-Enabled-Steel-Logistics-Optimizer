/**
 * User Management - Enhanced Version
 * Comprehensive user management with advanced features
 */
import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  UserPlus, Edit2, Trash2, Users as UsersIcon, Shield, UserCheck,
  Search, Filter, RefreshCw, Mail, Phone, Building, MapPin,
  MoreVertical, Eye, Download, Upload, Clock, CheckCircle, XCircle,
  ChevronDown, Calendar, AlertTriangle, Lock, Unlock, UserX, X,
  Globe, Briefcase, Key, Settings, ArrowUpDown
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useUsers } from '../../hooks/useUsers';
import toast from 'react-hot-toast';

// ============ CONSTANTS ============
const ROLE_CONFIG = {
  'super-admin': { label: 'Super Admin', color: 'bg-red-100 text-red-700 border-red-200', bgColor: 'bg-red-500' },
  'admin': { label: 'Admin', color: 'bg-purple-100 text-purple-700 border-purple-200', bgColor: 'bg-purple-500' },
  'central-logistics-planner': { label: 'Logistics Planner', color: 'bg-blue-100 text-blue-700 border-blue-200', bgColor: 'bg-blue-500' },
  'port-operations-manager': { label: 'Port Manager', color: 'bg-cyan-100 text-cyan-700 border-cyan-200', bgColor: 'bg-cyan-500' },
  'rail-movement-controller': { label: 'Rail Controller', color: 'bg-orange-100 text-orange-700 border-orange-200', bgColor: 'bg-orange-500' },
  'plant-material-planner': { label: 'Plant Planner', color: 'bg-green-100 text-green-700 border-green-200', bgColor: 'bg-green-500' },
  'field-operations': { label: 'Field Ops', color: 'bg-yellow-100 text-yellow-700 border-yellow-200', bgColor: 'bg-yellow-500' }
};

const PERMISSIONS = {
  'super-admin': ['Full system access', 'User management', 'Role configuration', 'System settings', 'API keys', 'Audit logs'],
  'admin': ['User management', 'Constraint configuration', 'Port/Plant management', 'Reports & analytics', 'Alert management'],
  'central-logistics-planner': ['Vessel input', 'AI predictions', 'Optimization', 'What-if analysis', 'Plan submission', 'View reports'],
  'port-operations-manager': ['Port operations', 'Vessel unloading', 'Stockyard management', 'Port alerts', 'Master data'],
  'rail-movement-controller': ['Rake tracking', 'Rail scheduling', 'Event updates', 'Freight rates', 'Rail reports'],
  'plant-material-planner': ['Demand submission', 'Incoming rakes', 'Receiving confirmation', 'Stock levels', 'Plant reports'],
  'field-operations': ['Rake status update', 'Incident reporting', 'Documentation upload', 'Field tracking']
};

// ============ UTILITY FUNCTIONS ============
const formatDate = (date) => {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const getTimeAgo = (date) => {
  if (!date) return 'Never';
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);
  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
};


// ============ STAT CARD ============
const StatCard = ({ icon: Icon, label, value, color, onClick }) => (
  <div onClick={onClick} className={`bg-white rounded-xl p-4 border border-gray-100 shadow-sm hover:shadow-md transition-all ${onClick ? 'cursor-pointer' : ''}`}>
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

// ============ USER ROW ============
const UserRow = ({ user, onEdit, onDelete, onToggleStatus, onViewDetails }) => {
  const [showMenu, setShowMenu] = useState(false);
  const roleConfig = ROLE_CONFIG[user.role] || { label: user.role, color: 'bg-gray-100 text-gray-700', bgColor: 'bg-gray-500' };

  const getInitials = () => {
    const first = user.firstName?.[0] || '';
    const last = user.lastName?.[0] || '';
    return (first + last).toUpperCase() || '??';
  };

  return (
    <tr className="hover:bg-gray-50 transition-colors">
      <td className="py-4 px-6">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 ${roleConfig.bgColor} rounded-full flex items-center justify-center text-white font-semibold text-sm`}>
            {getInitials()}
          </div>
          <div>
            <p className="font-medium text-gray-900">{user.firstName} {user.lastName}</p>
            <p className="text-xs text-gray-500">ID: {user._id?.slice(-6) || 'N/A'}</p>
          </div>
        </div>
      </td>
      <td className="py-4 px-6">
        <div className="space-y-1">
          <p className="text-sm text-gray-900 flex items-center gap-1">
            <Mail className="w-3 h-3 text-gray-400" />
            {user.email}
          </p>
          {user.metadata?.phone && (
            <p className="text-xs text-gray-500 flex items-center gap-1">
              <Phone className="w-3 h-3 text-gray-400" />
              {user.metadata.phone}
            </p>
          )}
        </div>
      </td>
      <td className="py-4 px-6">
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${roleConfig.color}`}>
          <Shield className="w-3 h-3" />
          {roleConfig.label}
        </span>
      </td>
      <td className="py-4 px-6">
        <div className="text-sm text-gray-600">
          {user.plantAccess?.length > 0 && <p>Plants: {user.plantAccess.slice(0, 2).join(', ')}{user.plantAccess.length > 2 ? '...' : ''}</p>}
          {user.portAccess?.length > 0 && <p>Ports: {user.portAccess.slice(0, 2).join(', ')}{user.portAccess.length > 2 ? '...' : ''}</p>}
          {!user.plantAccess?.length && !user.portAccess?.length && <span className="text-gray-400">All Access</span>}
        </div>
      </td>
      <td className="py-4 px-6">
        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium ${
          user.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
        }`}>
          {user.isActive ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
          {user.isActive ? 'Active' : 'Inactive'}
        </span>
      </td>
      <td className="py-4 px-6 text-sm text-gray-500">
        {getTimeAgo(user.lastLogin || user.updatedAt)}
      </td>
      <td className="py-4 px-6">
        <div className="relative">
          <button onClick={() => setShowMenu(!showMenu)} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <MoreVertical className="w-4 h-4 text-gray-600" />
          </button>
          {showMenu && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
              <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl shadow-lg border border-gray-200 py-2 z-20">
                <button onClick={() => { onViewDetails(user); setShowMenu(false); }} className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2">
                  <Eye className="w-4 h-4" /> View Details
                </button>
                <button onClick={() => { onEdit(user); setShowMenu(false); }} className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2">
                  <Edit2 className="w-4 h-4" /> Edit User
                </button>
                <button onClick={() => { onToggleStatus(user); setShowMenu(false); }} className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2">
                  {user.isActive ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                  {user.isActive ? 'Deactivate' : 'Activate'}
                </button>
                <hr className="my-2" />
                <button onClick={() => { onDelete(user); setShowMenu(false); }} className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2">
                  <Trash2 className="w-4 h-4" /> Delete User
                </button>
              </div>
            </>
          )}
        </div>
      </td>
    </tr>
  );
};


// ============ USER DETAIL MODAL ============
const UserDetailModal = ({ user, onClose }) => {
  const roleConfig = ROLE_CONFIG[user.role] || { label: user.role, color: 'bg-gray-100 text-gray-700', bgColor: 'bg-gray-500' };
  const permissions = PERMISSIONS[user.role] || [];

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl">
        <div className={`p-6 ${roleConfig.bgColor} text-white`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center text-2xl font-bold">
                {user.firstName?.[0]}{user.lastName?.[0]}
              </div>
              <div>
                <h2 className="text-xl font-bold">{user.firstName} {user.lastName}</h2>
                <p className="text-white/80">{roleConfig.label}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-lg">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto max-h-[60vh]">
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="p-4 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500 mb-1">Email</p>
              <p className="font-medium text-gray-900 flex items-center gap-2">
                <Mail className="w-4 h-4 text-gray-400" />
                {user.email}
              </p>
            </div>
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
                {user.metadata?.department || 'Not specified'}
              </p>
            </div>
            <div className="p-4 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500 mb-1">Status</p>
              <p className={`font-medium flex items-center gap-2 ${user.isActive ? 'text-green-600' : 'text-gray-500'}`}>
                {user.isActive ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                {user.isActive ? 'Active' : 'Inactive'}
              </p>
            </div>
            <div className="p-4 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500 mb-1">Created</p>
              <p className="font-medium text-gray-900 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-gray-400" />
                {formatDate(user.createdAt)}
              </p>
            </div>
            <div className="p-4 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-500 mb-1">Last Login</p>
              <p className="font-medium text-gray-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-gray-400" />
                {getTimeAgo(user.lastLogin)}
              </p>
            </div>
          </div>

          {(user.plantAccess?.length > 0 || user.portAccess?.length > 0) && (
            <div className="mb-6">
              <h3 className="text-sm font-medium text-gray-700 mb-2">Access Scope</h3>
              <div className="p-4 bg-blue-50 rounded-xl border border-blue-200">
                {user.plantAccess?.length > 0 && (
                  <p className="text-blue-700 flex items-center gap-2 mb-1">
                    <MapPin className="w-4 h-4" />
                    <span className="font-medium">Plants:</span> {user.plantAccess.join(', ')}
                  </p>
                )}
                {user.portAccess?.length > 0 && (
                  <p className="text-blue-700 flex items-center gap-2">
                    <Globe className="w-4 h-4" />
                    <span className="font-medium">Ports:</span> {user.portAccess.join(', ')}
                  </p>
                )}
              </div>
            </div>
          )}

          <div>
            <h3 className="text-sm font-medium text-gray-700 mb-2">Role Permissions</h3>
            <div className="p-4 bg-gray-50 rounded-xl">
              <div className="flex flex-wrap gap-2">
                {permissions.map((perm, idx) => (
                  <span key={idx} className="px-3 py-1 bg-white border border-gray-200 rounded-full text-xs text-gray-700">
                    {perm}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="p-4 bg-gray-50 border-t flex justify-end">
          <button onClick={onClose} className="px-5 py-2 bg-gray-200 text-gray-700 rounded-xl hover:bg-gray-300 font-medium">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};


// ============ MAIN COMPONENT ============
const UserManagement = () => {
  const navigate = useNavigate();
  const { users, loading, error, createUser, updateUser, deleteUser, fetchUsers } = useUsers();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRole, setFilterRole] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [selectedUser, setSelectedUser] = useState(null);
  const [viewUser, setViewUser] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  // Refresh handler
  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchUsers();
    setRefreshing(false);
    toast.success('Users refreshed');
  }, [fetchUsers]);

  // Filter and sort users
  const filteredUsers = useMemo(() => {
    let result = Array.isArray(users) ? [...users] : [];

    // Search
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

    // Status filter
    if (filterStatus !== 'all') {
      result = result.filter(u => filterStatus === 'active' ? u.isActive : !u.isActive);
    }

    // Sort
    result.sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      if (sortBy === 'oldest') return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
      if (sortBy === 'name') return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
      if (sortBy === 'role') return (a.role || '').localeCompare(b.role || '');
      return 0;
    });

    return result;
  }, [users, searchTerm, filterRole, filterStatus, sortBy]);

  // Stats
  const stats = useMemo(() => {
    const userList = Array.isArray(users) ? users : [];
    return {
      total: userList.length,
      active: userList.filter(u => u.isActive).length,
      inactive: userList.filter(u => !u.isActive).length,
      admins: userList.filter(u => u.role === 'admin' || u.role === 'super-admin').length,
      pending: userList.filter(u => u.status === 'pending' || u.isActive === false).length
    };
  }, [users]);

  // Handlers
  const handleEdit = (user) => {
    navigate(`/admin/users/create?edit=${user._id}`);
  };

  const handleDelete = async (user) => {
    if (!window.confirm(`Delete ${user.firstName} ${user.lastName}? This cannot be undone.`)) return;
    try {
      await deleteUser(user._id);
      toast.success('User deleted');
    } catch (err) {
      toast.error('Failed to delete user');
    }
  };

  const handleToggleStatus = async (user) => {
    try {
      await updateUser(user._id, { isActive: !user.isActive });
      toast.success(`User ${user.isActive ? 'deactivated' : 'activated'}`);
    } catch (err) {
      toast.error('Failed to update user status');
    }
  };

  const handleExport = () => {
    const data = filteredUsers.map(u => ({
      Name: `${u.firstName} ${u.lastName}`,
      Email: u.email,
      Role: ROLE_CONFIG[u.role]?.label || u.role,
      Status: u.isActive ? 'Active' : 'Inactive',
      Created: formatDate(u.createdAt)
    }));
    const csv = [Object.keys(data[0] || {}).join(','), ...data.map(row => Object.values(row).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `users-export-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Users exported');
  };

  if (loading && !users?.length) {
    return (
      <div className="flex items-center justify-center h-96">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl shadow-lg">
            <UsersIcon className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">User Management</h1>
            <p className="text-gray-500">Manage system users and access controls</p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button onClick={handleRefresh} disabled={refreshing} className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50">
            <RefreshCw className={`w-5 h-5 text-gray-600 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
          <button onClick={() => navigate('/admin/users/approval')} className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50">
            <UserCheck className="w-4 h-4 text-orange-500" />
            <span className="text-sm font-medium">Approvals</span>
            {stats.pending > 0 && <span className="px-1.5 py-0.5 bg-orange-500 text-white text-xs rounded-full">{stats.pending}</span>}
          </button>
          <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50">
            <Download className="w-4 h-4" />
            <span className="text-sm font-medium">Export</span>
          </button>
          <button onClick={() => navigate('/admin/users/create')} className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl hover:from-blue-700 hover:to-indigo-700 shadow-lg">
            <UserPlus className="w-4 h-4" />
            <span className="text-sm font-medium">Add User</span>
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <StatCard icon={UsersIcon} label="Total Users" value={stats.total} color="bg-blue-500" />
        <StatCard icon={CheckCircle} label="Active" value={stats.active} color="bg-green-500" />
        <StatCard icon={XCircle} label="Inactive" value={stats.inactive} color="bg-gray-500" />
        <StatCard icon={Shield} label="Admins" value={stats.admins} color="bg-purple-500" />
        <StatCard icon={Clock} label="Pending" value={stats.pending} color="bg-orange-500" onClick={() => navigate('/admin/users/approval')} />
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
                className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
          <select value={filterRole} onChange={(e) => setFilterRole(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm">
            <option value="all">All Roles</option>
            {Object.entries(ROLE_CONFIG).map(([key, config]) => (
              <option key={key} value={key}>{config.label}</option>
            ))}
          </select>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm">
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm">
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="name">By Name</option>
            <option value="role">By Role</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        <div className="p-5 border-b border-gray-200 flex items-center justify-between">
          <h2 className="font-semibold text-gray-900">All Users ({filteredUsers.length})</h2>
        </div>
        {filteredUsers.length === 0 ? (
          <div className="p-12 text-center">
            <UsersIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Users Found</h3>
            <p className="text-gray-500 mb-4">Try adjusting your search or filters</p>
            <button onClick={() => navigate('/admin/users/create')} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
              <UserPlus className="w-4 h-4 inline mr-2" />
              Add First User
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase py-3 px-6">User</th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase py-3 px-6">Contact</th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase py-3 px-6">Role</th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase py-3 px-6">Access</th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase py-3 px-6">Status</th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase py-3 px-6">Last Active</th>
                  <th className="text-left text-xs font-medium text-gray-500 uppercase py-3 px-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredUsers.map(user => (
                  <UserRow
                    key={user._id}
                    user={user}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    onToggleStatus={handleToggleStatus}
                    onViewDetails={setViewUser}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Role Permissions */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6">
        <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Key className="w-5 h-5 text-purple-500" />
          Role Permissions Reference
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(PERMISSIONS).slice(0, 6).map(([role, perms]) => {
            const config = ROLE_CONFIG[role] || { label: role, bgColor: 'bg-gray-500' };
            return (
              <div key={role} className="p-4 bg-gray-50 rounded-xl">
                <div className="flex items-center gap-2 mb-3">
                  <div className={`w-3 h-3 rounded-full ${config.bgColor}`} />
                  <span className="font-medium text-gray-900">{config.label}</span>
                </div>
                <ul className="space-y-1">
                  {perms.slice(0, 4).map((perm, idx) => (
                    <li key={idx} className="text-xs text-gray-600 flex items-center gap-1">
                      <CheckCircle className="w-3 h-3 text-green-500" />
                      {perm}
                    </li>
                  ))}
                  {perms.length > 4 && <li className="text-xs text-gray-400">+{perms.length - 4} more</li>}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      {/* User Detail Modal */}
      {viewUser && <UserDetailModal user={viewUser} onClose={() => setViewUser(null)} />}
    </div>
  );
};

export default UserManagement;
