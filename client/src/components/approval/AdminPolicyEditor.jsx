import React, { useState, useEffect } from 'react';
import {
    Shield, Plus, Trash2, Save, X, AlertTriangle,
    CheckCircle, ChevronDown, ChevronUp, Edit2
} from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';

const OPERATORS = [
    { value: '==', label: 'equals (==)' },
    { value: '!=', label: 'not equals (!=)' },
    { value: '>', label: 'greater than (>)' },
    { value: '<', label: 'less than (<)' },
    { value: '>=', label: 'greater or equal (>=)' },
    { value: '<=', label: 'less or equal (<=)' },
    { value: 'contains', label: 'contains' },
    { value: 'in', label: 'in list' }
];

const RULE_TYPES = [
    { value: 'ALLOW', label: 'Allow', color: 'bg-green-100 text-green-700' },
    { value: 'ESCALATE', label: 'Escalate', color: 'bg-yellow-100 text-yellow-700' },
    { value: 'REQUIRE_SUPER', label: 'Require Super Admin', color: 'bg-orange-100 text-orange-700' },
    { value: 'VIOLATION', label: 'Violation', color: 'bg-red-100 text-red-700' },
    { value: 'REJECT', label: 'Auto Reject', color: 'bg-red-100 text-red-700' }
];

const COMMON_FIELDS = [
    { value: 'costDeltaPercent', label: 'Cost Delta %' },
    { value: 'costDeltaInr', label: 'Cost Delta (INR)' },
    { value: 'containsHaldia', label: 'Contains Haldia' },
    { value: 'haldiaOrder', label: 'Haldia Call Order' },
    { value: 'divertToUnapprovedPort', label: 'Divert to Unapproved Port' },
    { value: 'totalVesselCalls', label: 'Total Vessel Calls' },
    { value: 'totalRakes', label: 'Total Rakes' }
];

const ROLES = ['MANAGER', 'SENIOR_PLANNER', 'PORT_OPS', 'SUPER_ADMIN', 'ADMIN'];

