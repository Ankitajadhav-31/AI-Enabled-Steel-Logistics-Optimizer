import React, { useState, useEffect } from 'react';
import {
    History, Download, User, Clock, CheckCircle, XCircle,
    AlertTriangle, ArrowRight, FileText, Shield
} from 'lucide-react';
import api from '../../services/api';

const ACTION_ICONS = {
    SUBMIT: FileText,
    APPROVE: CheckCircle,
    REJECT: XCircle,
    ESCALATE: AlertTriangle,
    OVERRIDE: Shield,
    APPLY: ArrowRight,
    CANCEL: XCircle,
    VERSION_CREATED: FileText,
    POLICY_EVALUATED: Shield
};

const ACTION_COLORS = {
    SUBMIT: 'bg-blue-100 text-blue-700',
    APPROVE: 'bg-green-100 text-green-700',
    REJECT: 'bg-red-100 text-red-700',
    ESCALATE: 'bg-yellow-100 text-yellow-700',
    OVERRIDE: 'bg-purple-100 text-purple-700',
    APPLY: 'bg-indigo-100 text-indigo-700',
    CANCEL: 'bg-gray-100 text-gray-700',
    VERSION_CREATED: 'bg-blue-100 text-blue-700',
    POLICY_EVALUATED: 'bg-gray-100 text-gray-700'
};

const ApprovalAuditTrail = ({ requestId }) => {
    const [audits, setAudits] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (requestId) {
            fetchAudits();
        }
    }, [requestId]);

    const fetchAudits = async () => {
        setLoading(true);
        try {
            const response = await api.get(`/approval/requests/${requestId}/audit`);
            if (response.data.success) {
                setAudits(response.data.audits);
            }
        } catch (err) {
            console.error('Failed to load audit trail:', err);
        } finally {
            setLoading(false);
        }
    };

    const exportCSV = () => {
        const headers = ['Timestamp', 'Action', 'User', 'Role', 'Comment', 'Previous Status', 'New Status'];
        const rows = audits.map(a => [
            new Date(a.timestamp).toISOString(),
            a.action,
            a.user,
            a.role || '',
            `"${(a.comment || '').replace(/"/g, '""')}"`,
            a.previousStatus || '',
            a.newStatus || ''
        ]);

        const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `audit_${requestId}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const formatDate = (date) => {
        return new Date(date).toLocaleString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    if (loading) {
        return (
            <div className="p-4 text-center text-gray-500">
                <Clock className="w-6 h-6 animate-spin mx-auto mb-2" />
                Loading audit trail...
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl border border-gray-200">
            {/* Header */}
            <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <History className="w-5 h-5 text-gray-600" />
                    <h3 className="font-semibold text-gray-900">Audit Trail</h3>
                    <span className="text-sm text-gray-500">({audits.length} entries)</span>
                </div>
                <button
                    onClick={exportCSV}
                    disabled={audits.length === 0}
                    className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center gap-2 disabled:opacity-50"
                >
                    <Download className="w-4 h-4" />
                    Export CSV
                </button>
            </div>

            {/* Timeline */}
            <div className="p-4 max-h-[400px] overflow-y-auto">
                {audits.length === 0 ? (
                    <div className="text-center text-gray-500 py-8">
                        <History className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                        <p>No audit entries yet</p>
                    </div>
                ) : (
                    <div className="relative">
                        {/* Timeline line */}
                        <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-gray-200" />

                        <div className="space-y-4">
                            {audits.map((audit, index) => {
                                const Icon = ACTION_ICONS[audit.action] || FileText;
                                const colorClass = ACTION_COLORS[audit.action] || 'bg-gray-100 text-gray-700';

                                return (
                                    <div key={audit.auditId || index} className="relative pl-10">
                                        {/* Timeline dot */}
                                        <div className={`absolute left-2 w-5 h-5 rounded-full flex items-center justify-center ${colorClass}`}>
                                            <Icon className="w-3 h-3" />
                                        </div>

                                        <div className="bg-gray-50 rounded-lg p-3">
                                            <div className="flex items-center justify-between mb-1">
                                                <div className="flex items-center gap-2">
                                                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${colorClass}`}>
                                                        {audit.action}
                                                    </span>
                                                    {audit.previousStatus && audit.newStatus && (
                                                        <span className="text-xs text-gray-500">
                                                            {audit.previousStatus} → {audit.newStatus}
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="text-xs text-gray-500">
                                                    {formatDate(audit.timestamp)}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-2 text-sm">
                                                <User className="w-3 h-3 text-gray-400" />
                                                <span className="font-medium text-gray-900">{audit.user}</span>
                                                {audit.role && (
                                                    <span className="text-gray-500">({audit.role})</span>
                                                )}
                                            </div>

                                            {audit.comment && (
                                                <p className="text-sm text-gray-600 mt-2">{audit.comment}</p>
                                            )}

                                            {audit.deltaSnapshot && (
                                                <div className="mt-2 p-2 bg-white rounded border border-gray-200 text-xs">
                                                    <span className="text-gray-500">Changes: </span>
                                                    <code className="text-gray-700">
                                                        {JSON.stringify(audit.deltaSnapshot)}
                                                    </code>
                                                </div>
                                            )}

                                            {audit.policyResults?.length > 0 && (
                                                <div className="mt-2 flex flex-wrap gap-1">
                                                    {audit.policyResults.map((p, i) => (
                                                        <span key={i} className="text-xs px-2 py-0.5 bg-gray-200 rounded">
                                                            {p.ruleName}: {p.result}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ApprovalAuditTrail;
