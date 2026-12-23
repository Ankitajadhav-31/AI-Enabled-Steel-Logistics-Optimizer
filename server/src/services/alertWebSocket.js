/**
 * Alert WebSocket Service
 * Real-time alert notifications via Socket.io
 */

class AlertWebSocketService {
    constructor() {
        this.io = null;
        this.connectedClients = new Map();
    }

    /**
     * Initialize WebSocket service
     */
    initialize(io) {
        this.io = io;

        // Create alerts namespace
        const alertsNamespace = io.of('/alerts');

        alertsNamespace.on('connection', (socket) => {
            console.log(`Alert client connected: ${socket.id}`);

            // Store client info
            this.connectedClients.set(socket.id, {
                socketId: socket.id,
                userId: socket.handshake.query.userId || 'anonymous',
                connectedAt: new Date()
            });

            // Subscribe to specific alert types
            socket.on('subscribe', (data) => {
                const { types, severities } = data;
                if (types) {
                    types.forEach(type => socket.join(`type:${type}`));
                }
                if (severities) {
                    severities.forEach(severity => socket.join(`severity:${severity}`));
                }
                console.log(`Client ${socket.id} subscribed to filters`);
            });

            // Unsubscribe from alert types
            socket.on('unsubscribe', (data) => {
                const { types, severities } = data;
                if (types) {
                    types.forEach(type => socket.leave(`type:${type}`));
                }
                if (severities) {
                    severities.forEach(severity => socket.leave(`severity:${severity}`));
                }
            });

            // Handle disconnect
            socket.on('disconnect', () => {
                console.log(`Alert client disconnected: ${socket.id}`);
                this.connectedClients.delete(socket.id);
            });
        });

        console.log('✓ Alert WebSocket service initialized');
    }

    /**
     * Broadcast new alert to all connected clients
     */
    broadcastNewAlert(alert) {
        if (!this.io) return;

        const alertsNamespace = this.io.of('/alerts');

        // Broadcast to all clients
        alertsNamespace.emit('alert:new', alert);

        // Broadcast to type-specific rooms
        alertsNamespace.to(`type:${alert.type}`).emit('alert:new', alert);

        // Broadcast to severity-specific rooms
        alertsNamespace.to(`severity:${alert.severity}`).emit('alert:new', alert);

        console.log(`Broadcasted new alert: ${alert.eventId} (${alert.type}/${alert.severity})`);
    }

    /**
     * Broadcast alert update
     */
    broadcastAlertUpdate(alert) {
        if (!this.io) return;

        const alertsNamespace = this.io.of('/alerts');
        alertsNamespace.emit('alert:updated', alert);

        console.log(`Broadcasted alert update: ${alert.eventId}`);
    }

    /**
     * Broadcast alert resolution
     */
    broadcastAlertResolved(alert) {
        if (!this.io) return;

        const alertsNamespace = this.io.of('/alerts');
        alertsNamespace.emit('alert:resolved', alert);

        console.log(`Broadcasted alert resolution: ${alert.eventId}`);
    }

    /**
     * Broadcast alert statistics update
     */
    broadcastStatsUpdate(stats) {
        if (!this.io) return;

        const alertsNamespace = this.io.of('/alerts');
        alertsNamespace.emit('stats:updated', stats);
    }

    /**
     * Get connected clients count
     */
    getConnectedClientsCount() {
        return this.connectedClients.size;
    }

    /**
     * Get connected clients info
     */
    getConnectedClients() {
        return Array.from(this.connectedClients.values());
    }
}

module.exports = new AlertWebSocketService();
