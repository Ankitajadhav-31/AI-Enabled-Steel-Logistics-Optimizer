module.exports = {
  ROLES: {
    ADMIN: 'admin',
    PLANNER: 'planner',
    VIEWER: 'viewer',
  },
  
  VESSEL_STATUS: {
    SAILING: 'sailing',
    BERTHED: 'berthed',
    DELAYED: 'delayed',
    ARRIVED: 'arrived',
  },
  
  VESSEL_TYPES: {
    BULK: 'bulk',
    CONTAINER: 'container',
    TANKER: 'tanker',
  },
  
  ALERT_TYPES: {
    DELAY: 'delay',
    DEMURRAGE: 'demurrage',
    STOCK: 'stock',
    CONGESTION: 'congestion',
    WEATHER: 'weather',
  },
  
  ALERT_SEVERITY: {
    INFO: 'info',
    WARNING: 'warning',
    CRITICAL: 'critical',
  },
  
  OPTIMIZATION_STATUS: {
    PENDING: 'pending',
    RUNNING: 'running',
    COMPLETED: 'completed',
    FAILED: 'failed',
  },
};
