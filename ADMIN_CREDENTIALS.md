# 🔐 Admin Credentials & User Creation Guide

## ✅ Super Admin Created Successfully

### Super Admin Login Credentials
```
Email: admin@steellogistics.com
Password: Admin@123
Role: Super Administrator
Dashboard: /admin/dashboard
Status: Active (No approval needed)
```

**Permissions:** Full system access - All 31+ permissions
**Access:** Can approve users, manage roles, configure system, view all data

---

## 📋 How to Create Additional Admin Users

### Method 1: Using the Script (Recommended)

1. **Edit the script:**
   ```bash
   Open: server/src/scripts/createAdminUser.js
   ```

2. **Modify the ADMIN_DATA object:**
   ```javascript
   const ADMIN_DATA = {
       email: 'youradmin@steellogistics.com',
       password: 'YourPassword@123',
       firstName: 'Your',
       lastName: 'Name',
       role: 'admin', // or 'super-admin'
   };
   ```

3. **Run the script:**
   ```bash
   node server/src/scripts/createAdminUser.js
   ```

### Method 2: Using MongoDB Directly

```javascript
// Connect to MongoDB and run:
db.users.insertOne({
    email: "newadmin@steellogistics.com",
    password: "$2a$10$hashedPasswordHere", // Use bcrypt to hash
    firstName: "New",
    lastName: "Admin",
    role: "admin",
    roles: [ObjectId("roleIdHere")],
    isActive: true,
    plantAccess: [],
    portAccess: [],
    createdAt: new Date(),
    updatedAt: new Date()
})
```

---

## 👥 Sample Admin Users (Create as Needed)

### Organization Admin
```
Email: orgadmin@steellogistics.com
Password: OrgAdmin@123
Role: admin
Dashboard: /admin/org-dashboard
```

### Auditor
```
Email: auditor@steellogistics.com
Password: Auditor@123
Role: auditor
Dashboard: /admin/logs
```

---

## 🔄 Approve Pending User Registrations

Once logged in as Super Admin:

1. Navigate to: `/admin/users/approval`
2. Review pending registrations
3. Click "Review" on any pending user
4. Verify:
   - Role matches user's function
   - Organization/Plant/Port is correct
   - User has legitimate access requirements
5. Click "Approve & Activate" or "Reject"

---

## 🎯 Admin Capabilities

### Super Admin Can:
- ✅ Approve/Reject user registrations
- ✅ Create, edit, delete users
- ✅ Manage roles and permissions
- ✅ View audit logs
- ✅ Configure system settings
- ✅ Manage master data (ports, plants, constraints)
- ✅ Access all dashboards and features
- ✅ Generate reports
- ✅ Manage API keys and billing

### Organization Admin Can:
- ✅ Manage users within organization
- ✅ View reports and analytics
- ✅ Configure constraints
- ✅ Manage ports and plants
- ✅ View audit logs (limited)
- ❌ Cannot manage roles
- ❌ Cannot approve registrations (Super Admin only)

---

## 🔒 Security Best Practices

1. **Change Default Password:**
   - Login with default credentials
   - Go to `/admin/settings`
   - Update password immediately

2. **Use Strong Passwords:**
   - Minimum 8 characters
   - Include uppercase, lowercase, numbers, special characters
   - Example: `MyStr0ng!Pass2024`

3. **Limit Super Admin Accounts:**
   - Create only 1-2 Super Admin accounts
   - Use Organization Admin for day-to-day operations

4. **Regular Audits:**
   - Review audit logs at `/admin/logs`
   - Monitor user activities
   - Check for suspicious access patterns

5. **Role-Based Access:**
   - Assign minimum required permissions
   - Use specific roles (Port Ops, Rail Controller, etc.)
   - Avoid giving admin access unnecessarily

---

## 📝 User Approval Workflow

### Step 1: User Registers
- User fills registration form
- Selects appropriate role
- Submits registration
- Sees: "Your account is pending approval"

### Step 2: Admin Reviews
- Admin logs in
- Goes to `/admin/users/approval`
- Reviews user details:
  - Name, Email, Mobile
  - Organization
  - Requested Role
  - Plant/Port access

### Step 3: Admin Decides
- **Approve:** User account activated, can login
- **Reject:** Registration deleted, user must re-register

### Step 4: User Notified
- User receives notification (email/system)
- User can now login
- Redirected to role-specific dashboard

---

## 🛠️ Troubleshooting

### Issue: Can't Login as Admin
**Solution:**
1. Verify email: `admin@steellogistics.com`
2. Verify password: `Admin@123`
3. Check if user exists in database
4. Verify `isActive: true`

### Issue: User Registration Not Showing in Approval
**Solution:**
1. Check if user registered successfully
2. Verify `isActive: false` in database
3. Refresh the approval page
4. Check browser console for errors

### Issue: Forgot Admin Password
**Solution:**
1. Run password reset script (create if needed)
2. Or update directly in MongoDB:
   ```javascript
   // Hash new password first using bcrypt
   db.users.updateOne(
       { email: "admin@steellogistics.com" },
       { $set: { password: "newHashedPassword" } }
   )
   ```

---

## 📞 Support

For issues with admin account creation or user approval:
1. Check MongoDB connection
2. Verify all roles exist in database
3. Check server logs for errors
4. Review audit logs for access issues

---

## ⚠️ Important Notes

- **Super Admin credentials are sensitive** - Store securely
- **Change default passwords** immediately after first login
- **Backup database** before making bulk user changes
- **Test approval workflow** with sample registrations
- **Monitor audit logs** regularly for security

---

## 🎉 Quick Start

1. **Login as Super Admin:**
   - Go to: `http://localhost:3000/login`
   - Email: `admin@steellogistics.com`
   - Password: `Admin@123`

2. **Approve Pending Users:**
   - Navigate to: `/admin/users/approval`
   - Review and approve registrations

3. **Create Additional Admins:**
   - Use the `createAdminUser.js` script
   - Or create via User Management page

4. **Start Using the System:**
   - Users can register with their roles
   - Admin approves them
   - Users login and access their dashboards

---

**System is ready for production use!** 🚀
