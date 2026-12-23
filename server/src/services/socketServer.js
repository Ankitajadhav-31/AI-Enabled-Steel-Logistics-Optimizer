/**
 * Socket.IO Server for Real-time Progress Updates
 * 
 * Provides WebSocket communication for sensitivity analysis progress
 */

const { Server } = require('socket.io');
const logger = require('../config/logger');

let io = null;

/**
 * Initialize Socket.IO server
 * @param {http.Server} httpServer - HTTP server instance
 * @param {Object} opts - Options including corsOrigin
 */
function initSocket(httpServer, opts = {}) {
    if (io) return io;

    io = new Server(httpServer, {
        cors: {
            origin: opts.corsOrigin || '*',
            methods: ['GET', 'POST']
        }
    });

    io.on('connection', (socket) => {
        logger.info(`[socketServer] Client connected: ${socket.id}`);

        // Join sensitivity room for a specific set
        socket.on('sensitivity:join', ({ setId }) => {
            if (setId) {
                socket.join(`sensitivity:${setId}`);
                logger.debug(`[socketServer] ${socket.id} joined room sensitivity:${setId}`);
            }
        });

        // Leave sensitivity room
        socket.on('sensitivity:leave', ({ setId }) => {
            if (setId) {
                socket.leave(`sensitivity:${setId}`);
                logger.debug(`[socketServer] ${socket.id} left room sensitivity:${setId}`);
            }
        });

        // Join contingency room for a specific set
        socket.on('contingency:join', ({ setId }) => {
            if (setId) {
                socket.join(`contingency:${setId}`);
                logger.debug(`[socketServer] ${socket.id} joined room contingency:${setId}`);
            }
        });

        // Leave contingency room
        socket.on('contingency:leave', ({ setId }) => {
            if (setId) {
                socket.leave(`contingency:${setId}`);
                logger.debug(`[socketServer] ${socket.id} left room contingency:${setId}`);
            }
        });

        // Join planner alerts room
        socket.on('alerts:join', () => {
            socket.join('planner-alerts');
            logger.debug(`[socketServer] ${socket.id} joined planner-alerts room`);
        });

        // Join approval room by role
        socket.on('approval:join', ({ role }) => {
            if (role) {
                socket.join(`approval:role:${role}`);
                logger.debug(`[socketServer] ${socket.id} joined approval room for role ${role}`);
            }
        });

        // Join approval request room
        socket.on('approval:request:join', ({ requestId }) => {
            if (requestId) {
                socket.join(`approval:request:${requestId}`);
                logger.debug(`[socketServer] ${socket.id} joined approval request room ${requestId}`);
            }
        });

        // Join user-specific approval notifications
        socket.on('approval:user:join', ({ userId }) => {
            if (userId) {
                socket.join(`approval:user:${userId}`);
                logger.debug(`[socketServer] ${socket.id} joined user approval room ${userId}`);
            }
        });

        socket.on('disconnect', () => {
            logger.info(`[socketServer] Client disconnected: ${socket.id}`);
        });
    });

    logger.info('[socketServer] Socket.IO server initialized');
    return io;
}

/**
 * Emit progress event to a sensitivity set room
 * @param {string} setId - Scenario set ID
 * @param {Object} payload - Progress data
 */
function emitProgress(setId, payload) {
    if (!io) {
        logger.debug('[socketServer] Socket.IO not initialized, skipping emit');
        return;
    }

    // Emit to sensitivity room
    io.to(`sensitivity:${setId}`).emit('sensitivity:progress', {
        setId,
        timestamp: new Date().toISOString(),
        ...payload
    });

    // Also emit to contingency room if it's a contingency set
    if (setId.startsWith('CSET-')) {
        io.to(`contingency:${setId}`).emit('contingency:progress', {
            setId,
            timestamp: new Date().toISOString(),
            ...payload
        });
    }
}

/**
 * Emit contingency alert to all planners
 * @param {Object} alert - Alert data
 */
function emitContingencyAlert(alert) {
    if (!io) return;
    io.to('planner-alerts').emit('contingency:alert', {
        timestamp: new Date().toISOString(),
        ...alert
    });
}

/**
 * Emit to all connected clients
 */
function emitToAll(event, payload) {
    if (!io) return;
    io.emit(event, payload);
}

/**
 * Get Socket.IO instance
 */
function getIO() {
    return io;
}

module.exports = {
    initSocket,
    emitProgress,
    emitContingencyAlert,
    emitToAll,
    getIO
};
