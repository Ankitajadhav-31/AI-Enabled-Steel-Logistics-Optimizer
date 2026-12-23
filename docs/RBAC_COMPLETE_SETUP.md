# Complete RBAC Setup Guide

## Step 1: Seed Roles (Run this first!)

Open a terminal in the `server` directory and run:

```bash
npm run seed:roles
```

This will create 6 roles with their permissions:

### 1. Super Admin
**Level:** 100  
**Permissions:** ALL (21 permissions)
- Full system control
- User/role management
- Global settings
- API keys
- System logs

**Permissions:**
- vessel:*, plan:*, optimization:*, rake:*
- master:*, port:manage, plant:manage
- user:*, role:manage
- audit:*, system:settings, api:keys
- report:*

### 2. Admin (Organization Admin)
**Level:** 50  
**Permissions:** 18 permissions
- Manage master data (ports, plants, rates)
- Create and manage planners
- Configure port→plant mappings
- Set quotas

**Permissions:**
- vessel:view, vessel:create, vessel:edit
- plan:view, plan:create, plan:edit, plan:approve
- optimization:run, optimization:view, optimization:override
- rake:view, rake:schedule, rake:dispatch, rake:update
- master:view, master:edit, port:manage, plant:manage
- user:view, user:create, user:edit
- audit:view, audit:export
- report:view, report:export

### 3. Senior Planner
**Level:** 30  
**Permissions:** 14 permissions
- All planner permissions
- Can approve plans
- Can override optimizer

**Permissions:**
- vessel:view, vessel:create, vessel:edit
- plan:view, plan:create, plan:edit, plan:approve
- optimization:run, optimization:view, optimization:override
- rake:view, rake:schedule, rake:dispatch
- master:view
- report:view, report:export

### 4. Planner (Logistics Planner)
**Level:** 20  
**Permissions:** 11 permissions
- Day-to-day planning
- View vessel ETA
- Create disp