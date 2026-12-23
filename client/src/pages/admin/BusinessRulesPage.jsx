/**
 * Business Rules Page
 * Admin interface for managing business rules
 */

import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import {
    Shield, Plus, Edit2, Trash2, Play, Check, X, RefreshCw,
    AlertTriangle, Clock, GitBranch, Eye, Settings, FileText,
    ChevronRight, ToggleLeft, ToggleRight
} from 'lucide-react';

const BusinessRulesPage = () => {
    const [rules, setRules] = useState([]);
    const [selectedRule, setSelectedRule] = useState(null);
    const [versions, setVersions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showEditor, setShowEditor] = useState(false);
    const [showSimulator, setShowSimulator] = useState(false);
    const [filterType, setFilterType] = useState('');
    const [filterScope, setFilterScope] = useState('');

    useEffect(() => {
        fetchRules();
    }, [filterType, filterScope]);

    const fetchRules = async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams();
            if (filterType) params.append('type', filterType);
            if (filterScope) params.append('scope', filterScope);

            const res = await api.get(`/rules?${params}`);
            setRules(res.data.rules || []);
        } catch (error) {
            console.error('Error fetching rules:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchRuleDetails = async (ruleId) => {
        try {
            const res = await api.get(`/rules/${ruleId}`);
            setSelectedRule(res.data.rule);
            setVersions(res.data.versions || []);
        } catch (error) {
            console.error('Error fetching rule details:', error);
        }
    };

    const toggleRule = async (ruleId, enabled) => {
        try {
            await api.post(`/rules/${ruleId}/${enabled ? 'enable' : 'disable'}`);
            fetchRules();
            if (selectedRule?.ruleId === ruleId) {
                fetchRuleDetails(ruleId);
            }
        } catch (error) {
            console.error('Error toggling rule:', error);
            alert('Error: ' + (error.response?.data?.error || error.message));
        }
    };

    const activateVersion = async (ruleId, versionId) => {
        try {
            await api.post(`/rules/${ruleId}/versions/${versionId}/activate`);
            fetchRuleDetails(ruleId);
            fetchRules();
        } catch (error) {
            console.error('Error activating version:', error);
            alert('Error: ' + (error.response?.data?.error || error.message));
        }
    };

    const getSeverityColor = (severity) => {
        const colors = {
            INFO: 'bg-blue-100 text-blue-700',
            WARN: 'bg-yellow-100 text-yellow-700',
            CRITICAL: 'bg-red-100 text-red-700',
            BLOCKER: 'bg-purple-100 text-purple-700'
        };
        return colors[severity] || 'bg-gray-100 text-gray-700';
    };

    const getTypeColor = (type) => {
        const colors = {
            SEQUENCE_RULE: 'bg-indigo-100 text-indigo-700',
            OPERATIONAL_LIMIT: 'bg-orange-100 text-orange-700',
            RESOURCE: 'bg-green-100 text-green-700',
            RAIL_RESTRICTION: 'bg-yellow-100 text-yellow-700',
            STORAGE: 'bg-cyan-100 text-cyan-700',
            APPROVAL_TRIGGER: 'bg-pink-100 text-pink-700',
            APPROVAL_POLICY: 'bg-purple-100 text-purple-700'
        };
        return colors[type] || 'bg-gray-100 text-gray-700';
    };

    const formatDate = (date) => {
        return new Date(date).toLocaleDateString('en-IN', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });
    };

    const RULE_TYPES = [
        'SEQUENCE_RULE', 'OPERATIONAL_LIMIT', 'RESOURCE', 'RAIL_RESTRICTION',
        'STORAGE', 'APPROVAL_TRIGGER', 'APPROVAL_POLICY', 'COST_LIMIT', 'QUALITY', 'CUSTOM'
    ];

    const RULE_SCOPES = ['GLOBAL', 'PLAN', 'PORT', 'VESSEL', 'PLANT', 'SCHEDULE'];

    return (
        <div className="p-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
                        <Shield className="w-8 h-8 text-blue-600" />
                        Business Rules
                    </h1>
                    <p className="text-gray-600">Manage operational rules, constraints, and policies</p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => setShowEditor(true)}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
                    >
                        <Plus className="w-4 h-4" />
                        New Rule
                    </button>
                    <button onClick={fetchRules} className="p-2 hover:bg-gray-100 rounded-lg">
                        <RefreshCw className="w-5 h-5" />
                    </button>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-lg shadow p-4 mb-6">
                <div className="flex items-center gap-4">
                    <div>
                        <label className="text-sm text-gray-600 block mb-1">Type</label>
                        <select
                            value={filterType}
                            onChange={(e) => setFilterType(e.target.value)}
                            className="px-3 py-2 border rounded-lg min-w-[180px]"
                        >
                            <option value="">All Types</option>
                            {RULE_TYPES.map(type => (
                                <option key={type} value={type}>{type.replace(/_/g, ' ')}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="text-sm text-gray-600 block mb-1">Scope</label>
                        <select
                            value={filterScope}
                            onChange={(e) => setFilterScope(e.target.value)}
                            className="px-3 py-2 border rounded-lg min-w-[150px]"
                        >
                            <option value="">All Scopes</option>
                            {RULE_SCOPES.map(scope => (
                                <option key={scope} value={scope}>{scope}</option>
                            ))}
                        </select>
                    </div>
                    <div className="ml-auto text-sm text-gray-500">
                        {rules.length} rules found
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-12 gap-6">
                {/* Rules List */}
                <div className="col-span-5 bg-white rounded-lg shadow">
                    <div className="p-4 border-b">
                        <h2 className="font-semibold text-gray-900">Rules</h2>
                    </div>
                    <div className="divide-y max-h-[600px] overflow-y-auto">
                        {loading ? (
                            <div className="p-8 text-center text-gray-500">
                                <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" />
                                Loading...
                            </div>
                        ) : rules.length === 0 ? (
                            <div className="p-8 text-center text-gray-500">
                                <Shield className="w-10 h-10 mx-auto mb-2 opacity-50" />
                                No rules found
                            </div>
                        ) : (
                            rules.map(rule => (
                                <div
                                    key={rule.ruleId}
                                    onClick={() => fetchRuleDetails(rule.ruleId)}
                                    className={`p-4 cursor-pointer hover:bg-gray-50 ${selectedRule?.ruleId === rule.ruleId ? 'bg-blue-50 border-l-4 border-blue-600' : ''
                                        }`}
                                >
                                    <div className="flex items-start justify-between mb-2">
                                        <div className="flex-1">
                                            <div className="font-medium text-gray-900 flex items-center gap-2">
                                                {rule.name}
                                                {!rule.enabled && (
                                                    <span className="px-1.5 py-0.5 text-xs bg-gray-200 text-gray-600 rounded">
                                                        Disabled
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-sm text-gray-500 mt-1">{rule.ruleId}</div>
                                        </div>
                                        <button
                                            onClick={(e) => { e.stopPropagation(); toggleRule(rule.ruleId, !rule.enabled); }}
                                            className={`p-1 rounded ${rule.enabled ? 'text-green-600' : 'text-gray-400'}`}
                                        >
                                            {rule.enabled ? <ToggleRight className="w-6 h-6" /> : <ToggleLeft className="w-6 h-6" />}
                                        </button>
                                    </div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className={`px-2 py-0.5 text-xs rounded ${getTypeColor(rule.type)}`}>
                                            {rule.type.replace(/_/g, ' ')}
                                        </span>
                                        <span className="px-2 py-0.5 text-xs bg-gray-100 text-gray-700 rounded">
                                            {rule.scope}
                                        </span>
                                        <span className={`px-2 py-0.5 text-xs rounded ${getSeverityColor(rule.severityDefault)}`}>
                                            {rule.severityDefault}
                                        </span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Rule Details */}
                <div className="col-span-7 space-y-6">
                    {selectedRule ? (
                        <>
                            {/* Rule Header */}
                            <div className="bg-white rounded-lg shadow p-6">
                                <div className="flex items-start justify-between mb-4">
                                    <div>
                                        <h2 className="text-xl font-bold text-gray-900">{selectedRule.name}</h2>
                                        <p className="text-gray-500 mt-1">{selectedRule.description}</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => setShowSimulator(true)}
                                            className="px-3 py-1.5 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 flex items-center gap-1"
                                        >
                                            <Play className="w-4 h-4" />
                                            Simulate
                                        </button>
                                        <button
                                            onClick={() => setShowEditor(true)}
                                            className="px-3 py-1.5 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 flex items-center gap-1"
                                        >
                                            <Edit2 className="w-4 h-4" />
                                            Edit
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-4 gap-4">
                                    <div className="p-3 bg-gray-50 rounded-lg">
                                        <div className="text-sm text-gray-500">Type</div>
                                        <div className="font-medium">{selectedRule.type.replace(/_/g, ' ')}</div>
                                    </div>
                                    <div className="p-3 bg-gray-50 rounded-lg">
                                        <div className="text-sm text-gray-500">Scope</div>
                                        <div className="font-medium">{selectedRule.scope}</div>
                                    </div>
                                    <div className="p-3 bg-gray-50 rounded-lg">
                                        <div className="text-sm text-gray-500">Severity</div>
                                        <div className={`font-medium ${selectedRule.severityDefault === 'CRITICAL' ? 'text-red-600' :
                                                selectedRule.severityDefault === 'WARN' ? 'text-yellow-600' :
                                                    'text-blue-600'
                                            }`}>
                                            {selectedRule.severityDefault}
                                        </div>
                                    </div>
                                    <div className="p-3 bg-gray-50 rounded-lg">
                                        <div className="text-sm text-gray-500">Enforcement</div>
                                        <div className="font-medium">{selectedRule.enforcement || 'SOFT'}</div>
                                    </div>
                                </div>
                            </div>

                            {/* Expression */}
                            <div className="bg-white rounded-lg shadow p-6">
                                <h3 className="font-semibold text-gray-900 mb-3">Expression (DSL)</h3>
                                <pre className="bg-gray-50 p-4 rounded-lg text-sm overflow-x-auto">
                                    {JSON.stringify(selectedRule.expression, null, 2)}
                                </pre>
                            </div>

                            {/* Versions */}
                            <div className="bg-white rounded-lg shadow">
                                <div className="p-4 border-b">
                                    <h3 className="font-semibold text-gray-900">Version History</h3>
                                </div>
                                <div className="divide-y max-h-[300px] overflow-y-auto">
                                    {versions.map(version => (
                                        <div key={version.versionId} className="p-4 hover:bg-gray-50">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <GitBranch className="w-4 h-4 text-gray-400" />
                                                    <span className="font-medium">v{version.versionNumber}</span>
                                                    <span className={`px-2 py-0.5 text-xs rounded ${version.status === 'ACTIVE' ? 'bg-green-100 text-green-700' :
                                                            version.status === 'DRAFT' ? 'bg-yellow-100 text-yellow-700' :
                                                                'bg-gray-100 text-gray-500'
                                                        }`}>
                                                        {version.status}
                                                    </span>
                                                </div>
                                                {version.status === 'DRAFT' && (
                                                    <button
                                                        onClick={() => activateVersion(selectedRule.ruleId, version.versionId)}
                                                        className="px-2 py-1 text-xs bg-green-100 text-green-700 rounded hover:bg-green-200"
                                                    >
                                                        Activate
                                                    </button>
                                                )}
                                            </div>
                                            <div className="mt-1 text-sm text-gray-500">
                                                {version.notes} • by {version.author} • {formatDate(version.createdAt)}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="bg-white rounded-lg shadow p-12 text-center text-gray-500">
                            <Shield className="w-16 h-16 mx-auto mb-4 opacity-30" />
                            <p>Select a rule to view details</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Simulator Modal */}
            {showSimulator && selectedRule && (
                <RuleSimulator
                    rule={selectedRule}
                    onClose={() => setShowSimulator(false)}
                />
            )}

            {/* Editor Modal */}
            {showEditor && (
                <RuleEditor
                    rule={selectedRule}
                    onClose={() => { setShowEditor(false); fetchRules(); }}
                />
            )}
        </div>
    );
};

// Rule Simulator Component
const RuleSimulator = ({ rule, onClose }) => {
    const [context, setContext] = useState('');
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);

    const sampleContext = {
        planSnapshot: {
            vesselCalls: [
                { vesselId: "MV_PACIFIC_01", calls: [{ portCode: "HALDIA", callOrder: 1, dischargeTons: 32000 }] }
            ]
        },
        costDeltaPercent: 2.5,
        costDeltaInr: 60000
    };

    const runSimulation = async () => {
        try {
            setLoading(true);
            const contextPayload = context ? JSON.parse(context) : sampleContext;

            const res = await api.post(`/rules/${rule.ruleId}/simulate`, {
                contextType: 'SIMULATION',
                contextPayload
            });

            setResult(res.data);
        } catch (error) {
            console.error('Error simulating:', error);
            setResult({ error: error.response?.data?.error || error.message });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
                <div className="p-4 border-b flex items-center justify-between">
                    <h2 className="text-lg font-bold">Simulate Rule: {rule.name}</h2>
                    <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
                        <X className="w-5 h-5" />
                    </button>
                </div>
                <div className="p-6 space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            Context JSON (or leave empty for sample)
                        </label>
                        <textarea
                            value={context}
                            onChange={(e) => setContext(e.target.value)}
                            placeholder={JSON.stringify(sampleContext, null, 2)}
                            className="w-full h-48 px-3 py-2 border rounded-lg font-mono text-sm"
                        />
                    </div>

                    <button
                        onClick={runSimulation}
                        disabled={loading}
                        className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"
                    >
                        {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                        Run Simulation
                    </button>

                    {result && (
                        <div className={`p-4 rounded-lg ${result.error ? 'bg-red-50 border border-red-200' :
                                result.result?.matched ? 'bg-yellow-50 border border-yellow-200' :
                                    'bg-green-50 border border-green-200'
                            }`}>
                            <h3 className="font-semibold mb-2">
                                {result.error ? 'Error' : result.result?.matched ? '⚠️ Rule Matched (Violation)' : '✓ Rule Not Matched (OK)'}
                            </h3>
                            {result.error ? (
                                <p className="text-red-600">{result.error}</p>
                            ) : (
                                <div className="space-y-2">
                                    <div className="text-sm">
                                        <span className="text-gray-500">Duration:</span> {result.result?.durationMs}ms
                                    </div>
                                    <div className="text-sm">
                                        <span className="text-gray-500">Evidence:</span>
                                        <pre className="mt-1 bg-white p-2 rounded text-xs overflow-x-auto">
                                            {JSON.stringify(result.result?.evidence, null, 2)}
                                        </pre>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// Rule Editor Component (simplified)
const RuleEditor = ({ rule, onClose }) => {
    const [formData, setFormData] = useState({
        name: rule?.name || '',
        description: rule?.description || '',
        type: rule?.type || 'CUSTOM',
        scope: rule?.scope || 'GLOBAL',
        severityDefault: rule?.severityDefault || 'WARN',
        expression: JSON.stringify(rule?.expression || {}, null, 2)
    });
    const [saving, setSaving] = useState(false);

    const handleSave = async () => {
        try {
            setSaving(true);
            const data = {
                ...formData,
                expression: JSON.parse(formData.expression)
            };

            if (rule) {
                await api.put(`/rules/${rule.ruleId}`, data);
            } else {
                await api.post('/rules', data);
            }
            onClose();
        } catch (error) {
            console.error('Error saving rule:', error);
            alert('Error: ' + (error.response?.data?.error || error.message));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                <div className="p-4 border-b">
                    <h2 className="text-lg font-bold">{rule ? 'Edit Rule' : 'Create Rule'}</h2>
                </div>
                <div className="p-6 space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                        <input
                            type="text"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            className="w-full px-3 py-2 border rounded-lg"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                        <textarea
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            className="w-full px-3 py-2 border rounded-lg"
                            rows={2}
                        />
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                            <select
                                value={formData.type}
                                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                                className="w-full px-3 py-2 border rounded-lg"
                            >
                                {['SEQUENCE_RULE', 'OPERATIONAL_LIMIT', 'RESOURCE', 'RAIL_RESTRICTION', 'STORAGE', 'APPROVAL_TRIGGER', 'APPROVAL_POLICY', 'CUSTOM'].map(t => (
                                    <option key={t} value={t}>{t}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Scope</label>
                            <select
                                value={formData.scope}
                                onChange={(e) => setFormData({ ...formData, scope: e.target.value })}
                                className="w-full px-3 py-2 border rounded-lg"
                            >
                                {['GLOBAL', 'PLAN', 'PORT', 'VESSEL', 'PLANT', 'SCHEDULE'].map(s => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Severity</label>
                            <select
                                value={formData.severityDefault}
                                onChange={(e) => setFormData({ ...formData, severityDefault: e.target.value })}
                                className="w-full px-3 py-2 border rounded-lg"
                            >
                                {['INFO', 'WARN', 'CRITICAL', 'BLOCKER'].map(s => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Expression (JSON DSL)</label>
                        <textarea
                            value={formData.expression}
                            onChange={(e) => setFormData({ ...formData, expression: e.target.value })}
                            className="w-full px-3 py-2 border rounded-lg font-mono text-sm"
                            rows={8}
                        />
                    </div>
                    <div className="flex justify-end gap-3 pt-4">
                        <button onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-gray-50">
                            Cancel
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                        >
                            {saving ? 'Saving...' : 'Save Rule'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default BusinessRulesPage;
