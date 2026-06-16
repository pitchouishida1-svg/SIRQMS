<?php
require_once __DIR__ . '/../config/database.php';

// Check if run from CLI
if (php_sapi_name() !== 'cli') {
    die("This script can only be run from the command line.\n");
}

try {
    $db = Database::getInstance()->getConnection();
    
    // Fetch schools
    $schools = $db->query('SELECT id, code, name_en FROM schools')->fetchAll();
    // Fetch departments
    $departments = $db->query('SELECT id, code, name_en FROM departments')->fetchAll();
    
    if (empty($schools) || empty($departments)) {
        die("Error: Schools or departments table is empty.\n");
    }
    
    // Define 35 realistic names (5 schools * 7 departments)
    // We use common Cameroonian names to keep it completely natural
    $names = [
        // ESG (School ID 1)
        1 => [
            1 => ['first' => 'Alain', 'last' => 'Mbarga'],       // ADMIN
            2 => ['first' => 'Chantal', 'last' => 'Biloa'],      // ADMISSIONS
            3 => ['first' => 'Emmanuel', 'last' => 'Atangana'],  // FINANCE
            4 => ['first' => 'Solange', 'last' => 'Ngo'],        // RECORDS
            5 => ['first' => 'Thierry', 'last' => 'Kamga'],      // ICT
            6 => ['first' => 'Marie', 'last' => 'Tchinda'],      // LIBRARY
            7 => ['first' => 'David', 'last' => 'Nguene']        // SECURITY
        ],
        // ISTA (School ID 2)
        2 => [
            1 => ['first' => 'Jean-Pierre', 'last' => 'Etoa'],   // ADMIN
            2 => ['first' => 'Florence', 'last' => 'Ebogo'],     // ADMISSIONS
            3 => ['first' => 'Christian', 'last' => 'Mvondo'],   // FINANCE
            4 => ['first' => 'Jacqueline', 'last' => 'Bell'],    // RECORDS
            5 => ['first' => 'Samuel', 'last' => 'Ndoumbe'],     // ICT
            6 => ['first' => 'Beatrice', 'last' => 'Nsangou'],   // LIBRARY
            7 => ['first' => 'Francois', 'last' => 'Mouliom']    // SECURITY
        ],
        // ISA (School ID 3)
        3 => [
            1 => ['first' => 'Roger', 'last' => 'Fotso'],        // ADMIN
            2 => ['first' => 'Monique', 'last' => 'Ndzie'],      // ADMISSIONS
            3 => ['first' => 'Alain', 'last' => 'Wambo'],        // FINANCE
            4 => ['first' => 'Alice', 'last' => 'Kenmogne'],     // RECORDS
            5 => ['first' => 'Nicolas', 'last' => 'Ngassam'],    // ICT
            6 => ['first' => 'Solange', 'last' => 'Djoko'],      // LIBRARY
            7 => ['first' => 'Bernard', 'last' => 'Abega']       // SECURITY
        ],
        // LICENCE (School ID 4)
        4 => [
            1 => ['first' => 'Eric', 'last' => 'Tchakounte'],    // ADMIN
            2 => ['first' => 'Catherine', 'last' => 'Foko'],     // ADMISSIONS
            3 => ['first' => 'Daniel', 'last' => 'Toukam'],      // FINANCE
            4 => ['first' => 'Irene', 'last' => 'Ngassam'],      // RECORDS
            5 => ['first' => 'Yves', 'last' => 'Fofana'],        // ICT
            6 => ['first' => 'Georgette', 'last' => 'Wambo'],    // LIBRARY
            7 => ['first' => 'Pascal', 'last' => 'Kenmogne']     // SECURITY
        ],
        // MASTER (School ID 5)
        5 => [
            1 => ['first' => 'Guy', 'last' => 'Bell'],           // ADMIN
            2 => ['first' => 'Brigitte', 'last' => 'Ngo'],       // ADMISSIONS
            3 => ['first' => 'Marc', 'last' => 'Etoa'],          // FINANCE
            4 => ['first' => 'Elisabeth', 'last' => 'Mouliom'],  // RECORDS
            5 => ['first' => 'Roger', 'last' => 'Mvondo'],       // ICT
            6 => ['first' => 'Sylvie', 'last' => 'Tchinda'],     // LIBRARY
            7 => ['first' => 'Nicolas', 'last' => 'Ndoumbe']     // SECURITY
        ]
    ];
    
    $createdUsers = [];
    $existingCount = 0;
    
    $db->beginTransaction();
    
    foreach ($schools as $school) {
        $schoolId = (int)$school['id'];
        $schoolCode = $school['code'];
        
        foreach ($departments as $dept) {
            $deptId = (int)$dept['id'];
            $deptCode = $dept['code'];
            
            // Get name info
            $nameInfo = $names[$schoolId][$deptId] ?? ['first' => 'Staff', 'last' => $schoolCode . '_' . $deptCode];
            $firstName = $nameInfo['first'];
            $lastName = $nameInfo['last'];
            
            // Generate clean human username
            $cleanFirst = strtolower(preg_replace('/[^a-zA-Z]/', '', $firstName));
            $cleanLast = strtolower(preg_replace('/[^a-zA-Z]/', '', $lastName));
            $username = substr($cleanFirst, 0, 1) . '.' . $cleanLast;
            
            // Handle username uniqueness (e.g. n.ndoumbe for both ISTA and MASTER)
            $chkUser = $db->prepare('SELECT COUNT(*) FROM users WHERE username = ?');
            $chkUser->execute([$username]);
            if ($chkUser->fetchColumn() > 0) {
                $username = substr($cleanFirst, 0, 2) . '.' . $cleanLast;
                // Double check
                $chkUser->execute([$username]);
                if ($chkUser->fetchColumn() > 0) {
                    $username = substr($cleanFirst, 0, 1) . '.' . $cleanLast . $schoolId;
                }
            }
            
            // Generate email based on username
            $email = $username . '@iug.cm';
            
            // Check if user already exists in db by email
            $chkEmail = $db->prepare('SELECT id FROM users WHERE email = ?');
            $chkEmail->execute([$email]);
            $existingUser = $chkEmail->fetch();
            
            if ($existingUser) {
                // Check if already assigned to this department
                $chkStaffDept = $db->prepare('SELECT COUNT(*) FROM staff_departments WHERE user_id = ? AND department_id = ?');
                $chkStaffDept->execute([$existingUser['id'], $deptId]);
                $hasDept = $chkStaffDept->fetchColumn() > 0;
                
                if ($hasDept) {
                    $existingCount++;
                    // Retrieve details to write to file
                    $createdUsers[] = [
                        'school_code' => $schoolCode,
                        'school_name' => $school['name_en'],
                        'dept_code' => $deptCode,
                        'dept_name' => $dept['name_en'],
                        'full_name' => $firstName . ' ' . $lastName,
                        'username' => $username,
                        'email' => $email,
                        'password' => '[Previously Created / Password Unchanged]',
                        'status' => 'Existing'
                    ];
                    continue;
                } else {
                    // Just insert staff department link
                    $ds = $db->prepare('INSERT INTO staff_departments (user_id, department_id, position, is_head) VALUES (?, ?, ?, 0)');
                    $ds->execute([$existingUser['id'], $deptId, 'Staff']);
                    $createdUsers[] = [
                        'school_code' => $schoolCode,
                        'school_name' => $school['name_en'],
                        'dept_code' => $deptCode,
                        'dept_name' => $dept['name_en'],
                        'full_name' => $firstName . ' ' . $lastName,
                        'username' => $username,
                        'email' => $email,
                        'password' => '[Previously Created / Password Unchanged]',
                        'status' => 'Linked Dept'
                    ];
                    continue;
                }
            }
            
            // Generate realistic human password: [LastName][Random3Digits]!
            $randDigits = rand(100, 999);
            $rawPassword = $cleanLast . $randDigits . '!';
            // Capitalize first letter to make it standard
            $rawPassword = ucfirst($rawPassword);
            
            // Hash password
            $hash = password_hash($rawPassword, PASSWORD_BCRYPT, ['cost' => 12]);
            
            // Insert user
            $stmt = $db->prepare(
                'INSERT INTO users (username, email, password_hash, role, first_name, last_name, phone, language_pref, school_id, email_verified, is_active)
                 VALUES (?, ?, ?, "staff", ?, ?, NULL, "en", ?, 1, 1)'
            );
            $stmt->execute([$username, $email, $hash, $firstName, $lastName, $schoolId]);
            $uid = (int)$db->lastInsertId();
            
            // Insert staff_departments
            $ds = $db->prepare('INSERT INTO staff_departments (user_id, department_id, position, is_head) VALUES (?, ?, ?, 0)');
            $ds->execute([$uid, $deptId, 'Staff']);
            
            $createdUsers[] = [
                'school_code' => $schoolCode,
                'school_name' => $school['name_en'],
                'dept_code' => $deptCode,
                'dept_name' => $dept['name_en'],
                'full_name' => $firstName . ' ' . $lastName,
                'username' => $username,
                'email' => $email,
                'password' => $rawPassword,
                'status' => 'Created'
            ];
        }
    }
    
    $db->commit();
    
    // Write credentials to file
    $filePath = 'c:/sirqms/staff_credentials.txt';
    $fileContent = "====================================================================\n";
    $fileContent .= "                  SIRQMS STAFF ACCOUNT CREDENTIALS                  \n";
    $fileContent .= "====================================================================\n\n";
    
    $currentSchool = '';
    foreach ($createdUsers as $u) {
        if ($currentSchool !== $u['school_name']) {
            $currentSchool = $u['school_name'];
            $fileContent .= "\n--------------------------------------------------------------------\n";
            $fileContent .= "SCHOOL: " . $currentSchool . " (" . $u['school_code'] . ")\n";
            $fileContent .= "--------------------------------------------------------------------\n";
        }
        $fileContent .= sprintf(
            "%-12s | Name: %-25s | User: %-12s | Email: %-25s | Pass: %-15s [%s]\n",
            $u['dept_code'],
            $u['full_name'],
            $u['username'],
            $u['email'],
            $u['password'],
            $u['status']
        );
    }
    
    file_put_contents($filePath, $fileContent);
    
    echo "SUCCESS: Created/linked " . count($createdUsers) . " staff accounts (Skipped/Existing: $existingCount).\n";
    echo "Credentials written to: $filePath\n";
    
} catch (Exception $e) {
    if (isset($db) && $db->inTransaction()) {
        $db->rollBack();
    }
    echo "Error: " . $e->getMessage() . "\n";
    exit(1);
}
