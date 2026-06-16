# School Assignment Update - Debugging Guide

## Issue Description
When editing a user and assigning/changing their school, the assignment doesn't persist - it still shows as "Unassigned".

## Root Causes Found & Fixed

### 1. **Incomplete Backend Response** (FIXED)
The backend `updateUser()` function was not returning all the necessary fields:
- ❌ Was missing: `school_name_fr`, `departments`, `created_at`
- ✅ Now returns: Complete user data matching `getUsers()` format

### 2. **Missing Error Logging** (FIXED)
The mobile app had no visibility into API requests/responses:
- ✅ Added console logging for:
  - Payload being sent
  - Response received
  - Data merging results
  - School selection matching

## Debugging Steps for Admin

### Step 1: Enable Debug Console
Open your browser's developer console (F12) before testing:

**Chrome/Edge:**
- Right-click → Inspect
- Go to "Console" tab

**Expo/React Native:**
- Shake device → Select "Debug remote JS"
- Opens in browser console

### Step 2: Test School Assignment

1. Open Admin Dashboard
2. Go to User Management
3. Click "+ New User" or "Edit" on existing user
4. **Watch the console** - you should see logs like:
   ```
   👥 Loaded users: {...}
   📋 Starting edit for user: {...}
   🏫 School selection: {...}
   📤 Sending update payload: {...}
   📥 Update response: {...}
   ✅ Merging updated user data: {...}
   ```

### Step 3: Interpret Console Output

**Look for the payload:**
```javascript
📤 Sending update payload: { 
  userId: 3, 
  payload: { 
    school_id: 1,  // ← Should have a number, not null
    first_name: "...",
    role: "staff",
    ...
  }
}
```

**Look for the response:**
```javascript
📥 Update response: {
  success: true,
  message: "User updated successfully",
  data: {
    user: {
      id: 3,
      school_id: 1,           // ← Should match what was sent
      school_name_en: "ESG",  // ← Should have school name
      ...
    }
  }
}
```

**Look for the merge:**
```javascript
🔄 Merged result: {
  id: 3,
  school_id: 1,
  school_name_en: "ESG",  // ← Should now be set
  ...
}
```

### Step 4: Common Issues & Solutions

#### Issue: `school_id: null` in payload
**Meaning:** School selection is not being captured
**Fix:**
- Make sure school is selected (highlighted in blue) in form
- Check if schools are loading ("Loading schools..." should disappear)
- Try refreshing the page

#### Issue: `school_name_en: null` in response
**Meaning:** Backend didn't get school info from database
**Fix:**
```bash
# Check if school exists in database
cd c:\sirqms\database
php verify_schools.php

# Check specific user's school_id in database
# Run in MySQL:
SELECT id, first_name, last_name, school_id FROM users WHERE id=3;
```

#### Issue: Merged result shows correct data but display still shows "Unassigned"
**Meaning:** Frontend rendering issue
**Fix:**
- The user card might need a refresh
- Try closing and reopening the edit form
- Try navigating away and back to User Management

### Step 5: Database Verification

Run SQL to verify the school_id was actually saved:
```sql
-- Check if the school_id was updated
SELECT u.id, u.first_name, u.last_name, u.school_id, s.name_en, s.code
FROM users u
LEFT JOIN schools s ON s.id = u.school_id
WHERE u.id = [USER_ID];
```

Example:
```sql
SELECT u.id, u.first_name, u.last_name, u.school_id, s.name_en, s.code
FROM users u
LEFT JOIN schools s ON s.id = u.school_id
WHERE u.role = 'staff'
LIMIT 5;
```

## Testing Checklist

- [ ] Open browser console (F12)
- [ ] Navigate to User Management
- [ ] Click Edit on a user
- [ ] Select a different school
- [ ] Click "Save Changes"
- [ ] Check console for logs (should see 📥 and 🔄)
- [ ] Verify `school_id` in payload is correct
- [ ] Verify `school_name_en` in response is correct
- [ ] Verify display updates after save
- [ ] Refresh page - school should still be assigned
- [ ] Check database with SQL query above

## API Endpoints Used

**Update User:** `PUT /admin/users/{id}`
- Request: `{ school_id: 1, first_name: "...", ... }`
- Response: `{ success: true, data: { user: { school_id: 1, school_name_en: "ESG", ... } } }`

**Get Users:** `GET /admin/users`
- Returns list of users with school info

## Files Modified

- `backend/controllers/AdminController.php`
  - Enhanced `updateUser()` response to include all fields

- `mobile/src/screens/admin/UsersScreen.tsx`
  - Added comprehensive console logging
  - Added error messages with payload/response info
  - Improved data merging logic

## If Issue Persists

1. Collect console logs (copy from console)
2. Check database with verify_schools.php script
3. Manually test API:
   ```bash
   # Test schools endpoint
   curl -X GET "http://192.168.11.24/sirqms/backend/api/schools"
   
   # Test user update (get token first)
   curl -X PUT "http://192.168.11.24/sirqms/backend/api/admin/users/3" \
     -H "Authorization: Bearer YOUR_TOKEN" \
     -H "Content-Type: application/json" \
     -d '{"school_id": 1, "first_name": "John"}'
   ```
4. Check backend error logs for database errors
