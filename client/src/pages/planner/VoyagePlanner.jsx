/**
 * Voyage Planner - Plan vessel discharge sequences with Haldia validation
 * 
 * Demonstrates integration of SequenceValidationPanel
 */

import React, { useState, useEffect } from 'react';
import { Ship, Plus, Trash2, Save, AlertCircle } from 'lucide-react';
import SequenceValidationPanel from '../../components/planner/SequenceValidationPanel';
import { createPlan, updatePlan } from '../../services/apiCalls/sequenceRulesApi';
import { usePorts } from '../../hooks/usePorts';

const VoyagePlanner = () => {
    const { ports } = usePorts();
    const [vesselId, setVesselId] = useState('');
    const [vesselType, setVesselType] = useState('CAPE');
    const [laneCode, setLaneCode] = useState('AUS-IND');
    const [totalCargoTons, setTotalCargoTons] = useState(50000);
    const [vesselCalls, setVesselCalls] = useState([
        { portCode: '', callOrder: 1, dischargeTons: 0 }
    ]);
    const [overrideId, setOverrideId] = useState(null);
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState(null);
    const [saveSuccess, setSaveSuccess] = useState(false);

    // Indian ports for dropdown
    const indianPorts = [
        { code: 'PARADIP', name: 'Paradip' },
        { code: 'HALDIA', name: 'Haldia' },
        { code: 'GANGAVARAM', name: 'Gangavaram' },
        { code: 'VIZAG', name: 'Visakhapatnam' },
        { code: 'CHENNAI', name: 'Chennai' },
        { code: 'TUTICORIN', name: 'Tuticorin' },
        { code: 'KRISHNAPATNAM', name: 'Krishnapatnam' }
    ];

    const addPortCall = () => {
        setVesselCalls([
            ...vesselCalls,
            { portCode: '', callOrder: vesselCalls.length + 1, dischargeTons: 0 }
        ]);
    };

    const removePortCall = (index) => {
        const newCalls = vesselCalls.filter((_, i) => i !== index);
        // Renumber call orders
        newCalls.forEach((call, i) => {
            call.callOrder = i + 1;
        });
        setVesselCalls(newCalls);
    };

    const updatePortCall = (index, field, value) => {
        const newCalls = [...vesselCalls];
        newCalls[index][field] = field === 'dischargeTons' ? parseFloat(value) || 0 : value;
        setVesselCalls(newCalls);
    };

    const handleSavePlan = async () => {
        setSaving(true);
        setSaveError(null);
        setSaveSuccess(false);

        try {
            const planData = {
                vesselId,
                vesselType,
                laneCode,
                totalCargoTons,
                vesselCalls,
                overrideId
            };

            await createPlan(planData);
            setSaveSuccess(true);
            setTimeout(() => setSaveSuccess(false), 3000);
        } catch (error) {
            if (error.error === 'SEQUENCE_RULE_VIOLATION') {
                setSaveError({
                    type: 'VALIDATION',
                    message: 'Plan violates sequence rules. Please request override or modify the sequence.',
                    violations: error.hardViolations
                });
            } else {
                setSaveError({
                    type: 'ERROR',
                    message: error.message || 'Failed to save plan'
                });
            }
        } finally {
            setSaving(false);
        }
    };

    const totalDischarged = vesselCalls.reduce((sum, call) => sum + (call.dischargeTons || 0), 0);
    const remainingCargo = totalCargoTons - totalDischarged;

    return (
        <div className="max-w-7xl mx-auto p-6 space-y-6">
            {/* Header */}
            <div className="bg-white rounded-lg shadow p-6">
                <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                        <Ship className="w-8 h-8 text-blue-600" />
                        <div>
                            <h1 className="text-2xl font-bold text-gray-900">Voyage Planner</h1>
                            <p className="text-sm text-gray-600">Plan vessel discharge sequences with automatic validation</p>
                        </div>
                    </div>
                    <button
                        onClick={handleSavePlan}
                        disabled={saving || !vesselId || vesselCalls.some(c => !c.portCode)}
                        className="flex items-center space-x-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white px-6 py-2 rounded-lg transition-colors"
                    >
                        <Save className="w-4 h-4" />
                        <span>{saving ? 'Saving...' : 'Save Plan'}</span>
                    </button>
                </div>
            </div>

            {/* Save Success/Error Messages */}
            {saveSuccess && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <div className="flex items-center space-x-2 text-green-800">
                        <AlertCircle className="w-5 h-5" />
                        <span className="font-medium">Plan saved successfully!</span>
                    </div>
                </div>
            )}

            {saveError && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <div className="flex items-start space-x-2 text-red-800">
                        <AlertCircle className="w-5 h-5 mt-0.5" />
                        <div>
                            <p className="font-medium">{saveError.message}</p>
                            {saveError.violations && (
                                <ul className="mt-2 text-sm space-y-1">
                                    {saveError.violations.map((v, i) => (
                                        <li key={i}>• {v.message}</li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Column - Plan Details */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Vessel Details */}
                    <div className="bg-white rounded-lg shadow p-6">
                        <h2 className="text-lg font-semibold text-gray-900 mb-4">Vessel Details</h2>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Vessel ID *
                                </label>
                                <input
                                    type="text"
                                    value={vesselId}
                                    onChange={(e) => setVesselId(e.target.value)}
                                    placeholder="e.g., VESSEL-001"
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Vessel Type *
                                </label>
                                <select
                                    value={vesselType}
                                    onChange={(e) => setVesselType(e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                >
                                    <option value="CAPE">Capesize</option>
                                    <option value="PANAMAX">Panamax</option>
                                    <option value="HANDYMAX">Handymax</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Lane Code *
                                </label>
                                <select
                                    value={laneCode}
                                    onChange={(e) => setLaneCode(e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                >
                                    <option value="AUS-IND">Australia - India</option>
                                    <option value="IDN-IND">Indonesia - India</option>
                                    <option value="USA-IND">USA - India</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                    Total Cargo (MT) *
                                </label>
                                <input
                                    type="number"
                                    value={totalCargoTons}
                                    onChange={(e) => setTotalCargoTons(parseFloat(e.target.value) || 0)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Port Calls */}
                    <div className="bg-white rounded-lg shadow p-6">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-lg font-semibold text-gray-900">Discharge Sequence</h2>
                            <button
                                onClick={addPortCall}
                                className="flex items-center space-x-2 text-blue-600 hover:text-blue-700"
                            >
                                <Plus className="w-4 h-4" />
                                <span className="text-sm font-medium">Add Port</span>
                            </button>
                        </div>

                        <div className="space-y-3">
                            {vesselCalls.map((call, index) => (
                                <div key={index} className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                                    <div className="flex-shrink-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-semibold">
                                        {call.callOrder}
                                    </div>
                                    <div className="flex-1 grid grid-cols-2 gap-3">
                                        <select
                                            value={call.portCode}
                                            onChange={(e) => updatePortCall(index, 'portCode', e.target.value)}
                                            className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        >
                                            <option value="">Select port...</option>
                                            {indianPorts.map(port => (
                                                <option key={port.code} value={port.code}>
                                                    {port.name}
                                                </option>
                                            ))}
                                        </select>
                                        <div className="flex items-center space-x-2">
                                            <input
                                                type="number"
                                                value={call.dischargeTons || ''}
                                                onChange={(e) => updatePortCall(index, 'dischargeTons', e.target.value)}
                                                placeholder="Discharge (MT)"
                                                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                            />
                                            <span className="text-sm text-gray-600">MT</span>
                                        </div>
                                    </div>
                                    {vesselCalls.length > 1 && (
                                        <button
                                            onClick={() => removePortCall(index)}
                                            className="flex-shrink-0 text-red-600 hover:text-red-700"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            ))}
                        </div>

                        {/* Cargo Summary */}
                        <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-700">Total Cargo:</span>
                                <span className="font-semibold text-gray-900">{totalCargoTons.toLocaleString()} MT</span>
                            </div>
                            <div className="flex justify-between text-sm mt-1">
                                <span className="text-gray-700">Discharged:</span>
                                <span className="font-semibold text-gray-900">{totalDischarged.toLocaleString()} MT</span>
                            </div>
                            <div className="flex justify-between text-sm mt-1">
                                <span className="text-gray-700">Remaining:</span>
                                <span className={`font-semibold ${remainingCargo < 0 ? 'text-red-600' : 'text-gray-900'}`}>
                                    {remainingCargo.toLocaleString()} MT
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Column - Validation Panel */}
                <div className="lg:col-span-1">
                    <SequenceValidationPanel
                        vesselCalls={vesselCalls}
                        vesselType={vesselType}
                        laneCode={laneCode}
                        totalCargoTons={totalCargoTons}
                        vesselId={vesselId}
                        onOverrideRequested={(override) => {
                            setOverrideId(override._id);
                            alert('Override request submitted! You can now save the plan once approved.');
                        }}
                    />
                </div>
            </div>
        </div>
    );
};

export default VoyagePlanner;
