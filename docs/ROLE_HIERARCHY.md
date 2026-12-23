# Complete Role Hierarchy & Access Control

## 🎯 Role Structure (8 Roles)

### Level 100: Super Administrator
**Purpose:** Full system control and oversight

**Responsibilities:**
- User and role management
- Global system settings
- API keys and integrations
- Billing and subscriptions
- System logs and audit trails
- Can create Admin users

**Access:**
- Dashboard: `/admin/dashboard`
- All 31 permissions
- No restrictions on plants/ports

**UI Elements:**
- User Management
- Role Management
- System Settings
- API Configuration
- Audit Logs
- All admin features

---

### Level 50: Administrator
**Purpose:** Organization/Company administration

**Responsibilities:**
- Manage master data (ports, plants, rates)
- Create and manage planners
- Configure port-to-plant mappings
- Set quotas and thresholds
- Manage business rules
- Cannot create other Admins or Super Admins

**Access:**
- Dashboard: `/admin/dashboard`
- 25 permissions (excludes: role:manage, system:settings, api:keys)
- Can be restricted to specific plants/ports

**UI Elements:**
- Port Management
- Plant Management
- User Management (limited)
- Constraint Management
- Reports & Analytics

---

### Level 30: Senior Planner
**Purpose:** Lead planner with approval authority

**Responsibilities:**
- All planner duties
- Approve dispatch plans
- Override optimizer suggestions (with reason)
- Mentor junior planners
- Handle escalations

**Access:**
- Dashboard: `/planner/dashboard`
- 16 permissions (includes plan:approve, optimization:override)
- Can be restricted to specific plants/ports

**UI Elements:**
- All planner features
- Plan Approval Interface
- Override Request System
- Advanced Analytics

---

### Level 22: Port Planner (Sub-Role)
**Purpose:** Specialized in port operations

**Responsibilities:**
- Vessel scheduling and tracking
- Port capacity planning
- Berth allocation
- Discharge monitoring
- Port-specific optimizations

**Access:**
- Dashboard: `/planner/dashboard`
- 11 permissions (vessel-focused)
- Typically restricted to specific ports

**UI Elements:**
- Vessel Input & Tracking
- Port Utilization
- Berth Planning
- Discharge Monitoring

---

### Level 22: Rail Planner (Sub-Role)
**Purpose:** Specialized in railway operations

**Responsibilities:**
- Railway rake scheduling
- Rake dispatch coordination
- Rail route optimization
- Delivery tracking
- Rail capacity planning

**Access:**
- Dashboard: `/planner/dashboard`
- 9 permissions (rake-focused)
- Typically restricted to specific plants

**UI Elements:**
- Rake Scheduling
- Dispatch Management
- Rail Route Planning
- Delivery Tracking

---

### Level 20: Planner
**Purpose:** Day-to-day logistics planning

**Responsibilities:**
- View vessel ETA and status
- Create dispatch plans
- Schedule railway rakes
- Run optimizations
- Simulate what-if scenarios
- Request overrides (requires approval)

**Access:**
- Dashboard: `/planner/dashboard`
- 12 permissions
- Can be restricted to specific plants/ports

**UI Elements:**
- Vessel Tracking
- Plan Creation
- Optimization
- What-If Analysis
- Stock Management
- Reports

---

### Level 10: Operations Executive
**Purpose:** Operational monitoring and execution

**Responsibilities:**
- Monitor rake dispatch
- Mark rakes loaded/unloaded
- Accept delivery confirmations
- Update operational status
- Report issues

**Access:**
- Dashboard: `/planner/vessel-tracking`
- 7 permissions (view + update operations)
- Can be restricted to specific plants/ports

**UI Elements:**
- Vessel Tracking (read-only)
- Rake Status Updates
- Delivery Confirmation
- Operational Reports

---

### Level 5: Auditor
**Purpose:** Compliance and audit

**Responsibilities:**
- Access historical logs
- View all plans and reports
- Export audit data
- Compliance reporting
- No edit rights

