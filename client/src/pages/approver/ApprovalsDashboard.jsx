import { useState, useEffect } from 'react';
import {
    CheckCircle,
    XCircle,
    Clock,
    AlertCircle,
    MessageSquare,
    FileText,
    TrendingUp
} from 'lucide-react';
import {
    getPendingOverrides,
    getOverrideRequest,
    approveOverride,
    denyOverride,
    addOverrideComment
} from '../../services/apiCalls/rulesApi';
import toast from 'react-hot-toast';

/**
 * Approvals Dashboard
 * 
 * Dashboard for approvers to review and approve/deny override requests
 * 
 * Usage:
 * <ApprovalsDashboard />
 */
const ApprovalsDashboard = () => {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [showDetailModal, setShowDetailModal] = useState(false);

    useEffect(() => {
        loadPendingRequests();
    }, []);

    const loadPendingRequests = async () => {
        try {
            setLoading(true);
            const result = await getPendingOverrides();
            setRequests(result.data || []);
        } catch (error) {
            console.error('Load requests error:', error);
            toast.error('Failed to load override requests');
        } finally {
            setLoading(false);
        }
    };

    const handleViewDetails = async (requestId) => {
        try {
            const result = await getOverrideRequest(requestId);
            setSelectedRequest(result.data);
            setShowDetailModal(true);
        } catch (error) {
            console.error('Load request details error:', error);
            toast.error('Failed to load request details');
        }
    };

    const handleApprove = async (requestId, reason) => {
        try {
            await approveOverride(requestId, reason);
            toast.success('Override request approved');
            loadPendingRequests();
            setShowDetailModal(false);
        } catch (error) {
            console.error('Approve error:', error);
            toast.error('Failed to approve request');
        }
    };

    const handleDeny = async (requestId, reason) => {
        try {
            await denyOverride(requestId, reason);
            toast.success('Override request denied');
            loadPendingRequests();
            setShowDetailModal(false);
        } catch (error) {
            console.error('Deny error:', error);
            toast.error('Failed to deny request');
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto px-4 py-8">
            {/* Header */}
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-gray-900">Override Approvals</h1>
                <p className="text-gray-600 mt-2">
                    Review and approve override requests for rule violations
                </p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <StatCard
                    icon={Clock}
                    label="Pending Requests"
                    value={requests.length}
                    color="blue"
                />
                <StatCard
                    icon={AlertCircle}
                    label="Urgent (< 1hr)"
                    value={requests.filter(r => isUrgent(r)).length}
                    color="red"
                />
                <StatCard
                    icon={TrendingUp}
                    label="Avg Cost Impact"
                    value={`₹${calculateAvgCost(requests).toLocaleString()}`}
                    color="green"
                />
            </div>

            {/* Requests List */}
            {requests.length === 0 ? (
                <div className="bg-white rounded-lg border border-gray-200 p-12 text-center">
                    <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                        All Caught Up!
                    </h3>
                    <p className="text-gray-600">
                        No pending override requests at this time
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {requests.map((request) => (
                        <OverrideRequestCard
                            key={request._id}
                            request={request}
                            onViewDetails={() => handleViewDetails(request._id)}
                        />
                    ))}
                </div>
            )}

            {/* Detail Modal */}
            {showDetailModal && selectedRequest && (
                <OverrideDetailModal
                    request={selectedRequest}
                    onClose={() => setShowDetailModal(false)}
                    onApprove={handleApprove}
                    onDeny={handleDeny}
                />
            )}
        </div>
    );
};

/**
 * Stat Card Component
 */
const StatCard = ({ icon: Icon, label, value, color }) => {
    const colorClasses = {
        blue: 'bg-blue-100 text-blue-600',
        red: 'bg-red-100 text-red-600',
        green: 'bg-green-100 text-green-600'
    };

    return (
        <div className="bg-white rounded-lg border border-gray-200 p-6">
            <div className="flex items-center gap-4">
                <div className={`p-3 rounded-lg ${colorClasses[color]}`}>
                    <Icon className="w-6 h-6" />
                </div>
                <div>
                    <p className="text-sm text-gray-600">{label}</p>
                    <p className="text-2xl font-bold text-gray-900">{value}</p>
                </div>
            </div>
        </div>
    );
};

/**
 * Override Request Card Component
 */
const OverrideRequestCard = ({ request, onViewDetails }) => {
    const urgent = isUrgent(request);
    const timeRemaining = getTimeRemaining(request.expiresAt);

    return (
        <div className={`bg-white rounded-lg border-2 p-6 hover:shadow-md transition-shadow ${urgent ? 'border-red-300' : 'border-gray-200'
            }`}>
            <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                    {/* Header */}
                    <div className="flex items-center gap-3 mb-3">
                        <span className="text-sm font-mono text-gray-600">
                            #{request._id.slice(-8)}
                        </span>
                        {urgent && (
                            <span className="px-2 py-1 bg-red-100 text-red-800 text-xs font-semibold rounded">
                                URGENT
                            </span>
                        )}
                        <span className="text-sm text-gray-500">
                            {new Date(request.createdAt).toLocaleString()}
                        </span>
                    </div>

                    {/* Requester */}
                    <div className="mb-3">
                        <p className="text-sm text-gray-600">
                            Requested by:{' '}
                            <span className="font-semibold text-gray-900">
                                {request.requestedBy?.name || 'Unknown'}
                            </span>
                            {' '}({request.requestedBy?.email})
                        </p>
                    </div>

                    {/* Violations */}
                    <div className="mb-3">
                        <p className="text-sm font-semibold text-gray-900 mb-2">
                            {request.violations.length} Violation(s):
                        </p>
                        <div className="space-y-1">
                            {request.violations.slice(0, 2).map((v, idx) => (
                                <div key={idx} className="text-sm text-gray-700">
                                    • {v.message}
                                </div>
                            ))}
                            {request.violations.length > 2 && (
                                <div className="text-sm text-gray-500">
                                    + {request.violations.length - 2} more...
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Reason */}
                    <div className="mb-3">
                        <p className="text-sm text-gray-700">
                            <span className="font-semibold">Reason:</span>{' '}
                            {request.reason.substring(0, 150)}
                            {request.reason.length > 150 && '...'}
                        </p>
                    </div>

                    {/* Cost Impact */}
                    {request.expectedCostImpactInr && (
                        <div className="flex items-center gap-2 text-sm">
                            <TrendingUp className="w-4 h-4 text-orange-600" />
                            <span className="text-gray-700">
                                Expected Cost Impact:{' '}
                                <span className="font-semibold text-orange-600">
                                    ₹{request.expectedCostImpactInr.toLocaleString()}
                                </span>
                            </span>
                        </div>
                    )}
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-2">
                    <button
                        onClick={onViewDetails}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium whitespace-nowrap"
                    >
                        Review
                    </button>
                    <div className="text-xs text-center text-gray-500">
                        {timeRemaining}
                    </div>
                </div>
            </div>
        </div>
    );
};

/**
 * Override Detail Modal Component
 */
const OverrideDetailModal = ({ request, onClose, onApprove, onDeny }) => {
    const [action, setAction] = useState(null); // 'approve' or 'deny'
    const [reason, setReason] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async () => {
        if (!reason.trim()) {
            toast.error('Please provide a reason');
            return;
        }

        setLoading(true);
        try {
            if (action === 'approve') {
                await onApprove(request._id, reason);
            } else {
                await onDeny(request._id, reason);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="fixed inset-0 bg-black bg-opacity-50" onClick={onClose} />

            <div className="flex min-h-full items-center justify-center p-4">
                <div className="relative bg-white rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
                    {/* Header */}
                    <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl font-bold text-gray-900">
                                Override Request Details
                            </h2>
                            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
                                <XCircle className="w-6 h-6" />
                            </button>
                        </div>
                    </div>

                    {/* Content */}
                    <div className="p-6 space-y-6">
                        {/* Request Info */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <p className="text-sm text-gray-600">Request ID</p>
                                <p className="font-mono text-sm">{request._id}</p>
                            </div>
                            <div>
                                <p className="text-sm text-gray-600">Requested By</p>
                                <p className="font-semibold">{request.requestedBy?.name}</p>
                            </div>
                            <div>
                                <p className="text-sm text-gray-600">Created</p>
                                <p>{new Date(request.createdAt).toLocaleString()}</p>
                            </div>
                            <div>
                                <p className="text-sm text-gray-600">Expires</p>
                                <p className="text-red-600 font-semibold">
                                    {getTimeRemaining(request.expiresAt)}
                                </p>
                            </div>
                        </div>

                        {/* Violations */}
                        <div>
                            <h3 className="font-semibold text-gray-900 mb-3">Violations</h3>
                            <div className="space-y-2">
                                {request.violations.map((v, idx) => (
                                    <div key={idx} className="p-3 bg-red-50 border border-red-200 rounded-lg">
                                        <div className="flex items-start gap-2">
                                            <AlertCircle className="w-5 h-5 text-red-600 mt-0.5" />
                                            <div>
                                                <p className="font-semibold text-red-900">{v.ruleCode}</p>
                                                <p className="text-sm text-red-800">{v.message}</p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Reason */}
                        <div>
                            <h3 className="font-semibold text-gray-900 mb-2">Reason</h3>
                            <p className="text-gray-700 bg-gray-50 p-4 rounded-lg">
                                {request.reason}
                            </p>
                        </div>

                        {/* Cost Impact */}
                        {request.expectedCostImpactInr && (
                            <div>
                                <h3 className="font-semibold text-gray-900 mb-2">Cost Impact</h3>
                                <p className="text-2xl font-bold text-orange-600">
                                    ₹{request.expectedCostImpactInr.toLocaleString()}
                                </p>
                            </div>
                        )}

                        {/* Operational Justification */}
                        {request.operationalJustification && (
                            <div>
                                <h3 className="font-semibold text-gray-900 mb-2">
                                    Operational Justification
                                </h3>
                                <p className="text-gray-700 bg-gray-50 p-4 rounded-lg">
                                    {request.operationalJustification}
                                </p>
                            </div>
                        )}

                        {/* Action Section */}
                        {!action ? (
                            <div className="flex gap-4 pt-4 border-t border-gray-200">
                                <button
                                    onClick={() => setAction('approve')}
                                    className="flex-1 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold flex items-center justify-center gap-2"
                                >
                                    <CheckCircle className="w-5 h-5" />
                                    Approve Override
                                </button>
                                <button
                                    onClick={() => setAction('deny')}
                                    className="flex-1 px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 font-semibold flex items-center justify-center gap-2"
                                >
                                    <XCircle className="w-5 h-5" />
                                    Deny Override
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-4 pt-4 border-t border-gray-200">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                        {action === 'approve' ? 'Approval' : 'Denial'} Reason *
                                    </label>
                                    <textarea
                                        value={reason}
                                        onChange={(e) => setReason(e.target.value)}
                                        rows={3}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                                        placeholder={`Explain why you are ${action === 'approve' ? 'approving' : 'denying'} this request...`}
                                    />
                                </div>
                                <div className="flex gap-3">
                                    <button
                                        onClick={() => setAction(null)}
                                        className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                                        disabled={loading}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={handleSubmit}
                                        className={`flex-1 px-4 py-2 text-white rounded-lg font-semibold ${action === 'approve'
                                                ? 'bg-green-600 hover:bg-green-700'
                                                : 'bg-red-600 hover:bg-red-700'
                                            } disabled:opacity-50`}
                                        disabled={loading}
                                    >
                                        {loading ? 'Processing...' : `Confirm ${action === 'approve' ? 'Approval' : 'Denial'}`}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

// Helper functions
const isUrgent = (request) => {
    if (!request.expiresAt) return false;
    const timeLeft = new Date(request.expiresAt) - new Date();
    return timeLeft < 60 * 60 * 1000; // Less than 1 hour
};

const getTimeRemaining = (expiresAt) => {
    if (!expiresAt) return 'No expiry';
    const timeLeft = new Date(expiresAt) - new Date();
    if (timeLeft < 0) return 'Expired';

    const hours = Math.floor(timeLeft / (1000 * 60 * 60));
    const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 0) return `${hours}h ${minutes}m left`;
    return `${minutes}m left`;
};

const calculateAvgCost = (requests) => {
    if (requests.length === 0) return 0;
    const total = requests.reduce((sum, r) => sum + (r.expectedCostImpactInr || 0), 0);
    return Math.round(total / requests.length);
};

export default ApprovalsDashboard;
