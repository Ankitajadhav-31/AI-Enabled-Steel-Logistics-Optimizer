/**
 * useAlertWebSocket Hook
 * React hook for real-time alert notifications
 */

import { useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';

const useAlertWebSocket = (options = {}) => {
    const [socket, setSocket] = useState(null);
    const [connected, setConnected] = useState(false);
    const [newAlert, setNewAlert] = useState(null);
    const [updatedAlert, setUpdatedAlert] = useState(null);
    const [resolvedAlert, setResolvedAlert] = useState(null);
    const [stats, setStats] = useState(null);

    useEffect(() => {
        // Connect to alerts namespace
        const socketUrl = process.env.REACT_APP_API_URL || 'http://localhost:5000';
        const alertSocket = io(`${socketUrl}/alerts`, {
            query: {
                userId: options.userId || 'anonymous'
            },
            transports: ['websocket', 'polling']
        });

        alertSocket.on('connect', () => {
            console.log('Alert WebSocket connected');
            setConnected(true);

            // Subscribe to filters if provided
            if (options.types || options.severities) {
                alertSocket.emit('subscribe', {
                    types: options.types,
                    severities: options.severities
                });
            }
        });

        alertSocket.on('disconnect', () => {
            console.log('Alert WebSocket disconnected');
            setConnected(false);
        });

        // Listen for new alerts
        alertSocket.on('alert:new', (alert) => {
            console.log('New alert received:', alert);
            setNewAlert(alert);

            // Call callback if provided
            if (options.onNewAlert) {
                options.onNewAlert(alert);
            }
        });

        // Listen for alert updates
        alertSocket.on('alert:updated', (alert) => {
            console.log('Alert updated:', alert);
            setUpdatedAlert(alert);

            if (options.onAlertUpdated) {
                options.onAlertUpdated(alert);
            }
        });

        // Listen for alert resolutions
        alertSocket.on('alert:resolved', (alert) => {
            console.log('Alert resolved:', alert);
            setResolvedAlert(alert);

            if (options.onAlertResolved) {
                options.onAlertResolved(alert);
            }
        });

        // Listen for stats updates
        alertSocket.on('stats:updated', (newStats) => {
            console.log('Stats updated:', newStats);
            setStats(newStats);

            if (options.onStatsUpdated) {
                options.onStatsUpdated(newStats);
            }
        });

        setSocket(alertSocket);

        // Cleanup on unmount
        return () => {
            alertSocket.disconnect();
        };
    }, [options.userId]);

    // Subscribe to additional filters
    const subscribe = useCallback((filters) => {
        if (socket && connected) {
            socket.emit('subscribe', filters);
        }
    }, [socket, connected]);

    // Unsubscribe from filters
    const unsubscribe = useCallback((filters) => {
        if (socket && connected) {
            socket.emit('unsubscribe', filters);
        }
    }, [socket, connected]);

    return {
        connected,
        newAlert,
        updatedAlert,
        resolvedAlert,
        stats,
        subscribe,
        unsubscribe
    };
};

export default useAlertWebSocket;
