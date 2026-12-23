/**
 * Alert Badge Component
 * Displays alert count badge in navigation with real-time updates
 */

import React, { useState, useEffect } from 'react';
import { Bell } from 'lucide-react';
import useAlertWebSocket from '../../hooks/useAlertWebSocket';
import api from '../../services/api';

const AlertBadge = ({ onClick }) => {
    const [count, setCount] = useState(0);
    const [pulse, setPulse] = useState(false);

    // Connect to WebSocket for real-time updates
    const { newAlert, connected } = useAlertWebSocket({
        onNewAlert: (alert) => {
            // Increment count and trigger pulse animation
            setCount(prev => prev + 1);
            setPulse(true);
            setTimeout(() => setPulse(false), 1000);

            // Show browser notification if permitted
            if (Notification.permission === 'granted') {
                new Notification(alert.title, {
                    body: alert.message,
                    icon: '/logo192.png',
                    badge: '/logo192.png'
                });
            }
        }
    });

    // Fetch initial count
    useEffect(() => {
        fetchAlertCount();
    }, []);

    const fetchAlertCount = async () => {
        try {
            const response = await api.get('/alerts/events/open', {
                params: { limit: 1 }
            });
            setCount(response.data.count || 0);
        } catch (error) {
            console.error('Error fetching alert count:', error);
        }
    };

    // Request notification permission on mount
    useEffect(() => {
        if (Notification.permission === 'default') {
            Notification.requestPermission();
        }
    }, []);

    return (
        <button
            onClick={onClick}
            className={`relative p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors ${pulse ? 'animate-pulse' : ''
                }`}
            title={`${count} open alerts${connected ? ' (live)' : ''}`}
        >
            <Bell size={20} className={connected ? 'text-blue-600' : ''} />
            {count > 0 && (
                <span className={`absolute top-0 right-0 inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white transform translate-x-1/2 -translate-y-1/2 rounded-full ${pulse ? 'bg-red-700 scale-110' : 'bg-red-600'
                    } transition-all duration-300`}>
                    {count > 99 ? '99+' : count}
                </span>
            )}
            {connected && (
                <span className="absolute bottom-0 right-0 w-2 h-2 bg-green-500 rounded-full border border-white"></span>
            )}
        </button>
    );
};

export default AlertBadge;