**Access:**
- Dashboard: `/admin/reports`
- 9 permissions (all read-only + audit:export)
- No restrictions (can see all data)

**UI Elements:**
- Audit Log Viewer
- Historical Reports
- Compliance Dashboard
- Export Functions

---

## 📊 Permission Matrix

| Permission | Super Admin | Admin | Senior Planner | Planner | Port Planner | Rail Planner | Ops Exec | Auditor |
|-----------|-------------|-------|----------------|---------|--------------|--------------|----------|---------|
| **Vessels** |
| vessel:view | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| vessel:create | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| vessel:edit | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| vessel:delete | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Plans** |
| plan:view | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| plan:create | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| plan:edit | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ |
| plan:approve | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| plan:delete | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Optimization** |
| optimization:run | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ |
| optimization:view | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ❌ | ✅ |
| optimization:override | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Rakes** |
| rake:view | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| rake:schedule | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ❌ | ❌ |
| rake:dispatch | ✅ | ✅ | ✅ | ❌ | ❌ | ✅ | ✅ | ❌ |
| rake:update | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ |
| **Master Data** |
| master:view | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| master:edit | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| port:manage | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| plant:manage | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Users** |
| user:view | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| user:create | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| user:edit | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| user:delete | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| role:manage | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **System** |
| audit:view | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| audit:export | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| system:settings | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| api:keys | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Reports** |
| report:view | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| report:export | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ |

---

## 🔐 Access Control Examples

### Example 1: Multi-Plant Organization
```javascript
// Senior Planner for Eastern Region
{
  email: "senior.planner@company.com",
  role: "senior-planner",
  plantAccess: ["JSR", "RKL", "BSL"], // Jamshedpur, Rourkela, Bokaro
  portAccess: ["PARADIP", "HALDIA"]
}

// Port Planner for Vizag Port
{
  email: "port.planner@company.com",
  role: "port-planner",
  plantAccess: [], // All plants
  portAccess: ["VIZAG"] // Only Vizag port
}

// Rail Planner for Bhilai Plant
{
  email: "rail.planner@company.com",
  role: "rail-planner",
  plantAccess: ["BSP"], // Only Bhilai
  portAccess: [] // All ports
}
```

### Example 2: Role Progression
```
Entry Level → Ops Executive
  ↓ (6 months experience)
Port/Rail Planner (specialized)
  ↓ (1 year experience)
Planner (general)
  ↓ (2 years experience)
Senior Planner
  ↓ (promoted)
Admin
```

---

## 🎯 Use Cases

### Use Case 1: New Vessel Arrival
1. **Port Planner** - Schedules berth, monitors discharge
2. **Rail Planner** - Arranges rakes for transport
3. **Planner** - Creates dispatch plan
4. **Senior Planner** - Approves plan
5. **Ops Executive** - Executes and updates status
6. **Auditor** - Reviews compliance

### Use Case 2: Emergency Override
1. **Planner** - Requests override with reason
2. **Senior Planner** - Reviews and approves/rejects
3. **System** - Logs decision in audit trail
4. **Auditor** - Can review override history

### Use Case 3: New User Onboarding
1. **Admin** - Creates user account
2. **Admin** - Assigns appropriate role
3. **Admin** - Sets plant/port restrictions
4. **Super Admin** - Reviews and approves (if Admin role)

---

## 🚀 Commands

```bash
# Seed all roles (including sub-roles)
npm run seed:roles

# Assign roles to existing users
npm run assign:roles

# Create super admin
npm run create:superadmin

# Full setup
npm run setup:rbac
```

---

## 📝 Notes

- **Plant/Port Access**: Empty array = access to all
- **Role Hierarchy**: Higher level can do everything lower levels can
- **Sub-Roles**: Port Planner and Rail Planner are specialized versions of Planner
- **Audit Trail**: All actions are logged with user, timestamp, and reason
- **Security**: Super Admin role is hidden from non-super-admins in UI

