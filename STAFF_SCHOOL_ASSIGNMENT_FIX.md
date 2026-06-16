# Staff School Assignment - Issue Fix Documentation

## Problem Summary
System admins were unable to assign schools to staff members during account creation or modification. The mobile app form would appear to not have any school options available.

## Root Causes Identified
1. **Race Condition**: The form could be displayed before schools data loaded from the API
2. **Silent Failures**: If the schools API call failed, the error was logged to console but not shown to the user
3. **Missing Error Feedback**: Form showed empty school selection with no explanation
4. **Possible Missing Data**: Unclear if schools table was populated in database

## Fixes Implemented

### 1. Mobile App Fixes (UsersScreen.tsx)
Added comprehensive loading and error state management:

- **New States Added**:
  - `schoolsLoading`: Tracks if schools API call is in progress
  - `schoolsError`: Stores error message if schools load fails

- **Enhanced loadSchools() Function**:
  ```typescript
  - Added loading state tracking
  - Proper error handling and logging
  - Validates response data
  - Detects empty schools array and warns user
  ```

- **Form UI Improvements**:
  - Shows spinner: "Loading schools..." while fetching
  - Shows error message: "⚠️ Error message" if load fails  
  - Shows empty message: "No schools available" if none exist
  - Disabled save button until schools are ready

- **Form Validation Enhanced**:
  - Validates schools are loaded before submission
  - Prevents form save if schools not yet loaded
  - Shows user-friendly error messages

### 2. Backend Status
The backend code is working correctly:
- ✅ Validates school_id is required for staff accounts
- ✅ Properly saves school_id in database
- ✅ Schools API endpoint works (public access)

### 3. Database Status
Database schema includes schools data, but you should verify:
```sql
SELECT COUNT(*) FROM schools WHERE is_active=1;
```

## Step-by-Step Verification & Fix

### Step 1: Verify Schools in Database
Run this to check if schools are loaded:
```bash
cd c:\sirqms\database
php verify_schools.php
```

### Step 2: If Schools Are Missing
The verification script will show a message with SQL to insert schools. Run in your database:

```sql
INSERT INTO `schools` (`code`, `name_en`, `name_fr`, `logo_url`, `description_en`, `description_fr`) VALUES
('ESG','Higher School of Management','École Supérieure de Gestion','https://univ-iug.sfe-learning.com/assets/images/ESG.png','Business, Commerce, Management and Law','Commerce, Gestion, Communication et Droit'),
('ISTA','Higher Institute of Advanced Technology','Institut Supérieur des Technologies Avancées','https://univ-iug.sfe-learning.com/assets/images/ISTA.png','Engineering, IT, Telecommunications and Civil Engineering','Ingénierie, Informatique, Télécoms et Génie Civil'),
('ISA','Higher Institute of Applied Sciences','Institut Supérieur des Sciences Appliquées','https://univ-iug.sfe-learning.com/assets/images/isa.png','Paramedical and Applied Sciences','Sciences paramédicales et sciences appliquées');
```

### Step 3: Restart Mobile App
1. Close the admin app completely
2. Reopen the app
3. Navigate to User Management
4. Click "+ New User"
5. The schools dropdown should now show available schools

### Step 4: Test Staff Creation
1. Fill in staff details (name, email, username, password)
2. Select "Staff Member" role
3. Schools should appear as selectable chips
4. Select a school (e.g., "ESG")
5. Click "Create Account"

### Step 5: Test Staff Editing
1. Click "Edit" on an existing staff member
2. The form should load with the schools
3. You should be able to change their school assignment
4. Click "Save Changes"

## Troubleshooting

### Issue: "No schools available" error message
**Solution**: Run the SQL INSERT statement above to add schools to database

### Issue: "Error loading schools" message
**Possible causes**:
- API endpoint not accessible
- Network connectivity issue
- Backend server down

**Solution**: Check backend logs and network connectivity

### Issue: Schools load but form won't save
**Solution**: 
- For staff accounts, must select a school (marked with *)
- For admin accounts, school is optional
- Check backend error logs for details

## Code Changes Summary

### Files Modified
- `mobile/src/screens/admin/UsersScreen.tsx`
  - Added `schoolsLoading` and `schoolsError` states
  - Enhanced `loadSchools()` error handling
  - Updated form UI with loading/error states
  - Improved form validation
  - Added CSS styles for loading/error containers

### Files Created
- `database/verify_schools.php` - Database verification script

## Verification Checklist
- [ ] Run `php verify_schools.php` to check schools
- [ ] If schools missing, run SQL INSERT statements
- [ ] Restart mobile app
- [ ] Create a test staff account with school
- [ ] Edit staff account to verify school can be changed
- [ ] Check database that school_id is saved
- [ ] Test with different schools (ESG, ISTA, ISA)

## API Endpoints Involved
- **GET /schools** - Fetches available schools (public endpoint)
- **POST /admin/users** - Creates staff account with school_id
- **PUT /admin/users/{id}** - Updates staff account school_id

## Testing with Curl (Backend Verification)

Check schools endpoint:
```bash
curl -X GET http://192.168.11.24/sirqms/backend/api/schools
```

Expected response:
```json
{
  "success": true,
  "message": "OK",
  "data": {
    "schools": [
      {
        "id": 1,
        "code": "ESG",
        "name_en": "Higher School of Management",
        "name_fr": "École Supérieure de Gestion",
        "is_active": "1"
      },
      ...
    ]
  }
}
```

## Support
If issue persists:
1. Check browser/app console for error messages
2. Check backend error logs
3. Verify database connectivity
4. Run database verification script
5. Check network connectivity to backend server
