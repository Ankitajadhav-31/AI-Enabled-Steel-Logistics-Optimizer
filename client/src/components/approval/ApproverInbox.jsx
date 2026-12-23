import React, { useState, useEffect, useCallback } from 'react';
import {
    Inbox, Clock, CheckCircle, XCircle, AlertTriangle,
    Filter, RefreshCw, ChevronRight, User, Calendar
} from 'lucide-react';
import api from '../../services/api';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;

const PRIORITY_COLORS = {
    CRITICAL: 'bg-red-100 text-red-700 border-red-200',
    HIGH: 'bg-orange-100 text-orange-700 border-orange-200',
    MEDIUM: 'bg-yellow-100 text-yellow-700 border-yellow-200',
    LOW: 'bg-green-100 text-green-700 border-green-200'
};

const STATUS_COLORS = {
    PENDING: 'bg-blue-100 text-blue-700',
    ESCALATED: 'bg-purple-100 text-purple-700',
    APPROVED: 'bg-green-100 text-green-700',
    REJECTED: 'bg-red-100 text-red-700'
};

const ApproverInbox = ({ userRole = 'MANAGER', onSelectRequest }) => {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState({ status: 'PENDING,ESCALATED', type: '' });
    const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
    const [stats, setStats] = useState(null);

    const fetchRequests = useCallback(async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams({
                role: userRole,
                status: filter.status,
                page: pagination.page,
                limit: 10
            });
            if (filter.type) params.append('type', filter.type);

            const response = await api.get(`/approval/requests?${params}`);
            if (response.data.success) {
                setRequests(response.data.requests);
                setPagination(response.data.pagination);
            }
        } catch (err) {
            toast.error('Failed to load requests');
        } finally {
            setLoading(false);
        }
    }, [userRole, filter, pagination.page]);

    const fetchStats = async () => {
        try {
            const response = await api.get('/approval/stats');
            if (response.data.success) {
                setStats(response.data.stats);
            }
        } catch (err) {
            console.error('Failed to load stats');
        }
    };

    useEffect(() => {
        fetchRequests();
        fetchStats();
    }, [fetchRequests]);

    // Socket connection for real-time updates
    useEffect(() => {
        const socket = io(SOCKET_URL);

        socket.on('connect', () => {
            socket.emit('approval:join', { role: userRole });
        });

        socket.on('approval:event', (payload) => {
            if (payload.type === 'NEW_REQUEST') {
                toast.success(`New approval request: ${payload.requestId}`);
                fetchRequests();
                fetchStats();
            }
        });

        return () => {
            socket.disconnect();
        };
    }, [userRole, fetchRequests]);

    const handleQuickAction = async (requestId, decision) => {
        try {
            await api.post(`/approval/requests/${requestId}/decision`, {
                decision,
                comment: `Quick ${decision.toLowerCase()} from inbox`
            });
            toast.success(`Request ${decision.toLowerCase()}d`);
            fetchRequests();
            fetchStats();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Action failed');
        }
    };

    const formatDate = (date) => {
        return new Date(date).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    const formatCurrency = (value) => {
        if (!value) return '-';
        if (Math.abs(value) >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
        if (Math.abs(value) >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
        return `₹${value.toLocaleString()}`;
    };

    return (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
            {/* Header */}
            <div className="p-4 border-b border-gray-200">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <Inbox className="w-6 h-6 text-blue-600" />
                        <div>
                            <h2 className="text-lg font-semibold text-gray-900">Approval Inbox</h2>
                            <p className="text-sm text-gray-500">Role: {userRole}</p>
                        </div>
                    </div>
                    <button
                        onClick={() => { fetchRequests(); fetchStats(); }}
                        className="p-2 hover:bg-gray-100 rounded-lg"
                    >
                        <RefreshCw className={`w-5 h-5 text-gray-600 ${loading ? 'animate-spin' : ''}`} />
                    </button>
                </div>

                {/* Stats */}
                {stats && (
                    <div className="grid grid-cols-4 gap-3 mb-4">
                        <div className="bg-blue-50 rounded-lg p-3 text-center">
                            <p className="text-2xl font-bold text-blue-600">{stats.pending}</p>
                            <p className="text-xs text-blue-700">Pending</p>
                        </div>
                        <div className="bg-purple-50 rounded-lg p-3 text-center">
                            <p className="text-2xl font-bold text-purple-600">{stats.escalated}</p>
                            <p className="text-xs text-purple-700">Escalated</p>
                        </div>
                        <div className="bg-green-50 rounded-lg p-3 text-center">
                            <p className="text-2xl font-bold text-green-600">{stats.approved}</p>
                            <p className="text-xs text-green-700">Approved</p>
                        </div>
                        <div className="bg-gray-50 rounded-lg p-3 text-center">
                            <p className="text-2xl font-bold text-gray-600">{stats.avgApprovalTimeHours}h</p>
                            <p className="text-xs text-gray-700">Avg Time</p>
                        </div>
                    </div>
                )}

                {/* Filters */}
                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                        <Filter className="w-4 h-4 text-gray-400" />
                        <select
                            value={filter.status}
                            onChange={(e) => setFilter({ ...filter, status: e.target.value })}
                            className="text-sm border border-gray-300 rounded-lg px-3 py-1.5"
                        >
                            <option value="PENDING,ESCALATED">Pending & Escalated</option>
                            <option value="PENDING">Pending Only</option>
                            <option value="ESCALATED">Escalated Only</option>
                            <option value="APPROVED">Approved</option>
                            <option value="REJECTED">Rejected</option>
                        </select>
                    </div>
                    <select
                        value={filter.type}
                        onChange={(e) => setFilter({ ...filter, type: e.target.value })}
                        className="text-sm border border-gray-300 rounded-lg px-3 py-1.5"
                    >
                        <option value="">All Types</option>
                        <option value="PLAN_SUBMISSION">Plan Submission</option>
                        <option value="EXCEPTION">Exception</option>
                        <option value="CONTINGENCY">Contingency</option>
                    </select>
                </div>
            </div>

            {/* Request List */}
            <div className="divide-y divide-gray-100 max-h-[500px] overflow-y-auto">
                {loading ? (
                    <div className="p-8 text-center text-gray-500">
                        <RefreshCw className="w-8 h-8 mx-auto mb-2 animate-spin text-gray-400" />
                        <p>Loading requests...</p>
                    </div>
                ) : requests.length === 0 ? (
                    <div className="p-8 text-center text-gray-500">
                        <Inbox className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                        <p>No pending requests</p>
                    </div>
                ) : (
                    requests.map((request) => (
                        <div
                            key={request.requestId}
                            className="p-4 hover:bg-gray-50 cursor-pointer"
                            onClick={() => onSelectRequest && onSelectRequest(request)}
                        >
                            <div className="flex items-start justify-between mb-2">
                                <div className="flex items-center gap-3">
                                    <span className={`px-2 py-1 rounded text-xs font-medium border ${PRIORITY_COLORS[request.priority]}`}>
                                        {request.priority}
                                    </span>
                                    <span className={`px-2 py-1 rounded text-xs font-medium ${STATUS_COLORS[request.status]}`}>
                                        {request.status}
                                    </span>
                                    <span className="text-sm font-medium text-gray-900">{request.requestId}</span>
                                </div>
                                <ChevronRight className="w-5 h-5 text-gray-400" />
                            </div>

                            <p className="text-sm text-gray-700 mb-2 line-clamp-2">{request.description}</p>

                            <div className="flex items-center justify-between text-xs text-gray-500">
                                <div className="flex items-center gap-4">
                                    <span className="flex items-center gap-1">
                                        <User className="w-3 h-3" />
                                        {request.submitter}
                                    </span>
                                    <span className="flex items-center gap-1">
                                        <Calendar className="w-3 h-3" />
                                        {formatDate(request.createdAt)}
                                    </span>
                                    {request.meta?.computedCostDeltaPercent !== undefined && (
                                        <span className={request.meta.computedCostDeltaPercent > 0 ? 'text-red-600' : 'text-green-600'}>
                                            {request.meta.computedCostDeltaPercent > 0 ? '+' : ''}
                                            {request.meta.computedCostDeltaPercent.toFixed(1)}% cost
                                        </span>
                                    )}
                                </div>

                                {/* Quick Actions */}
                                {['PENDING', 'ESCALATED'].includes(request.status) && (
                                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                        <button
                                            onClick={() => handleQuickAction(request.requestId, 'APPROVE')}
                                            className="p-1.5 bg-green-100 text-green-700 rounded hover:bg-green-200"
                                            title="Quick Approve"
                                        >
                                            <CheckCircle className="w-4 h-4" />
                                        </button>
                                        <button
                                            onClick={() => handleQuickAction(request.requestId, 'REJECT')}
                                            className="p-1.5 bg-red-100 text-red-700 rounded hover:bg-red-200"
                                            title="Quick Reject"
                                        >
                                            <XCircle className="w-4 h-4" />
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* Required Approvals Progress */}
                            {request.requiredApprovals?.length > 0 && (
                                <div className="mt-2 flex items-center gap-2">
                                    <span className="text-xs text-gray-500">Approvals:</span>
                                    {request.requiredApprovals.map((req, i) => (
                                        <span
                                            key={i}
                                            className={`text-xs px-2 py-0.5 rounded ${req.fulfilled ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'
                                                }`}
                                        >
                                            {req.role} {req.fulfilled ? '✓' : `(${req.count})`}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>

            {/* Pagination */}
            {pagination.pages > 1 && (
                <div className="p-4 border-t border-gray-200 flex items-center justify-between">
                    <span className="text-sm text-gray-500">
                        Page {pagination.page} of {pagination.pages} ({pagination.total} total)
                    </span>
                    <div className="flex gap-2">
                        <button
                            onClick={() => setPagination({ ...pagination, page: pagination.page - 1 })}
                            disabled={pagination.page === 1}
                            className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50"
                        >
                            Previous
                        </button>
                        <button
                            onClick={() => setPagination({ ...pagination, page: pagination.page + 1 })}
                            disabled={pagination.page === pagination.pages}
                            className="px-3 py-1 border border-gray-300 rounded text-sm disabled:opacity-50"
                        >
                            Next
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ApproverInbox;
