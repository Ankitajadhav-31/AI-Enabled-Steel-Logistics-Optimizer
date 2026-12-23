# Plan Lifecycle Management

## Overview

The Plan Lifecycle system manages dispatch plans through a multi-step workflow from draft creation to archival, with built-in versioning, approval workflows, and audit trails.

## Lifecycle States

```
DRAFT → SIMULATED → SUBMITTED → APPROVED → ACTIVE → COMPLETED → ARCHIVED
```

### State Descriptions

| State | Description | Allowed Roles | Requires Approval |
|-------|-------------|---------------|-------------------|
| **DRAFT** | Plan is being drafted and can be edited | Planner, Manager, Admin | No |
| **SIMULATED** | Plan has been simulated with cost breakdown | Planner, Manager, Admin | No |
| **SUBMITTED** | Plan submitted for approval | Planner, Manager, Admin | Yes (1 Manager) |
| **APPROVED** | Plan approved and ready for activation | Manager, Executive, Admin | No |
| **ACTIVE** | Plan is currently active and executing | Manager, Executive, Admin | No |
| **COMPLETED** | Plan execution completed | Executive, Admin | No |
| **ARCHIVED** | Plan archived for historical reference | Admin | No |

## State Machine Diagram

```
┌─────────┐
│  DRAFT  │◄──────────────┐
└────┬────┘               │
     │                    │
     ▼                    │
┌───────────┐             │
│ SIMULATED │             │
└─────┬─────┘             │
      │                   │
      ▼                   │
┌───────────┐             │
│ SUBMITTED │─────────────┤
└─────┬─────┘             │
      │                   │
      ▼                   │
┌──────────┐              │
│ APPROVED │              │
└────┬─────┘              │
     │                    │
     ▼                    │
┌─────────┐               │
│ ACTIVE  │               │
└────┬────┘               │
     │                    │
     ▼                    │
┌───────────┐             │
│ COMPLETED │             │
└─────┬─────┘             │
      │                   │
      ▼                   │
┌──────────┐              │
│ ARCHIVED │◄─────────────┘
└──────────┘
```

## API Usage

### 1. Create Draft Plan

```bash
curl -X POST http://localhost:5000/api/plans \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "February Coal Dispatch",
    "planSnapshot": {
      "vesselCalls": [
        {
          "vesselId": "MV_PACIFIC_01",
          "eta": "2025-02-15T18:00:00Z",
          "calls": [
            { "portCode": "PARADIP", "dischargeTons": 30000 },
            { "portCode": "HALDIA", "dischargeTons": 23000 }
          ]
        }
      ],
      "rakeRequirements": [
        { "portCode": "PARADIP", "requiredRakes": 6 },
        { "portCode": "HALDIA", "requiredRakes": 4 }
      ]
    },
    "tags": ["monthly", "coal"],
    "coverage": {
      "plants": ["JAMSHEDPUR_PLANT"],
      "ports": ["PARADIP", "HALDIA"]
    }
  }'
```

**Response:**
```json
{
  "success": true,
  "data": {
    "plan": {
      "planId": "PLAN-1707648000-abc123",
      "name": "February Coal Dispatch",
      "status": "DRAFT",
      "currentVersionId": "PLAN-1707648000-abc123-v1"
    },
    "version": {
      "versionId": "PLAN-1707648000-abc123-v1",
      "versionNumber": 1,
      "statusLabel": "DRAFT"
    }
  }
}
```

### 2. Simulate Plan

```bash
curl -X POST http://localhost:5000/api/plans/PLAN-ID/versions/VERSION-ID/simulate \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Response:**
```json
{
  "success": true,
  "data": {
    "version": { ... },
    "costBreakdown": {
      "totalCostInr": 56920000,
      "components": {
        "oceanFreightInr": 30300000,
        "portHandlingInr": 7400000,
        "railwayFreightInr": 12200000,
        "demurrageInr": 5400000,
        "storageInr": 1300000
      }
    },
    "runRef": "RUN-1707648123-xyz789"
  }
}
```

### 3. Submit for Approval

```bash
curl -X POST http://localhost:5000/api/plans/PLAN-ID/versions/VERSION-ID/submit \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### 4. Activate Plan (Manager)

```bash
curl -X POST http://localhost:5000/api/plans/PLAN-ID/versions/VERSION-ID/activate \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "activeFrom": "2025-02-15T00:00:00Z"
  }'
```

### 5. Complete Plan

```bash
curl -X POST http://localhost:5000/api/plans/PLAN-ID/versions/VERSION-ID/complete \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "summary": "All vessels discharged successfully. No demurrage incurred."
  }'
```

### 6. Archive Plan

```bash
curl -X POST http://localhost:5000/api/plans/PLAN-ID/versions/VERSION-ID/archive \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### 7. Get Plan History

```bash
curl -X GET http://localhost:5000/api/plans/PLAN-ID/history \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## Lock Handling

