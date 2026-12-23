/**
 * Socket.IO Server for Real-time Events
 */

let io = null;

const initializeSocket = (server) => {
    const socketIO = require('socket.io');
    io = socketIO(server, {
        cors: {
            origin: process.env.CLIENT_URL || 'http://localhost:3000',
            methods: ['GET', 'POST']
        }
    });

    io.on('connection', (socket) => {
        console.log('Client connected:', socket.id);

        // Join plan-specific room
        socket.on('join:plan', (planId) => {
            socket.join(`plan:${planId}`);
            console.log(`Socket ${socket.id} joined plan:${planId}`);
        });

        // Join role-specific room
        socket.on('join:role', (role) => {
            socket.join(`role:${role}`);
            console.log(`Socket ${socket.id} joined role:${role}`);
        });

        socket.on('disconnect', () => {
            console.log('Client disconnected:', socket.id);
        });
    });

    console.log('✅ Socket.IO initialized');
    return io;
};

const emitPlanEvent = (planId, payload) => {
    if (!io) {
        console.warn('Socket.IO not initialized');
        return;
    }

    io.to(`plan:${planId}`).emit('plan:lifecycle', payload);
    console.log(`Emitted plan:lifecycle to plan:${planId}`, payload);
};

const emitRoleEvent = (role, payload) => {
    if (!io) {
        console.warn('Socket.IO not initialized');
        return;
    }

    io.to(`role:${role}`).emit('role:notification', payload);
    console.log(`Emitted role:notification to role:${role}`, payload);
};

module.exports = {
    initializeSocket,
    emitPlanEvent,
    emitRoleEvent
};
