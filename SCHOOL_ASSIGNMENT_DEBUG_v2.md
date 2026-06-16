# 🔍 School Selection Not Persisting - Debugging Guide

## The Issue
User clicks "Edit" → sees school chips → clicks a school → clicks "Save Changes" → API returns success (200 OK) → but school doesn't update in the list.

## Why This Happens
There are several possible causes:
1. ❌ User didn't actually click a school chip (just opened form and saved)
2. ❌ School chip click isn't being registered (UI issue)
3. ❌ School data not being sent in payload (API issue)
4. ❌ Backend not updating school_id (database issue)
5. ❌ Frontend list not refreshing properly (React state issue)

## Updated Logging - What To Look For

### Browser Console Now Shows

#### When Loading Edit Form:
```
📋 User properties: ['id', 'username', 'email', 'first_name', 'last_name', 'role', 'school_id', 'school_name_en', ...]
📋 User school properties: {
  school_id: 1,              // ← Should NOT be undefined
  school_name: 'ESG',        // ← If null = user not assigned to school
  school_name_en: 'ESG',     // ← If null = user not assigned to school
  school_name_fr: 'École...' // ← If null = user not assigned to school
}
```

**What it means:**
- If `school_id` is `null` → User has NO school in database (this is fine, you're assigning one)
- If `school_id` is a number (1,2,3...) → User already has a school assigned

#### When Clicking School Chips:
```
🔍 Validation check: {
  ...,
  selectedSchool: "2 (type: number)",  // ← Shows what school is selected
  role: 'staff'
}
```

**What it means:**
- If shows a number → You DID click a school chip ✅
- If shows `null` or `undefined` → You DIDN'T click a school chip ❌

#### When Clicking Save:
```
📤 Sending update payload: { 
  userId: 2, 
  school_id: 2,              // ← THIS IS CRITICAL - what value is here?
  selectedSchool: 2,
  full_payload: {...}
}
```

**What it means:**
- If `school_id` is a number → Being sent to backend ✅
- If `school_id` is `null` → Not being sent to backend ❌

#### Response From Server:
```
📥 Full update response: {...}
📥 Update response status: 200 OK
📥 Update response data: {success: true, message: 'User updated successfully'}
✅ Update successful from API
🔄 Reloading users list after successful update
```

**What it means:**
- If all these appear → Backend accepted the update ✅
- If error appears instead → Backend rejected the update ❌

### Sample User Structure When Loading:
```
📊 Sample user keys: ['id', 'username', 'email', 'first_name', 'last_name', 'role', 'phone', 'school_id', 'is_active', 'last_login', 'created_at', 'school_name_en', 'school_name_fr', 'school_code', 'school_logo_url', 'departments']
📊 Sample user school info: {
  school_id: 1,
  school_name: null,
  school_name_en: 'ESG',
  school_name_fr: 'École Supérieure...'
}
```

## Quick Test (5 Minutes)

### Step 1: Clear Everything
1. Open browser console: **F12 → Console tab**
2. Click the **Clear** button (⊘) to clear old logs

### Step 2: Try to Assign School
1. Scroll to find a **STAFF** member (not admin)
2. Click **EDIT**
3. **LOOK IN CONSOLE** - should see `📋 User properties` and `📋 User school properties`
   - Check if current school shows
   - Check if school_id is number or null
4. In the form, **CLICK on a school chip** (e.g., click "ESG")
   - Should see chip turn **BLUE**
   - Form CANNOT be saved yet if schools are loading
5. **Click "Save Changes"**

### Step 3: Read Console
Read logs in THIS ORDER:
1. Look for `🔍 Validation check`
   - What is `selectedSchool` value?
   - Should be a number like `2` not `null`
2. Look for `📤 Sending update payload`
   - What is `school_id` value?
   - Should match the school_id in validation check
3. Look for `📥 Update response status`
   - Should say `200 OK`
4. Look for `🔄 Reloading users list`
   - Should appear after successful update
5. Look for list refresh
   - Should see `👥 Loaded users` again

### Step 4: Verify
After save:
1. Close edit form
2. **Look at user in list** - does school show now or still "Unassigned"?
3. **Check database** with SQL query:
   ```sql
   SELECT id, first_name, school_id FROM users WHERE id = 2;
   ```
   - If `school_id` is null → not saved
   - If `school_id` is a number → saved successfully

## Common Results & Solutions

### ✅ GOOD - Everything Works
```
Console shows:
  - selectedSchool: "2 (type: number)"
  - school_id: 2
  - 200 OK response
  - 🔄 Reloading users list

Result:
  - School shows correctly in list
```
**Solution:** ✅ Issue is FIXED! No further action needed.

### ❌ BAD - School Selection Null
```
Console shows:
  - selectedSchool: "null (type: object)"
  - school_id: null

Form shows:
  - Error alert: "Please choose a school for the staff member"
```
**Solution:** You didn't click a school chip before clicking Save. Try again:
1. Open Edit form
2. Click a school (ESG, ISTA, ISA, etc.) - watch for BLUE highlight
3. THEN click Save

### ❌ BAD - Schools Won't Load
```
Console shows:
  - schoolsLoading: true
  - No school chips visible (just "No schools available")

Form shows:
  - Save button is DISABLED
  - Error: "Schools are still loading"
```
**Solution:** Wait a moment for schools to load, then try again. If persists:
1. Check if backend /schools endpoint is working
2. Test: http://192.168.11.24/sirqms/backend/api/schools
3. Should return JSON with schools list

### ❌ BAD - API Returns Error
```
Console shows:
  - 200 OK response
  - But data shows: {success: false, message: '...error...'}

Or:
  - Response status: 400, 500, etc. (not 200)
```
**Solution:** Check the error message:
- If database error → check database permissions
- If validation error → check all fields are filled
- If 500 error → check backend error logs: C:\xampp\apache\logs\error.log

### ❌ BAD - School Updates But List Doesn't Refresh
```
Console shows:
  - 200 OK response
  - selectedSchool: "2"
  - school_id: 2
  - ✅ Update successful from API
  - 🔄 Reloading users list

But:
  - List still shows "Unassigned"
  - No `👥 Loaded users` after the reload message
```
**Solution:** This is a React state issue. Try:
1. Refresh the page (F5)
2. Close and reopen the mobile app
3. If still broken:
   - Check browser console for JavaScript errors
   - Look in Apache error log for backend errors

## Files That Affect This

**Frontend:**
- `mobile/src/screens/admin/UsersScreen.tsx` - Main screen with school selection
  - Line 187-229: startEditUser function (loads user into form)
  - Line 500-520: School chip rendering (clicking sets selectedSchool)
  - Line 220-320: handleUpdateUser function (sends update)

**Backend:**
- `backend/controllers/AdminController.php`
  - Line 37-44: getUsers (returns list with school info)
  - Line 79-129: updateUser (updates school_id)

**Database:**
- `users.school_id` field stores the school ID
- Must be a valid ID from `schools` table

## Advanced Debugging

### Check Backend Logs
1. Open Apache error log: `C:\xampp\apache\logs\error.log`
2. Look for lines with emoji (🔍, 📥, ✅, ❌)
3. Search for the timestamp when you clicked Save
4. Look for any ERROR or exception messages

### Check If Data Is In Database
In MySQL:
```sql
-- Check if school was actually saved
SELECT id, first_name, school_id FROM users WHERE id = 2;

-- Check all staff members and their schools
SELECT u.id, u.first_name, u.school_id, s.name_en 
FROM users u 
LEFT JOIN schools s ON s.id = u.school_id
WHERE u.role = 'staff'
LIMIT 10;
```

### Manual API Test
In browser console or Postman:
```bash
# Get single user (should show school info)
GET http://192.168.11.24/sirqms/backend/api/admin/users/2

# Update user
PUT http://192.168.11.24/sirqms/backend/api/admin/users/2
Body: {"school_id": 2}

# Then get user again - school_id should be 2
GET http://192.168.11.24/sirqms/backend/api/admin/users/2
```

## Still Not Working?

If you've tried all above, share:
1. **Console logs** (F12 → Console → Copy all)
2. **What you clicked** (which school chip, which user)
3. **Expected vs actual** (what should show vs what shows)
4. **Database query result** from: `SELECT * FROM users WHERE id = 2;`
5. **Backend error logs** from: `C:\xampp\apache\logs\error.log`

With this info, I can identify exactly where the process is breaking.
