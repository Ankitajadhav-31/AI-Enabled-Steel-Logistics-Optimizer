/**
 * Alert Card Component
 * Displays individual alert with actions
 */

import React from 'react';
import { AlertCircle, AlertTriangle, Info, Check, X, Clock } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

const AlertCard = ({ alert, onAcknowledge, onResolve, onSuppress }) => {
    const getSeverityConfig = (severity) => {
        switch (severity) {
            case 'CRITICAL':
                return {
                    icon: AlertCircle,
                    bgColor: 'bg-red-50',
                    borderColor: 'border-red-200',
                    textColor: 'text-red-800',
                    badgeColor: 'bg-red-100 text-red-800'
                };
            case 'WARN':
                return {
                    icon: AlertTriangle,
                    bgColor: 'bg-yellow-50',
                    borderColor: 'border-yellow-200',
                    textColor: 'text-yellow-800',
                    badgeColor: 'bg-yellow-100 text-yellow-800'
                };
            case 'INFO':
                return {
                    icon: Info,
                    bgColor: 'bg-blue-50',
                    borderColor: 'border-blue-200',
                    textColor: 'text-blue-800',
                    badgeColor: 'bg-blue-100 text-blue-800'
                };
            default:
                return {
                    icon: Info,
                    bgColor: 'bg-gray-50',
                    borderColor: 'border-gray-200',
                    textColor: 'text-gray-800',
                    badgeColor: 'bg-gray-100 text-gray-800'
                };
        }
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'OPEN':
                return <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded">Open</span>;
            case 'ACKED':
                return <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded">Acknowledged</span>;
            case 'RESOLVED':
                return <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-800 rounded">Resolved</span>;
            case 'SUPPRESSED':
                return <span className="px-2 py-1 text-xs font-medium bg-purple-100 text-purple-800 rounded">Suppressed</span>;
            default:
                return null;
        }
    };

    const config = getSeverityConfig(alert.severity);
    const Icon = config.icon;

    return (
        <div className={`border ${config.borderColor} ${config.bgColor} rounded-lg p-4 mb-3`}>
            <div className="flex items-start justify-between">
                <div className="flex items-start space-x-3 flex-1">
                    <Icon className={config.textColor} size={20} />
                    <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                            <h4 className={`font-semibold ${config.textColor}`}>{alert.title}</h4>
                            {getStatusBadge(alert.status)}
                            <span className={`px-2 py-1 text-xs font-medium rounded ${config.badgeColor}`}>
                                {alert.severity}
                            </span>
                        </div>
                        <p className="text-sm text-gray-700 mb-2">{alert.message}</p>
                        <div className="flex items-center space-x-4 text-xs text-gray-500">
                            <span>Type: {alert.type.replace(/_/g, ' ')}</span>
                            {alert.count > 1 && <span>Count: {alert.count}</span>}
                            <span>
                                {formatDistanceToNow(new Date(alert.firstSeen), { addSuffix: true })}
                            </span>
                            {alert.escalationState?.level > 0 && (
                                <span className="text-orange-600 font-medium">
                                    Escalation Level: {alert.escalationState.level}
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Actions */}
            {alert.status === 'OPEN' && (
                <div className="flex items-center space-x-2 mt-3 pt-3 border-t border-gray-200">
                    <button
                        onClick={() => onAcknowledge(alert.eventId)}
                        className="flex items-center space-x-1 px-3 py-1.5 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                    >
                        <Check size={14} />
                        <span>Acknowledge</span>
                    </button>
                    <button
                        onClick={() => onResolve(alert.eventId)}
                        className="flex items-center space-x-1 px-3 py-1.5 text-sm bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
                    >
                        <Check size={14} />
                        <span>Resolve</span>
                    </button>
                    <button
                        onClick={() => onSuppress(alert.eventId)}
                        className="flex items-center space-x-1 px-3 py-1.5 text-sm bg-gray-600 text-white rounded hover:bg-gray-700 transition-colors"
                    >
                        <Clock size={14} />
                        <span>Suppress 1h</span>
                    </button>
                </div>
            )}

            {alert.status === 'ACKED' && (
                <div className="flex items-center space-x-2 mt-3 pt-3 border-t border-gray-200">
                    <button
                        onClick={() => onResolve(alert.eventId)}
                        className="flex items-center space-x-1 px-3 py-1.5 text-sm bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
                    >
                        <Check size={14} />
                        <span>Resolve</span>
                    </button>
                </div>
            )}
        </div>
    );
};

export default AlertCard;
