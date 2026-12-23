import React, { useState, useEffect } from 'react';
import api from '../../services/api';

const STATUS_COLORS = {
    DRAFT: 'bg-gray-200 text-gray-800',
    SIMULATED: 'bg-blue-200 text-blue-800',
    SUBMITTED: 'bg-yellow-200 text-yellow-800',
    APPROVED: 'bg-green-200 text-green-800',
    ACTIVE: 'bg-green-500 text-white',
    COMPLETED: 'bg-purple-200 text-purple-800',
    ARCHIVED: 'bg-gray-400 text-gray-700'
};

export default function VersionTimeline({ planId }) {
    const [versions, setVersions] = useState([]);
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedVersion, setSelectedVersion] = useState(null);

    useEffect(() => {
        fetchData();
    }, [planId]);

    const fetchData = async () => {
        try {
            setLoading(true);
            const [versionsRes, historyRes] = await Promise.all([
                api.get(`/plans/${planId}/versions`),
                api.get(`/plans/${planId}/history`)
            ]);

            setVersions(versionsRes.data.data || []);
            setLogs(historyRes.data.data?.logs || []);
        } catch (error) {
            console.error('Failed to fetch version data:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return <div className="p-4 text-center">Loading timeline...</div>;
    }

    return (
        <div className="bg-white rounded shadow p-6">
            <h2 className="text-2xl font-bold mb-6">Version Timeline</h2>

            {/* Versions List */}
            <div className="space-y-4 mb-8">
                {versions.map((version, index) => (
                    <div
                        key={version.versionId}
                        className={`border-l-4 pl-4 py-3 cursor-pointer hover:bg-gray-50 ${selectedVersion?.versionId === version.versionId ? 'bg-blue-50 border-blue-500' : 'border-gray-300'
                            }`}
                        onClick={() => setSelectedVersion(version)}
                    >
                        <div className="flex justify-between items-start">
                            <div>
                                <h3 className="font-semibold">
                                    Version {version.versionNumber}
                                    {index === 0 && <span className="ml-2 text-xs text-blue-600">(Latest)</span>}
                                </h3>
                                <p className="text-sm text-gray-600">
                                    By {version.author} • {new Date(version.createdAt).toLocaleString()}
                                </p>
                                <p className="text-sm text-gray-700 mt-1">{version.notes}</p>
                                {version.costBreakdown && (
                                    <p className="text-sm font-medium text-green-700 mt-2">
                                        Total Cost: ₹{version.costBreakdown.totalCostInr?.toLocaleString()}
                                    </p>
                                )}
                            </div>
                            <span className={`px-3 py-1 rounded text-xs font-medium ${STATUS_COLORS[version.statusLabel]}`}>
                                {version.statusLabel}
                            </span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Lifecycle Logs */}
            <div className="border-t pt-6">
                <h3 className="text-xl font-semibold mb-4">Lifecycle Events</h3>
                <div className="space-y-3">
                    {logs.map((log) => (
                        <div key={log.eventId} className="flex items-start gap-3 text-sm">
                            <div className="w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
                            <div className="flex-1">
                                <p className="font-medium">
                                    {log.fromState} → {log.toState}
                                </p>
                                <p className="text-gray-600">{log.reason}</p>
                                <p className="text-xs text-gray-500">
                                    By {log.triggeredBy} • {new Date(log.timestamp).toLocaleString()}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Selected Version Details */}
            {selectedVersion && (
                <div className="mt-6 border-t pt-6">
                    <h3 className="text-xl font-semibold mb-4">Version Details</h3>
                    <pre className="bg-gray-100 p-4 rounded text-xs overflow-auto max-h-96">
                        {JSON.stringify(selectedVersion.planSnapshot, null, 2)}
                    </pre>
                </div>
            )}
        </div>
    );
}