Plans can be locked during editing to prevent concurrent modifications.

### Acquire Lock

```bash
curl -X POST http://localhost:5000/api/plans/PLAN-ID/lock \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "ttlSeconds": 300,
    "metadata": {
      "sessionId": "session-123"
    }
  }'
```

### Release Lock

```bash
curl -X DELETE http://localhost:5000/api/plans/PLAN-ID/lock \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Lock Conflict Resolution

If a user attempts to acquire a lock held by another user:

```json
{
  "success": false,
  "error": "Plan locked by user u_planner_002 until 2025-02-15T10:30:00Z"
}
```

**Admin Override:** Admins can force-release locks through the UI.

## Policy Enforcement

Before submission, plans are validated against business rules:

- **Sequential Discharge Constraint**: Haldia must be visited after Paradip
- **Max Port Calls**: Vessels limited to configured max calls
- **Rake Availability**: Sufficient rakes must be available at discharge ports
- **Draft Restrictions**: Vessel draft must match port hydrography

### Policy Violation Handling

- **Blocking Violations**: Prevent submission, require plan modification
- **Warning Violations**: Allow submission with escalation to higher authority
- **Auto-Suggestions**: System proposes alternatives using contingency service

## Escalation Policy

When policy violations occur:

1. **Level 1 (Warning)**: Planner can submit with justification
2. **Level 2 (Blocking)**: Requires Manager override
3. **Level 3 (Critical)**: Requires Executive approval

## Metrics & Observability

### Prometheus Metrics

- `plan_versions_created_total{status}` - Counter of versions created
- `plan_transitions_total{from,to,forced}` - Counter of state transitions
- `plan_simulation_duration_seconds` - Histogram of simulation times
- `plan_activation_latency_seconds` - Time from APPROVED to ACTIVE
- `plan_edit_lock_acquired_total{planId}` - Lock acquisition counter

### Structured Logs

All transitions generate structured JSON logs:

```json
{
  "level": "info",
  "message": "Plan simulated",
  "planId": "PLAN-1707648000-abc123",
  "versionId": "PLAN-1707648000-abc123-v2",
  "actor": "u_planner_001",
  "runRef": "RUN-1707648123-xyz789",
  "timestamp": "2025-02-15T10:15:30Z"
}
```

## Versioning

Each plan modification creates a new immutable version:

- **Version Number**: Auto-incremented (v1, v2, v3...)
- **Snapshot**: Complete plan state at that point in time
- **Cost Breakdown**: Simulation results (if simulated)
- **Run References**: Links to optimizer runs
- **Author**: User who created the version

### Version Comparison

UI provides diff view to compare versions:
- Vessel call changes
- Rake requirement changes
- Cost deltas
- ETA shifts

## Notifications

Automatic notifications sent on key transitions:

| Event | Recipients | Channel |
|-------|-----------|---------|
| SUBMITTED | Approvers | Email + In-App |
| APPROVED | Submitter + Planners | Email + In-App |
| ACTIVATED | All Stakeholders | Email + Webhook |
| COMPLETED | Executives | Email |
| ARCHIVED | Admins | In-App |

## Retention & Archival

- **Active Plans**: Retained indefinitely
- **Completed Plans**: Retained for 2 years
- **Archived Plans**: Moved to S3 after 90 days (configurable)
- **Lifecycle Logs**: Retained for 7 years (compliance)

## Testing

Run the seed script to populate sample data:

```bash
node server/src/seed/seedPlanLifecycle.js
```

This creates:
- 3 sample plans (DRAFT, ACTIVE, COMPLETED)
- Multiple versions per plan
- Lifecycle event logs
- Sample approval requests

## Troubleshooting

### Lock Not Released

If a lock is stuck:

```bash
# Admin can force-release via API
curl -X POST http://localhost:5000/api/plans/PLAN-ID/force-unlock \
  -H "Authorization: Bearer ADMIN_TOKEN"
```

### Simulation Timeout

If simulation takes too long:
- Check optimizer service health
- Review plan complexity (vessel count, port calls)
- Check Redis connectivity

### Approval Not Triggering

Verify:
1. ApprovalRequest created in database
2. Webhook endpoint configured
3. approvalService callback registered

## Best Practices

1. **Always Simulate Before Submit**: Catch cost issues early
2. **Use Meaningful Version Notes**: Aid future audits
3. **Lock Plans During Editing**: Prevent conflicts
4. **Review Policy Violations**: Don't ignore warnings
5. **Complete Plans Promptly**: Keep status accurate
6. **Archive Old Plans**: Maintain system performance

## Support

For issues or questions:
- Check logs: `server/logs/plan-lifecycle.log`
- Review metrics: `http://localhost:9090/metrics`
- Contact: logistics-support@company.com
