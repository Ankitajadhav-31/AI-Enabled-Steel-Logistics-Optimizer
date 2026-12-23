# Steel Logistics RBAC Setup Instructions

## ✅ What's Been Implemented

### 1. Core Models
- ✅ `server/src/models/Role.js` - Role model with permissions
- ✅ `server/src/models/User.js` - Enhanced user model with RBAC
- ✅ `server/src/models/AuditLog.js` - Audit logging model

### 2. Middleware
- ✅ `server/src/middleware/auth.js` - Complete auth & permission middleware
  - `requireAuth` - JWT authentication
  - `requirePermission` - Single permission check
  - `requireAnyPermission` - Multiple permission check
  - `requirePlantAccess` - Plant-level ABAC
  - `requirePortAccess` - Port-level ABAC

### 3. Seed Scripts
- ✅ `server/src/scripts/seedRoles.js` - Seed default roles
- ✅ `server/src/scripts/createSuperAdmin.js` - Create super admin user

### 4. Auth Routes (New)
- ✅ `server/src/routes/authRoutes.js` - Complete auth endpoints with RBAC

### 5. Package Scripts
- ✅ Added npm scripts for seeding

## 🚀 Quick Start Guide

### Step 1: Install Dependencies
```bash
cd server
npm install
```

### Step 2: Environment Variables
Create/update `.env` file:
```env
# Database
MONGODB_URI=mongodb://localhost:27017/steel-logistics

# JWT
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_SECRET=your-refresh-token-secret-change-this
REFRESH_TOKEN_EXPIRES_IN=7d

# Security
BCRYPT_ROUNDS=10
MAX_LOGIN_ATTEMPTS=5
LOCK_TIME=7200000

# Server
PORT=5000
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000
```

### Step 3: Seed Roles
```bash
npm run seed:roles
```

Expected output:
```
Connected to MongoDB
Cleared existing roles
✅ Created 6 default roles:
   - Super Administrator (super-admin): 21 permissions
   - Administrator (admin): 18 permissions
   - Senior Planner (senior-planner): 14 permissions
   - Planner (planner): 11 permissions
   - Operations Executive (ops-executive): 7 permissions
   - Auditor (auditor): 10 permissions

✅ Role seeding completed successfully!
```

### Step 4: Create Super Admin
```bash
npm run create:superadmin
```

Follow the prompts:
```
=== Create Super Administrator ===

Email: admin@steellogistics.com
Password (min 6 characters): ******
First Name: System
Last Name: Administrator

✅ Super Administrator created successfully!
   Email: admin@steellogistics.com
   Name: System Administrator
   Role: super-admin
   ID: 507f1f77bcf86cd799439011

🔐 You can now login with these credentials.
```

### Step 5: Start Server
```bash
npm run dev
```

## 📝 Testing the Auth System

### 1. Login
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@steellogistics.com",
    "password": "your-password"
  }'
```

Response:
```json
{
  "message": "Login successful",
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "507f1f77bcf86cd799439011",
    "email": "admin@steellogistics.com",
    "firstName": "System",
    "lastName": "Administrator",
    "fullName": "System Administrator",
    "role": "super-admin",
    "roles": [...],
    "plantAccess": [],
    "portAccess": []
  }
}
```

### 2. Get Current User
```bash
curl -X GET http://localhost:5000/api/auth/me \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### 3. Refresh Token
```bash
curl -X POST http://localhost:5000/api/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "YOUR_REFRESH_TOKEN"
  }'
```

### 4. Logout
```bash
curl -X POST http://localhost:5000/api/auth/logout \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "refreshToken": "YOUR_REFRESH_TOKEN"
  }'
```

## 🔐 Using RBAC in Routes

### Example: Protected Route with Permission Check
```javascript
const express = require('express');
const router = express.Router();
const { requireAuth, requirePermission, requirePlantAccess } = require('../middleware/auth');

// Only authenticated users
router.get('/vessels', requireAuth, async (req, res) => {
  // req.user is available
  const vessels = await Vessel.find();
  res.json(vessels);
});

// Requires specific permission
router.post('/vessels', 
  requireAuth, 
  requirePermission('vessel:create'), 
  async (req, res) => {
    const vessel = await Vessel.create(req.body);
    res.json(vessel);
  }
);

// Requires plant access (ABAC)
router.post('/plans', 
  requireAuth, 
  requirePermission('plan:create'),
  requirePlantAccess('plantId'), // checks req.body.plantId
  async (req, res) => {
    const plan = await Plan.create({
      ...req.body,
      createdBy: req.userId
    });
    res.json(plan);
  }
);
```

