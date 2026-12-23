import React, { useState } from 'react';
import api from '../../services/api';

export default function SimulateButton({ planId, versionId, onSimulated }) {
    const [simulating, setSimulating] = useState(false);
    const [progress, setProgress] = useState(0);

    const handleSimulate = async () => {
        try {
            setSimulating(true);
            setProgress(10);

            // Simulate progress
            const progressInterval = setInterval(() => {
                setProgress((prev) => Math.min(prev + 10, 90));
            }, 300);

            const response = await api.post(`/plans/${planId}/versions/${versionId}/simulate`);

            clearInterval(progressInterval);
            setProgress(100);

            setTimeout(() => {
                setSimulating(false);
                setProgress(0);
                if (onSimulated) onSimulated(response.data.data);
            }, 500);
        } catch (error) {
            console.error('Simulation failed:', error);
            alert(`Simulation failed: ${error.response?.data?.error || error.message}`);
            setSimulating(false);
            setProgress(0);
        }
    };

    return (
        <div className="relative">
            <button
                onClick={handleSimulate}
                disabled={simulating}
                className={`px-6 py-2 rounded font-medium ${simulating
                        ? 'bg-gray-400 cursor-not-allowed'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
            >
                {simulating ? 'Simulating...' : 'Run Simulation'}
            </button>

            {simulating && (
                <div className="mt-2">
                    <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${progress}%` }}
                        ></div>
                    </div>
                    <p className="text-xs text-gray-600 mt-1">{progress}% complete</p>
                </div>
            )}
        </div>
    );
}
