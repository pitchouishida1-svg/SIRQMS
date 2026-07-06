# SIRQMS — What to Download & Install on Another Machine

Your project has **two parts**: a PHP backend (served by Apache + MySQL) and a React Native / Expo mobile app. Here's everything you need:

---

## 1. XAMPP (Backend — Apache + MySQL + PHP)

| What | Details |
|------|---------|
| **Download** | [https://www.apachefriends.org/download.html](https://www.apachefriends.org/download.html) |
| **Version** | Get the latest version — your project requires **PHP 8.1+** (uses `match`, typed properties, `?Type` nullables, `array\|false` union types) |
| **Includes** | Apache web server, MySQL/MariaDB database, PHP |

### After Installing XAMPP
1. Copy the entire `sirqms` folder into `C:\xampp\htdocs\` so you end up with `C:\xampp\htdocs\sirqms\`
2. Start **Apache** and **MySQL** from the XAMPP Control Panel
3. Import the database:
   - Open **phpMyAdmin** at `http://localhost/phpmyadmin`
   - Create a new database called **`sirqms`**
   - Import the file: [sirqms_full_dump.sql](file:///c:/sirqms/database/sirqms_full_dump.sql) (or [sirqms_schema.sql](file:///c:/sirqms/database/sirqms_schema.sql) for a clean empty schema)

> [!IMPORTANT]
> The backend uses `mod_rewrite`. Make sure it's enabled in XAMPP:
> - Open `C:\xampp\apache\conf\httpd.conf`
> - Find the line `#LoadModule rewrite_module modules/mod_rewrite.so`
> - Remove the `#` to uncomment it
> - Also ensure `AllowOverride All` is set for the `htdocs` directory

---

## 2. Node.js (Mobile App)

| What | Details |
|------|---------|
| **Download** | [https://nodejs.org/](https://nodejs.org/) |
| **Version** | LTS version (20+) |
| **Includes** | `node` and `npm` (Node Package Manager) |

### After Installing Node.js
```bash
cd c:\sirqms\mobile
npm install
```
This reads [package.json](file:///c:/sirqms/mobile/package.json) and downloads all JavaScript dependencies (React Native, Expo, Axios, etc.) into `node_modules/`.

---

## 3. Expo Go App (On Your Phone)

| What | Details |
|------|---------|
| **Android** | Search **"Expo Go"** on the Google Play Store |
| **iOS** | Search **"Expo Go"** on the Apple App Store |

This lets you scan the QR code from the Expo dev server to run the app on your physical phone.

---

## 4. Update the Backend IP Address

> [!WARNING]
> This is the step most people forget! Your backend URL is **hardcoded** to your current machine's IP (`192.168.11.24`). On a new machine, the IP will be different.

### Find the new machine's IP
```bash
ipconfig
```
Look for the **IPv4 Address** under your Wi-Fi or Ethernet adapter (e.g., `192.168.x.x`).

### Update the IP in these files:

1. **[START_PROJECT.bat](file:///c:/sirqms/START_PROJECT.bat)** — lines 32, 36, 37 (references `192.168.11.24`)
2. **Mobile app API config** — search for the `API_URL` or `BASE_URL` constant that points to `http://192.168.11.24/sirqms/backend/api`

Find it with:
```bash
grep -r "192.168.11.24" c:\sirqms\mobile\src\
```

Replace all occurrences with the new machine's IP.

> [!TIP]
> Both the phone and the computer must be on the **same Wi-Fi network** for the mobile app to reach the backend API.

---

## Summary Checklist

| # | Download | Purpose | Required? |
|---|----------|---------|-----------|
| 1 | **XAMPP** | Apache + MySQL + PHP (backend server) | ✅ Yes |
| 2 | **Node.js** (LTS) | Run `npm install` and `npm start` for the mobile app | ✅ Yes |
| 3 | **Expo Go** (phone app) | Run the app on a physical device | ✅ For phone testing |
| 4 | **Git** | Clone the project (optional — you can also just copy the folder) | 📌 Optional |
| 5 | **VS Code** | Code editor (or any editor you prefer) | 📌 Optional |

## Quick Start (After Everything is Installed)

```bash
# 1. Start XAMPP (Apache + MySQL)

# 2. Import the database via phpMyAdmin

# 3. Install mobile dependencies
cd c:\sirqms\mobile
npm install

# 4. Start the mobile dev server
npm start

# 5. Scan the QR code with Expo Go on your phone
```

Or simply run [START_PROJECT.bat](file:///c:/sirqms/START_PROJECT.bat) (after updating the IP address).
