IUG Integration Notes

Summary
- Added `logo_url` column to `schools` in `database/sirqms_schema.sql` and seeded `IUG` with remote logo URLs.
- Backend now returns `logo_url` in `DashboardController` and `AdminController` responses.
- Mobile updates:
  - Admin and Staff dashboards now show IUG logo and prefer `school.logo_url` when available.
  - UI polish: enlarged header and school logos for better visibility.

How to apply DB changes
1. Backup your current `schools` table.
2. Run the updated `database/sirqms_schema.sql` or ALTER your `schools` table to add `logo_url`:

```sql
ALTER TABLE schools ADD COLUMN logo_url VARCHAR(500) DEFAULT NULL;
-- then INSERT or UPDATE rows with URLs
```

3. Optionally insert the IUG row or update existing rows:

```sql
INSERT INTO schools (code,name_en,name_fr,logo_url,description_en,description_fr)
VALUES ('IUG','Institut Universitaire du Golfe de Guinée','Institut Universitaire du Golfe de Guinée','https://univ-iug.sfe-learning.com/assets/images/logo_IUG_1181x1181.png','University group','Groupe universitaire');
```

Mobile: how to see changes
- From `mobile/` run your usual development start (Expo):

```bash
npm install
expo start -c
```

- If using a cached build, clear app cache or reinstall the app on device/emulator.

Next steps (optional)
- Copy logo files into `mobile/assets/` and update image references to local assets for offline reliability.
- Add an admin upload endpoint to `backend/` to upload logo files into `uploads/` and save the path in `schools.logo_url`.
- Further visual polish (fonts, animations, translations).

If you want, I can implement local asset import or scaffold the logo upload API next.