const AdminPolicyEditor = () => {
    const [policies, setPolicies] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editingPolicy, setEditingPolicy] = useState(null);
    const [expandedPolicy, setExpandedPolicy] = useState(null);
    const [showNewPolicy, setShowNewPolicy] = useState(false);

    useEffect(() => {
        fetchPolicies();
    }, []);

    const fetchPolicies = async () => {
        setLoading(true);
        try {
            const response = await api.get('/approval/policies?activeOnly=false');
            if (response.data.success) {
                setPolicies(response.data.policies);
            }
        } catch (err) {
            toast.error('Failed to load policies');
        } finally {
            setLoading(false);
        }
    };

    const savePolicy = async (policy) => {
        try {
            await api.post('/approval/policies', policy);
            toast.success('Policy saved successfully');
            fetchPolicies();
            setEditingPolicy(null);
            setShowNewPolicy(false);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to save policy');
        }
    };

    const togglePolicyActive = async (policy) => {
        try {
            await api.post('/approval/policies', {
                ...policy,
                active: !policy.active
            });
            toast.success(`Policy ${policy.active ? 'deactivated' : 'activated'}`);
            fetchPolicies();
        } catch (err) {
            toast.error('Failed to update policy');
        }
    };

    const createEmptyPolicy = () => ({
        policyId: `POL-${Date.now()}`,
        name: 'New Policy',
        active: true,
        rules: [{
            name: 'New Rule',
            expression: { lhs: 'costDeltaPercent', op: '>', rhs: 0 },
            type: 'ALLOW',
            description: '',
            requiredApprovals: [{ role: 'MANAGER', count: 1 }],
            escalationRole: null
        }]
    });

    const createEmptyRule = () => ({
        name: 'New Rule',
        expression: { lhs: 'costDeltaPercent', op: '>', rhs: 0 },
        type: 'ALLOW',
        description: '',
        requiredApprovals: [{ role: 'MANAGER', count: 1 }],
        escalationRole: null
    });

    return (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
            {/* Header */}
            <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Shield className="w-6 h-6 text-indigo-600" />
                    <h2 className="text-lg font-semibold text-gray-900">Approval Policies</h2>
                </div>
                <button
                    onClick={() => {
                        setEditingPolicy(createEmptyPolicy());
                        setShowNewPolicy(true);
                    }}
                    className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-2"
                >
                    <Plus className="w-4 h-4" />
                    New Policy
                </button>
            </div>

            {/* Policy List */}
            <div className="divide-y divide-gray-100">
                {loading ? (
                    <div className="p-8 text-center text-gray-500">Loading policies...</div>
                ) : policies.length === 0 ? (
                    <div className="p-8 text-center text-gray-500">
                        <Shield className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                        <p>No policies defined</p>
                    </div>
                ) : (
                    policies.map((policy) => (
                        <div key={policy.policyId} className="p-4">
                            <div
                                className="flex items-center justify-between cursor-pointer"
                                onClick={() => setExpandedPolicy(expandedPolicy === policy.policyId ? null : policy.policyId)}
                            >
                                <div className="flex items-center gap-3">
                                    <span className={`w-3 h-3 rounded-full ${policy.active ? 'bg-green-500' : 'bg-gray-300'}`} />
                                    <div>
                                        <p className="font-medium text-gray-900">{policy.name}</p>
                                        <p className="text-sm text-gray-500">{policy.policyId} • {policy.rules?.length || 0} rules</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            togglePolicyActive(policy);
                                        }}
                                        className={`px-3 py-1 rounded text-sm ${policy.active
                                                ? 'bg-green-100 text-green-700 hover:bg-green-200'
                                                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                            }`}
                                    >
                                        {policy.active ? 'Active' : 'Inactive'}
                                    </button>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setEditingPolicy(policy);
                                        }}
                                        className="p-2 hover:bg-gray-100 rounded"
                                    >
                                        <Edit2 className="w-4 h-4 text-gray-600" />
                                    </button>
                                    {expandedPolicy === policy.policyId ? (
                                        <ChevronUp className="w-5 h-5 text-gray-400" />
                                    ) : (
                                        <ChevronDown className="w-5 h-5 text-gray-400" />
                                    )}
                                </div>
                            </div>

                            {/* Expanded Rules */}
                            {expandedPolicy === policy.policyId && (
                                <div className="mt-4 space-y-3">
                                    {policy.rules?.map((rule, idx) => (
                                        <div key={idx} className="bg-gray-50 rounded-lg p-3">
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="font-medium text-gray-900">{rule.name}</span>
                                                <span className={`px-2 py-0.5 rounded text-xs font-medium ${RULE_TYPES.find(t => t.value === rule.type)?.color || 'bg-gray-100'
                                                    }`}>
                                                    {rule.type}
                                                </span>
                                            </div>
                                            <p className="text-sm text-gray-600 mb-2">{rule.description}</p>
                                            <div className="flex items-center gap-4 text-xs text-gray-500">
                                                <span>
                                                    Condition: {rule.expression?.lhs} {rule.expression?.op} {rule.expression?.rhs}
                                                </span>
                                                <span>
                                                    Approvals: {rule.requiredApprovals?.map(a => `${a.role}(${a.count})`).join(', ')}
                                                </span>
                                                {rule.escalationRole && (
                                                    <span>Escalate to: {rule.escalationRole}</span>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>

            {/* Edit Modal */}
            {(editingPolicy || showNewPolicy) && (
                <PolicyEditModal
                    policy={editingPolicy}
                    onSave={savePolicy}
                    onClose={() => {
                        setEditingPolicy(null);
                        setShowNewPolicy(false);
                    }}
                />
            )}
        </div>
    );
};

// Policy Edit Modal Component
const PolicyEditModal = ({ policy, onSave, onClose }) => {
    const [formData, setFormData] = useState(policy || {});

    const updateRule = (index, field, value) => {
        const newRules = [...(formData.rules || [])];
        if (field.includes('.')) {
            const [parent, child] = field.split('.');
            newRules[index] = {
                ...newRules[index],
                [parent]: { ...newRules[index][parent], [child]: value }
            };
        } else {
            newRules[index] = { ...newRules[index], [field]: value };
        }
        setFormData({ ...formData, rules: newRules });
    };

    const addRule = () => {
        setFormData({
            ...formData,
            rules: [...(formData.rules || []), {
                name: 'New Rule',
                expression: { lhs: 'costDeltaPercent', op: '>', rhs: 0 },
                type: 'ALLOW',
                description: '',
                requiredApprovals: [{ role: 'MANAGER', count: 1 }]
            }]
        });
    };

    const removeRule = (index) => {
        const newRules = formData.rules.filter((_, i) => i !== index);
        setFormData({ ...formData, rules: newRules });
    };

    const addApproval = (ruleIndex) => {
        const newRules = [...formData.rules];
        newRules[ruleIndex].requiredApprovals = [
            ...(newRules[ruleIndex].requiredApprovals || []),
            { role: 'MANAGER', count: 1 }
        ];
        setFormData({ ...formData, rules: newRules });
    };

    const updateApproval = (ruleIndex, approvalIndex, field, value) => {
        const newRules = [...formData.rules];
        newRules[ruleIndex].requiredApprovals[approvalIndex][field] = value;
        setFormData({ ...formData, rules: newRules });
    };

    const removeApproval = (ruleIndex, approvalIndex) => {
        const newRules = [...formData.rules];
        newRules[ruleIndex].requiredApprovals = newRules[ruleIndex].requiredApprovals.filter((_, i) => i !== approvalIndex);
        setFormData({ ...formData, rules: newRules });
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden">
                <div className="bg-indigo-600 p-4 text-white flex items-center justify-between">
                    <h2 className="text-lg font-semibold">
                        {policy?.policyId ? 'Edit Policy' : 'New Policy'}
                    </h2>
                    <button onClick={onClose} className="p-2 hover:bg-white/20 rounded">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-6 overflow-y-auto max-h-[calc(90vh-140px)]">
                    {/* Policy Info */}
                    <div className="grid grid-cols-2 gap-4 mb-6">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Policy ID</label>
                            <input
                                type="text"
                                value={formData.policyId || ''}
                                onChange={(e) => setFormData({ ...formData, policyId: e.target.value })}
                                className="w-full p-2 border border-gray-300 rounded-lg"
                                placeholder="POL-EXAMPLE"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                            <input
                                type="text"
                                value={formData.name || ''}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                className="w-full p-2 border border-gray-300 rounded-lg"
                                placeholder="Policy Name"
                            />
                        </div>
                    </div>

                    {/* Rules */}
                    <div className="mb-4 flex items-center justify-between">
                        <h3 className="font-medium text-gray-900">Rules</h3>
                        <button
                            onClick={addRule}
                            className="px-3 py-1 text-sm bg-indigo-100 text-indigo-700 rounded hover:bg-indigo-200 flex items-center gap-1"
                        >
                            <Plus className="w-4 h-4" />
                            Add Rule
                        </button>
                    </div>

                    <div className="space-y-4">
                        {(formData.rules || []).map((rule, ruleIdx) => (
                            <div key={ruleIdx} className="border border-gray-200 rounded-lg p-4">
                                <div className="flex items-center justify-between mb-3">
                                    <input
                                        type="text"
                                        value={rule.name || ''}
                                        onChange={(e) => updateRule(ruleIdx, 'name', e.target.value)}
                                        className="font-medium text-gray-900 border-b border-transparent hover:border-gray-300 focus:border-indigo-500 outline-none"
                                        placeholder="Rule Name"
                                    />
                                    <button
                                        onClick={() => removeRule(ruleIdx)}
                                        className="p-1 text-red-500 hover:bg-red-50 rounded"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>

                                {/* Expression */}
                                <div className="grid grid-cols-4 gap-2 mb-3">
                                    <select
                                        value={rule.expression?.lhs || ''}
                                        onChange={(e) => updateRule(ruleIdx, 'expression.lhs', e.target.value)}
                                        className="p-2 border border-gray-300 rounded text-sm"
                                    >
                                        {COMMON_FIELDS.map(f => (
                                            <option key={f.value} value={f.value}>{f.label}</option>
                                        ))}
                                    </select>
                                    <select
                                        value={rule.expression?.op || ''}
                                        onChange={(e) => updateRule(ruleIdx, 'expression.op', e.target.value)}
                                        className="p-2 border border-gray-300 rounded text-sm"
                                    >
                                        {OPERATORS.map(o => (
                                            <option key={o.value} value={o.value}>{o.label}</option>
                                        ))}
                                    </select>
                                    <input
                                        type="text"
                                        value={rule.expression?.rhs ?? ''}
                                        onChange={(e) => updateRule(ruleIdx, 'expression.rhs',
                                            isNaN(e.target.value) ? e.target.value : Number(e.target.value)
                                        )}
                                        className="p-2 border border-gray-300 rounded text-sm"
                                        placeholder="Value"
                                    />
                                    <select
                                        value={rule.type || 'ALLOW'}
                                        onChange={(e) => updateRule(ruleIdx, 'type', e.target.value)}
                                        className="p-2 border border-gray-300 rounded text-sm"
                                    >
                                        {RULE_TYPES.map(t => (
                                            <option key={t.value} value={t.value}>{t.label}</option>
                                        ))}
                                    </select>
                                </div>

                                {/* Description */}
                                <input
                                    type="text"
                                    value={rule.description || ''}
                                    onChange={(e) => updateRule(ruleIdx, 'description', e.target.value)}
                                    className="w-full p-2 border border-gray-300 rounded text-sm mb-3"
                                    placeholder="Rule description..."
                                />

                                {/* Required Approvals */}
                                <div className="mb-2">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-sm text-gray-600">Required Approvals</span>
                                        <button
                                            onClick={() => addApproval(ruleIdx)}
                                            className="text-xs text-indigo-600 hover:text-indigo-700"
                                        >
                                            + Add
                                        </button>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {(rule.requiredApprovals || []).map((approval, appIdx) => (
                                            <div key={appIdx} className="flex items-center gap-1 bg-gray-100 rounded px-2 py-1">
                                                <select
                                                    value={approval.role}
                                                    onChange={(e) => updateApproval(ruleIdx, appIdx, 'role', e.target.value)}
                                                    className="text-sm bg-transparent border-none outline-none"
                                                >
                                                    {ROLES.map(r => (
                                                        <option key={r} value={r}>{r}</option>
                                                    ))}
                                                </select>
                                                <input
                                                    type="number"
                                                    value={approval.count}
                                                    onChange={(e) => updateApproval(ruleIdx, appIdx, 'count', parseInt(e.target.value) || 1)}
                                                    className="w-12 text-sm bg-transparent border-none outline-none text-center"
                                                    min="1"
                                                />
                                                <button
                                                    onClick={() => removeApproval(ruleIdx, appIdx)}
                                                    className="text-gray-400 hover:text-red-500"
                                                >
                                                    <X className="w-3 h-3" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Escalation Role */}
                                <div className="flex items-center gap-2">
                                    <span className="text-sm text-gray-600">Escalate to:</span>
                                    <select
                                        value={rule.escalationRole || ''}
                                        onChange={(e) => updateRule(ruleIdx, 'escalationRole', e.target.value || null)}
                                        className="p-1 border border-gray-300 rounded text-sm"
                                    >
                                        <option value="">None</option>
                                        {ROLES.map(r => (
                                            <option key={r} value={r}>{r}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Footer */}
                <div className="border-t border-gray-200 p-4 flex justify-end gap-3">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={() => onSave(formData)}
                        className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-2"
                    >
                        <Save className="w-4 h-4" />
                        Save Policy
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AdminPolicyEditor;
