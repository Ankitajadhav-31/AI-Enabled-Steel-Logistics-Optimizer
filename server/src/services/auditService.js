/**
 * Audit Service
 * Centralized service for creating audit logs
 */

const AuditLog = require('../models/AuditLog');
const { v4: uuidv4 } = require('uuid');

class AuditService {
    /**
     * Create an audit log entry
     */
    static async log({
        actorUserId,
        actorRole,
        actionType,
        targetType,
        targetId,
        details = {},
        ip = '0.0.0.0',
        userAgent = 'unknown',
        sessionId = null,
        metadata = {}
    }) {
        try {
            const auditLog = new AuditLog({
                auditId: `AUDIT-${Date.now()}-${uuidv4().slice(0, 8)}`,
                actorUserId,
                actorRole,
                actionType,
                targetType,
                targetId,
                timestamp: new Date(),
                details,
                ip,
                userAgent,
                sessionId,
                metadata
            });

            await auditLog.save();
            return auditLog;
        } catch (error) {
            console.error('Error creating audit log:', error);
            // Don't throw - audit failures shouldn't break the main operation
            return null;
        }
    }

    /**
     * Log plan creation
     */
    static async logPlanCreation(userId, userRole, planId, planDetails, req) {
        return this.log({
            actorUserId: userId,
            actorRole: userRole,
            actionType: 'CREATE_PLAN',
            targetType: 'Plan',
            targetId: planId,
            details: planDetails,
            ip: req?.ip || '0.0.0.0',
            userAgent: req?.get('user-agent') || 'unknown'
        });
    }

    /**
     * Log plan modification
     */
    static async logPlanModification(userId, userRole, planId, changes, req) {
        return this.log({
            actorUserId: userId,
            actorRole: userRole,
            actionType: 'MODIFY_PLAN',
            targetType: 'Plan',
            targetId: planId,
            details: { changes },
            ip: req?.ip || '0.0.0.0',
            userAgent: req?.get('user-agent') || 'unknown'
        });
    }

    /**
     * Log approval action
     */
    static async logApproval(userId, userRole, planId, approved, comments, req) {
        return this.log({
            actorUserId: userId,
            actorRole: userRole,
            actionType: approved ? 'APPROVE_PLAN' : 'REJECT_PLAN',
            targetType: 'Plan',
            targetId: planId,
            details: { approved, comments },
            ip: req?.ip || '0.0.0.0',
            userAgent: req?.get('user-agent') || 'unknown'
        });
    }

    /**
     * Log optimizer run
     */
    static async logOptimizerRun(userId, userRole, runId, runDetails, req) {
        return this.log({
            actorUserId: userId,
            actorRole: userRole,
            actionType: 'RUN_OPTIMIZER',
            targetType: 'CostRun',
            targetId: runId,
            details: runDetails,
            ip: req?.ip || '0.0.0.0',
            userAgent: req?.get('user-agent') || 'unknown'
        });
    }

    /**
     * Log contingency application
     */
    static async logContingency(userId, userRole, planId, contingencyDetails, req) {
        return this.log({
            actorUserId: userId,
            actorRole: userRole,
            actionType: 'APPLY_CONTINGENCY',
            targetType: 'Plan',
            targetId: planId,
            details: contingencyDetails,
            ip: req?.ip || '0.0.0.0',
            userAgent: req?.get('user-agent') || 'unknown'
        });
    }

    /**
     * Log export action
     */
    static async logExport(userId, userRole, exportType, targetId, exportDetails, req) {
        const actionTypeMap = {
            pdf: 'EXPORT_PDF',
            csv: 'EXPORT_CSV',
            json: 'EXPORT_JSON'
        };

        return this.log({
            actorUserId: userId,
            actorRole: userRole,
            actionType: actionTypeMap[exportType] || 'EXPORT_JSON',
            targetType: 'Export',
            targetId,
            details: exportDetails,
            ip: req?.ip || '0.0.0.0',
            userAgent: req?.get('user-agent') || 'unknown'
        });
    }

    /**
     * Log reconciliation
     */
    static async logReconciliation(userId, userRole, recordId, reconciliationDetails, req) {
        return this.log({
            actorUserId: userId,
            actorRole: userRole,
            actionType: 'RECONCILE_RUN',
            targetType: 'PlannedActualRecord',
            targetId: recordId,
            details: reconciliationDetails,
            ip: req?.ip || '0.0.0.0',
            userAgent: req?.get('user-agent') || 'unknown'
        });
    }

    /**
     * Log master data edit
     */
    static async logMasterDataEdit(userId, userRole, dataType, dataId, changes, req) {
        return this.log({
            actorUserId: userId,
            actorRole: userRole,
            actionType: 'EDIT_MASTER_DATA',
            targetType: 'MasterData',
            targetId: `${dataType}:${dataId}`,
            details: { dataType, changes },
            ip: req?.ip || '0.0.0.0',
            userAgent: req?.get('user-agent') || 'unknown'
        });
    }

    /**
     * Log policy override
     */
    static async logPolicyOverride(userId, userRole, policyId, overrideDetails, req) {
        return this.log({
            actorUserId: userId,
            actorRole: userRole,
            actionType: 'OVERRIDE_POLICY',
            targetType: 'Policy',
            targetId: policyId,
            details: overrideDetails,
            ip: req?.ip || '0.0.0.0',
            userAgent: req?.get('user-agent') || 'unknown'
        });
    }

    /**
     * Log user login
     */
    static async logLogin(userId, userRole, req) {
        return this.log({
            actorUserId: userId,
            actorRole: userRole,
            actionType: 'LOGIN',
            targetType: 'User',
            targetId: userId,
            details: { loginTime: new Date() },
            ip: req?.ip || '0.0.0.0',
            userAgent: req?.get('user-agent') || 'unknown'
        });
    }

    /**
     * Log user logout
     */
    static async logLogout(userId, userRole, req) {
        return this.log({
            actorUserId: userId,
            actorRole: userRole,
            actionType: 'LOGOUT',
            targetType: 'User',
            targetId: userId,
            details: { logoutTime: new Date() },
            ip: req?.ip || '0.0.0.0',
            userAgent: req?.get('user-agent') || 'unknown'
        });
    }
}

module.exports = AuditService;
