/**
 * Alert Notification Component
 * Real-time alert notifications with WebSocket
 */

import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { Bell, X, AlertTriangle, Info, AlertCircle } from 'lucide-react';

const AlertNotification = () => {
    const [alerts, setAlerts] = useState([]);
    const [socket, setSocket] = useState(null);
    const [isConnected, setIsConnected] = useState(false);

    useEffect(() => {
        // Initialize Socket.IO connection
        const newSocket = io(import.meta.env.VITE_API_URL || 'http://localhost:5000', {
            transports: ['websocket'],
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionAttempts: 5
        });

        newSocket.on('connect', () => {
            console.log('✓ Connected to alert notification service');
            setIsConnected(true);
        });

        newSocket.on('disconnect', () => {
            console.log('✗ Disconnected from alert notification service');
            setIsConnected(false);
        });

        newSocket.on('alert:notification', (notification) => {
            console.log('Received alert notification:', notification);
            addAlert(notification);
        });

        setSocket(newSocket);

        return () => {
            newSocket.close();
        };
    }, []);

    const addAlert = (notification) => {
        const newAlert = {
            id: notification.alert.eventId,
            ...notification.alert,
            eventType: notification.eventType,
            timestamp: notification.timestamp
        };

        setAlerts(prev => [newAlert, ...prev].slice(0, 5)); // Keep last 5 alerts

        // Auto-dismiss INFO alerts after 5 seconds
        if (newAlert.severity === 'INFO') {
            setTimeout(() => {
                dismissAlert(newAlert.id);
            }, 5000);
        }
    };

    const dismissAlert = (id) => {
        setAlerts(prev => prev.filter(alert => alert.id !== id));
    };

    const getSeverityIcon = (severity) => {
        switch (severity) {
            case 'CRITICAL':
                return <AlertCircle className="w-5 h-5" />;
            case 'WARN':
                return <AlertTriangle className="w-5 h-5" />;
            case 'INFO':
                return <Info className="w-5 h-5" />;
            default:
                return <Bell className="w-5 h-5" />;
        }
    };

    const getSeverityColor = (severity) => {
        switch (severity) {
            case 'CRITICAL':
                return 'bg-red-500 border-red-600';
            case 'WARN':
                return 'bg-yellow-500 border-yellow-600';
            case 'INFO':
                return 'bg-blue-500 border-blue-600';
            default:
                return 'bg-gray-500 border-gray-600';
        }
    };

    const getEventTypeLabel = (eventType) => {
        switch (eventType) {
            case 'new':
                return 'New Alert';
            case 'escalation':
                return 'Escalated';
            case 'resolved':
                return 'Resolved';
            default:
                return 'Alert';
        }
    };

    return (
        <div className="fixed top-4 right-4 z-50 space-y-2 max-w-md">
            {/* Connection Status Indicator - DISABLED */}
            {/* {!isConnected && (
                <div className="bg-gray-800 text-white px-4 py-2 rounded-lg shadow-lg flex items-center gap-2">
                    <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                    <span className="text-sm">Reconnecting to alert service...</span>
                </div>
            )} */}

            {/* Alert Notifications */}
            {alerts.map(alert => (
                <div
                    key={alert.id}
                    className={`${getSeverityColor(alert.severity)} text-white rounded-lg shadow-lg border-l-4 overflow-hidden animate-slide-in`}
                >
                    <div className="p-4">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 flex-1">
                                <div className="mt-0.5">
                                    {getSeverityIcon(alert.severity)}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-xs font-semibold uppercase tracking-wide">
                                            {getEventTypeLabel(alert.eventType)}
                                        </span>
                                        <span className="text-xs opacity-75">
                                            {new Date(alert.timestamp).toLocaleTimeString()}
                                        </span>
                                    </div>
                                    <h4 className="font-semibold text-sm mb-1 line-clamp-2">
                                        {alert.title}
                                    </h4>
                                    <p className="text-sm opacity-90 line-clamp-2">
                                        {alert.message}
                                    </p>
                                    {alert.count > 1 && (
                                        <div className="mt-2 text-xs opacity-75">
                                            Occurred {alert.count} times
                                        </div>
                                    )}
                                </div>
                            </div>
                            <button
                                onClick={() => dismissAlert(alert.id)}
                                className="text-white hover:bg-white/20 rounded p-1 transition-colors flex-shrink-0"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Progress bar for auto-dismiss */}
                    {alert.severity === 'INFO' && (
                        <div className="h-1 bg-white/20">
                            <div className="h-full bg-white/40 animate-progress"></div>
                        </div>
                    )}
                </div>
            ))}

            <style>{`
                @keyframes slide-in {
                    from {
                        transform: translateX(100%);
                        opacity: 0;
                    }
                    to {
                        transform: translateX(0);
                        opacity: 1;
                    }
                }

                @keyframes progress {
                    from {
                        width: 100%;
                    }
                    to {
                        width: 0%;
                    }
                }

                .animate-slide-in {
                    animation: slide-in 0.3s ease-out;
                }

                .animate-progress {
                    animation: progress 5s linear;
                }

                .line-clamp-2 {
                    display: -webkit-box;
                    -webkit-line-clamp: 2;
                    -webkit-box-orient: vertical;
                    overflow: hidden;
                }
            `}</style>
        </div>
    );
};

export default AlertNotification;