### Example: Multiple Permission Check
```javascript
const { requireAnyPermission } = require('../middleware/auth');

// User needs ANY of these permissions
router.get('/reports', 
  requireAuth,
  requireAnyPermission(['report:view', 'audit:view']),
  async (req, res) => {
    // ...
  }
);
```

## 👥 Creating Additional Users

### Via API (requires super-admin or admin)
```bash
curl -X POST http://localhost:5000/api/users \
  -H "Authorization: Bearer ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "planner@steellogistics.com",
    "password": "secure123",
    "firstName": "John",
    "lastName": "Doe",
    "role": "planner",
    "plantAccess": ["JSR", "RKL"],
    "portAccess": ["PARADIP", "VIZAG"]
  }'
```

## 🔍 Audit Logging

All authentication and authorization events are automatically logged:

```javascript
// Query audit logs
const logs = await AuditLog.find({
  userId: userId,
  action: 'login.success',
  createdAt: { $gte: new Date('2024-01-01') }
}).sort({ createdAt: -1 });
```

## 🛡️ Security Features

### 1. Account Locking
- After 5 failed login attempts, account is locked for 2 hours
- Automatic unlock after lock period expires
- Admin can manually unlock accounts

### 2. Token Management
- Access tokens expire in 15 minutes
- Refresh tokens expire in 7 days
- Maximum 5 active refresh tokens per user
- All tokens invalidated on password reset

### 3. Password Security
- Minimum 6 characters (configurable)
- Bcrypt hashing with 10 rounds
- Password not returned in API responses

### 4. Audit Trail
- All login attempts logged
- Permission denials logged
- Critical actions logged with before/after state

## 📊 Default Roles & Permissions

### Super Admin (Level 100)
- All 21 permissions
- No plant/port restrictions
- Can manage all users and roles

### Admin (Level 50)
- 18 permissions
- Cannot manage roles or system settings
- Can manage users and master data

### Senior Planner (Level 30)
- 14 permissions
- Can approve plans and override optimizer
- Can be restricted to specific plants

### Planner (Level 20)
- 11 permissions
- Can create plans and run optimizations
- Typically restricted to specific plants

### Ops Executive (Level 10)
- 7 permissions
- Can update rake status and deliveries
- Read-only for most data

### Auditor (Level 5)
- 10 permissions
- Read-only access
- Can view and export audit logs

## 🔄 Migration from Old Auth System

If you have existing users:

```javascript
// Migration script example
const User = require('./models/User');
const Role = require('./models/Role');

async function migrateUsers() {
  const plannerRole = await Role.findOne({ name: 'planner' });
  const adminRole = await Role.findOne({ name: 'admin' });
  
  // Update all users to use new role system
  await User.updateMany(
    { role: 'planner', roles: { $exists: false } },
    { $set: { roles: [plannerRole._id] } }
  );
  
  await User.updateMany(
    { role: 'admin', roles: { $exists: false } },
    { $set: { roles: [adminRole._id] } }
  );
}
```

## 🐛 Troubleshooting

### Issue: "JWT_SECRET is not defined"
**Solution:** Add JWT_SECRET to your .env file

### Issue: "Cannot find module './middleware/auth'"
**Solution:** Ensure the middleware file exists at `server/src/middleware/auth.js`

### Issue: "User not found" after seeding
**Solution:** Check MongoDB connection and verify user was created:
```bash
mongo
use steel-logistics
db.users.find()
```

### Issue: "Forbidden: Insufficient permissions"
**Solution:** Check user's roles and permissions:
```javascript
const user = await User.findById(userId).populate('roles');
console.log(user.roles[0].permissions);
```

## 📚 Next Steps

1. ✅ Seed roles and create super admin
2. ⏳ Update existing routes to use new auth middleware
3. ⏳ Build admin UI for user management
4. ⏳ Build role management UI
5. ⏳ Implement approval workflows
6. ⏳ Add email notifications
7. ⏳ Write tests
8. ⏳ Deploy to staging

## 📞 Support

For issues or questions:
1. Check the audit logs for detailed error information
2. Review the RBAC_IMPLEMENTATION_STATUS.md document
3. Check server logs for authentication errors

