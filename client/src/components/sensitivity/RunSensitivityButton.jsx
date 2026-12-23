import React, { useEffect, useState } from 'react';
import { Play, RefreshCw, CheckCircle, XCircle, Clock, TrendingUp } from 'lucide-react';
import api from '../../services/api';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || window.location.origin;

const RunSensitivityButton = ({ setId, onComplete }) => {
    const [running, setRunning] = useState(false);
    const [progress, setProgress] = useState({ total: 0, completed: 0, failed: 0 });
    const [phase, setPhase] = useState(null);
    const [socket, setSocket] = useState(null);
    const [lastEvent, setLastEvent] = useState(null);
    const [topK, setTopK] = useState(10);
    const [fastMode, setFastMode] = useState(true);
    const [useRealOptimizer, setUseRealOptimizer] = useState(true);

    useEffect(() => {
        if (!setId) return;

        const s = io(SOCKET_URL);
        setSocket(s);

        s.on('connect', () => {
            console.log('Socket connected:', s.id);
            s.emit('sensitivity:join', { setId });
        });

        s.on('sensitivity:progress', (payload) => {
            if (payload.setId !== setId) return;

            setLastEvent(payload);

            switch (payload.type) {
                case 'started':
                    setProgress({ total: payload.total, completed: 0, failed: 0 });
                    setPhase('starting');
                    break;

                case 'phaseA:started':
                    setPhase('fast-estimate');
                    break;

                case 'phaseA:item_done':
                    setProgress(prev => ({
                        ...prev,
                        completed: prev.completed + (payload.status === 'complete' ? 1 : 0),
                        failed: prev.failed + (payload.status === 'failed' ? 1 : 0)
                    }));
                    break;

                case 'phaseB:started':
                    setPhase('full-optimization');
                    setProgress(prev => ({ ...prev, completed: 0, failed: 0 }));
                    break;

                case 'phaseB:item_done':
                    setProgress(prev => ({
                        ...prev,
                        completed: prev.completed + (payload.status === 'complete' ? 1 : 0),
                        failed: prev.failed + (payload.status === 'failed' ? 1 : 0)
                    }));
                    break;

                case 'complete':
                    setRunning(false);
                    setPhase('complete');
                    setProgress({
                        total: payload.total,
                        completed: payload.completed,
                        failed: payload.failed
                    });
                    toast.success(`Sensitivity analysis complete: ${payload.completed}/${payload.total} scenarios`);
                    if (onComplete) onComplete(payload);
                    break;
                default:
                    break;
            }
        });

        s.on('disconnect', () => {
            console.log('Socket disconnected');
        });

        return () => {
            s.emit('sensitivity:leave', { setId });
            s.disconnect();
        };
    }, [setId, onComplete]);

    const startRun = async () => {
        if (!setId) {
            toast.error('No scenario set selected');
            return;
        }

        setRunning(true);
        setProgress({ total: 0, completed: 0, failed: 0 });
        setPhase('starting');
        setLastEvent(null);

        try {
            await api.post(`/sensitivity/sets/${setId}/run`, {
                concurrency: 4,
                fastMode,
                topKForFullRun: topK,
                useRealOptimizer
            });

            toast.success('Sensitivity analysis started');
        } catch (e) {
            console.error('Failed to start run:', e);
            setRunning(false);
            setPhase(null);
            toast.error(e.response?.data?.error || 'Failed to start analysis');
        }
    };

    const getPhaseIcon = () => {
        switch (phase) {
            case 'starting':
            case 'fast-estimate':
            case 'full-optimization':
                return <RefreshCw className="w-4 h-4 animate-spin" />;
            case 'complete':
                return <CheckCircle className="w-4 h-4 text-green-600" />;
            default:
                return <Play className="w-4 h-4" />;
        }
    };

    const getPhaseLabel = () => {
        switch (phase) {
            case 'starting': return 'Starting...';
            case 'fast-estimate': return 'Fast Estimates';
            case 'full-optimization': return 'Full Optimization';
            case 'complete': return 'Complete';
            default: return 'Ready';
        }
    };

    const progressPercentage = progress.total > 0
        ? Math.round(((progress.completed + progress.failed) / progress.total) * 100)
        : 0;

    return (
        <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-purple-600" />
                    Run Sensitivity Analysis
                </h3>
                {running && (
                    <span className="text-sm text-gray-500">
                        {getPhaseLabel()}
                    </span>
                )}
            </div>

            {/* Configuration */}
            <div className="grid grid-cols-3 gap-3 mb-4">
                <div>
                    <label className="block text-xs text-gray-500 mb-1">Top-K for Full Run</label>
                    <input
                        type="number"
                        value={topK}
                        onChange={(e) => setTopK(Number(e.target.value) || 10)}
                        disabled={running}
                        className="w-full p-2 border border-gray-300 rounded text-sm"
                        min="1"
                        max="50"
                    />
                </div>
                <div>
                    <label className="block text-xs text-gray-500 mb-1">Fast Mode</label>
                    <select
                        value={fastMode.toString()}
                        onChange={(e) => setFastMode(e.target.value === 'true')}
                        disabled={running}
                        className="w-full p-2 border border-gray-300 rounded text-sm"
                    >
                        <option value="true">Two-Phase</option>
                        <option value="false">Full Only</option>
                    </select>
                </div>
                <div>
                    <label className="block text-xs text-gray-500 mb-1">Optimizer</label>
                    <select
                        value={useRealOptimizer.toString()}
                        onChange={(e) => setUseRealOptimizer(e.target.value === 'true')}
                        disabled={running}
                        className="w-full p-2 border border-gray-300 rounded text-sm"
                    >
                        <option value="true">Real</option>
                        <option value="false">Mock</option>
                    </select>
                </div>
            </div>

            {/* Run Button */}
            <button
                onClick={startRun}
                disabled={running || !setId}
                className={`w-full py-2 px-4 rounded-lg font-medium flex items-center justify-center gap-2 ${running
                        ? 'bg-gray-100 text-gray-500 cursor-not-allowed'
                        : 'bg-purple-600 text-white hover:bg-purple-700'
                    }`}
            >
                {getPhaseIcon()}
                {running ? 'Running...' : 'Start Analysis'}
            </button>

            {/* Progress */}
            {running && progress.total > 0 && (
                <div className="mt-4">
                    <div className="flex justify-between text-sm text-gray-600 mb-2">
                        <span>Progress</span>
                        <span>{progress.completed + progress.failed}/{progress.total} ({progressPercentage}%)</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                            className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${progressPercentage}%` }}
                        />
                    </div>
                    <div className="flex justify-between text-xs text-gray-500 mt-1">
                        <span className="text-green-600">✓ {progress.completed} completed</span>
                        {progress.failed > 0 && (
                            <span className="text-red-600">✗ {progress.failed} failed</span>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default RunSensitivityButton;
