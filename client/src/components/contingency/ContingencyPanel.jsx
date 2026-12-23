import React, { useEffect, useState, useCallback } from 'react';
import {
    AlertTriangle, Ship, Clock, DollarSign, TrendingUp,
    Play, RefreshCw, CheckCircle, XCircle, ChevronDown, ChevronUp,
    Download, Eye, GitCompare, Check
} from 'lucide-react';
import api from '../../services/api';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import CandidateCompareModal from './CandidateCompareModal';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;

const OPTION_TYPE_COLORS = {
    WAIT: 'bg-yellow-100 text-yellow-800',
    DIVERT: 'bg-blue-100 text-blue-800',
    TRANSHIP: 'bg-purple-100 text-purple-800',
    REROUTE: 'bg-green-100 text-green-800'
};

const OPTION_TYPE_ICONS = {
    WAIT: Clock,
    DIVERT: Ship,
    TRANSHIP: TrendingUp,
    REROUTE: RefreshCw
};

const ContingencyPanel = ({ triggerEvent, onClose }) => {
    const [setId, setSetId] = useState(null);
    const [setData, setSetData] = useState(null);
    const [options, setOptions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [runningFull, setRunningFull] = useState(false);
    const [progress, setProgress] = useState({ completed: 0, total: 0 });
    const [expandedOption, setExpandedOption] = useState(null);
    const [compareModal, setCompareModal] = useState({ open: false, option: null });
    const [topK, setTopK] = useState(5);

    // Socket connection for real-time updates
    useEffect(() => {
        if (!setId) return;

        const socket = io(SOCKET_URL);

        socket.on('connect', () => {
            socket.emit('contingency:join', { setId });
        });

        socket.on('contingency:progress', (payload) => {
            if (payload.setId !== setId) return;

            switch (payload.type) {
                case 'candidates_generated':
                    toast.success(`Generated ${payload.count} contingency options`);
                    fetchSetData();
                    break;
                case 'fast_estimate_done':
                    setProgress({ completed: payload.index, total: payload.total });
                    break;
                case 'ready':
                    setLoading(false);
                    fetchSetData();
                    break;
                case 'full_run_started':
                    setRunningFull(true);
                    setProgress({ completed: 0, total: payload.topK });
                    break;
                case 'full_run_item_done':
                    setProgress({ completed: payload.completed, total: payload.total });
                    break;
                case 'complete':
                    setRunningFull(false);
                    fetchSetData();
                    toast.success('Full optimization complete');
                    break;
                case 'option_applied':
                    toast.success(`Option ${payload.optionId} applied`);
                    fetchSetData();
                    break;
                default:
                    break;
            }
        });

        return () => {
            socket.emit('contingency:leave', { setId });
            socket.disconnect();
        };
    }, [setId]);

    const fetchSetData = useCallback(async () => {
        if (!setId) return;
        try {
            const response = await axios.get(`${API_BASE}/contingency/sets/${setId}`);
            if (response.data.success) {
                setSetData(response.data.set);
                setOptions(response.data.options);
            }
        } catch (err) {
            console.error('Failed to fetch set data:', err);
        }
    }, [setId]);

    // Create contingency set when trigger event is provided
    useEffect(() => {
        if (triggerEvent && !setId) {
            createContingencySet();
        }
    }, [triggerEvent]);

    const createContingencySet = async () => {
        if (!triggerEvent) return;

        setLoading(true);
        try {
            const response = await axios.post(`${API_BASE}/contingency/trigger`, {
                triggerEvent,
                topK: 10
            });

            if (response.data.success) {
                setSetId(response.data.setId);
                setOptions(response.data.options || []);
                toast.success(`Created contingency set with ${response.data.optionCount} options`);
            }
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to create contingency set');
            setLoading(false);
        }
    };

    const runFullOptimization = async () => {
        if (!setId) return;

        setRunningFull(true);
        try {
            await axios.post(`${API_BASE}/contingency/sets/${setId}/full-run`, { topK });
            toast.success('Full optimization started');
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to start optimization');
            setRunningFull(false);
        }
    };

    const applyOption = async (optionId) => {
        try {
            await axios.post(`${API_BASE}/contingency/options/${optionId}/apply`);
            toast.success('Option applied successfully');
            fetchSetData();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to apply option');
        }
    };

    const exportCSV = async () => {
        if (!setId) return;
        window.open(`${API_BASE}/contingency/sets/${setId}/export/csv`, '_blank');
    };

    const formatCurrency = (value) => {
        if (value === undefined || value === null) return '-';
        const absValue = Math.abs(value);
        if (absValue >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`;
        if (absValue >= 100000) return `₹${(value / 100000).toFixed(2)}L`;
        return `₹${value.toLocaleString()}`;
    };

    const formatDelta = (value) => {
        if (value === undefined || value === null) return '-';
        const prefix = value >= 0 ? '+' : '';
        return prefix + formatCurrency(value);
    };

    if (!triggerEvent) {
        return (
            <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
                <div className="text-center text-gray-500">
                    <AlertTriangle className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p>No active contingency trigger</p>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-orange-500 to-red-500 p-4 text-white">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <AlertTriangle className="w-6 h-6" />
                        <div>
                            <h2 className="font-semibold text-lg">Contingency Recommendations</h2>
                            <p className="text-sm text-orange-100">
                                {triggerEvent.vesselId} - {triggerEvent.reason?.slice(0, 60)}...
                            </p>
                        </div>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${triggerEvent.priority === 'HIGH' ? 'bg-red-600' :
                        triggerEvent.priority === 'CRITICAL' ? 'bg-red-800' :
                            'bg-orange-600'
                        }`}>
                        {triggerEvent.priority}
                    </span>
                </div>
            </div>


            {/* Trigger Details */}
            <div className="p-4 bg-gray-50 border-b border-gray-200">
                <div className="grid grid-cols-4 gap-4 text-sm">
                    <div>
                        <span className="text-gray-500">Vessel</span>
                        <p className="font-medium">{triggerEvent.vesselId}</p>
                    </div>
                    <div>
                        <span className="text-gray-500">Planned Port</span>
                        <p className="font-medium">{triggerEvent.plannedNextPort}</p>
                    </div>
                    <div>
                        <span className="text-gray-500">ETA</span>
                        <p className="font-medium">
                            {new Date(triggerEvent.eta).toLocaleString()}
                        </p>
                    </div>
                    <div>
                        <span className="text-gray-500">Cargo</span>
                        <p className="font-medium">{triggerEvent.parcelTons?.toLocaleString()}t</p>
                    </div>
                </div>
            </div>

            {/* Actions Bar */}
            <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <button
                        onClick={runFullOptimization}
                        disabled={runningFull || loading || options.length === 0}
                        className={`px-4 py-2 rounded-lg font-medium flex items-center gap-2 ${runningFull || loading
                                ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                : 'bg-purple-600 text-white hover:bg-purple-700'
                            }`}
                    >
                        {runningFull ? (
                            <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                            <Play className="w-4 h-4" />
                        )}
                        {runningFull ? 'Running...' : 'Run Full Optimization'}
                    </button>

                    <div className="flex items-center gap-2">
                        <label className="text-sm text-gray-600">Top-K:</label>
                        <input
                            type="number"
                            value={topK}
                            onChange={(e) => setTopK(Number(e.target.value) || 5)}
                            className="w-16 px-2 py-1 border border-gray-300 rounded text-sm"
                            min="1"
                            max="20"
                            disabled={runningFull}
                        />
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={exportCSV}
                        disabled={options.length === 0}
                        className="px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-lg flex items-center gap-2"
                    >
                        <Download className="w-4 h-4" />
                        Export CSV
                    </button>
                    <button
                        onClick={createContingencySet}
                        disabled={loading}
                        className="px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-lg flex items-center gap-2"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                        Recalculate
                    </button>
                </div>
            </div>

            {/* Progress Bar */}
            {(loading || runningFull) && progress.total > 0 && (
                <div className="px-4 py-2 bg-blue-50">
                    <div className="flex justify-between text-sm text-blue-700 mb-1">
                        <span>{runningFull ? 'Full Optimization' : 'Fast Estimates'}</span>
                        <span>{progress.completed}/{progress.total}</span>
                    </div>
                    <div className="w-full bg-blue-200 rounded-full h-2">
                        <div
                            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${(progress.completed / progress.total) * 100}%` }}
                        />
                    </div>
                </div>
            )}

            {/* Options List */}
            <div className="divide-y divide-gray-100 max-h-[500px] overflow-y-auto">
                {options.length === 0 && !loading ? (
                    <div className="p-8 text-center text-gray-500">
                        <p>No contingency options generated yet</p>
                    </div>
                ) : (
                    options.map((option) => {
                        const TypeIcon = OPTION_TYPE_ICONS[option.type] || AlertTriangle;
                        const estimate = option.fullEstimate || option.fastEstimate;
                        const isExpanded = expandedOption === option.optionId;

                        return (
                            <div key={option.optionId} className="hover:bg-gray-50">
                                {/* Option Row */}
                                <div
                                    className="p-4 cursor-pointer"
                                    onClick={() => setExpandedOption(isExpanded ? null : option.optionId)}
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-4">
                                            <div className="flex items-center gap-2">
                                                <span className="text-lg font-bold text-gray-400">#{option.rank}</span>
                                                <span className={`px-2 py-1 rounded text-xs font-medium ${OPTION_TYPE_COLORS[option.type]}`}>
                                                    <TypeIcon className="w-3 h-3 inline mr-1" />
                                                    {option.type}
                                                </span>
                                            </div>
                                            <div>
                                                <p className="font-medium text-gray-900">{option.name}</p>
                                                <p className="text-sm text-gray-500">{option.description}</p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-6">
                                            {/* Cost Delta */}
                                            <div className="text-right">
                                                <p className={`font-semibold ${estimate?.costDeltaInr < 0 ? 'text-green-600' : 'text-red-600'
                                                    }`}>
                                                    {formatDelta(estimate?.costDeltaInr)}
                                                </p>
                                                <p className="text-xs text-gray-500">
                                                    {estimate?.costDeltaPercent?.toFixed(1)}%
                                                </p>
                                            </div>

                                            {/* ETA Change */}
                                            <div className="text-right">
                                                <p className="font-medium text-gray-700">
                                                    +{estimate?.etaChange?.deltaHours?.toFixed(1)}h
                                                </p>
                                                <p className="text-xs text-gray-500">ETA delay</p>
                                            </div>

                                            {/* Risk Score */}
                                            <div className="text-right">
                                                <div className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${estimate?.riskScore < 0.3 ? 'bg-green-100 text-green-700' :
                                                        estimate?.riskScore < 0.6 ? 'bg-yellow-100 text-yellow-700' :
                                                            'bg-red-100 text-red-700'
                                                    }`}>
                                                    {((estimate?.riskScore || 0) * 100).toFixed(0)}% risk
                                                </div>
                                            </div>

                                            {/* Status */}
                                            <div>
                                                {option.status === 'COMPLETE' && (
                                                    <CheckCircle className="w-5 h-5 text-green-500" />
                                                )}
                                                {option.status === 'APPLIED' && (
                                                    <Check className="w-5 h-5 text-blue-500" />
                                                )}
                                                {option.status === 'RUNNING_FULL' && (
                                                    <RefreshCw className="w-5 h-5 text-blue-500 animate-spin" />
                                                )}
                                            </div>

                                            {/* Expand Icon */}
                                            {isExpanded ? (
                                                <ChevronUp className="w-5 h-5 text-gray-400" />
                                            ) : (
                                                <ChevronDown className="w-5 h-5 text-gray-400" />
                                            )}
                                        </div>
                                    </div>

                                    {/* Policy Violations */}
                                    {option.policyViolations?.length > 0 && (
                                        <div className="mt-2 flex flex-wrap gap-2">
                                            {option.policyViolations.map((v, i) => (
                                                <span key={i} className="px-2 py-1 bg-red-50 text-red-600 text-xs rounded">
                                                    ⚠️ {v}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Expanded Details */}
                                {isExpanded && (
                                    <div className="px-4 pb-4 bg-gray-50 border-t border-gray-100">
                                        <div className="grid grid-cols-3 gap-4 mt-4">
                                            {/* Cost Breakdown */}
                                            <div className="bg-white p-3 rounded-lg border border-gray-200">
                                                <h4 className="text-sm font-medium text-gray-700 mb-2">Cost Breakdown</h4>
                                                <div className="space-y-1 text-sm">
                                                    {Object.entries(estimate?.costBreakdown?.components || {}).map(([key, value]) => (
                                                        value > 0 && (
                                                            <div key={key} className="flex justify-between">
                                                                <span className="text-gray-500">{key.replace('Inr', '')}</span>
                                                                <span className="font-medium">{formatCurrency(value)}</span>
                                                            </div>
                                                        )
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Risk Factors */}
                                            <div className="bg-white p-3 rounded-lg border border-gray-200">
                                                <h4 className="text-sm font-medium text-gray-700 mb-2">Risk Factors</h4>
                                                <ul className="space-y-1 text-sm text-gray-600">
                                                    {(estimate?.riskFactors || []).map((f, i) => (
                                                        <li key={i}>• {f}</li>
                                                    ))}
                                                </ul>
                                            </div>

                                            {/* Implementation Actions */}
                                            <div className="bg-white p-3 rounded-lg border border-gray-200">
                                                <h4 className="text-sm font-medium text-gray-700 mb-2">Actions Required</h4>
                                                <ul className="space-y-1 text-sm text-gray-600">
                                                    {(option.implementationActions || []).slice(0, 3).map((a, i) => (
                                                        <li key={i}>• {a.action}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        </div>

                                        {/* Action Buttons */}
                                        <div className="flex items-center gap-3 mt-4">
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setCompareModal({ open: true, option });
                                                }}
                                                className="px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium hover:bg-gray-50 flex items-center gap-2"
                                            >
                                                <GitCompare className="w-4 h-4" />
                                                Compare
                                            </button>
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    applyOption(option.optionId);
                                                }}
                                                disabled={option.status === 'APPLIED'}
                                                className={`px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2 ${option.status === 'APPLIED'
                                                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                                                        : 'bg-green-600 text-white hover:bg-green-700'
                                                    }`}
                                            >
                                                <Check className="w-4 h-4" />
                                                {option.status === 'APPLIED' ? 'Applied' : 'Apply'}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })
                )}
            </div>

            {/* Compare Modal */}
            {compareModal.open && (
                <CandidateCompareModal
                    option={compareModal.option}
                    baseCostBreakdown={setData?.baseCostBreakdown}
                    onClose={() => setCompareModal({ open: false, option: null })}
                />
            )}
        </div>
    );
};

export default ContingencyPanel;
