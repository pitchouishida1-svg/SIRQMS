<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/jwt.php';
require_once __DIR__ . '/../config/mail.php';

class AuthController {
    private PDO $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    public function register(): void {
        $data = json_decode(file_get_contents('php://input'), true) ?? [];

        $required = ['first_name','last_name','email','username','password'];
        foreach ($required as $field) {
            if (empty($data[$field])) {
                $this->respond(400, false, "Field '$field' is required");
                return;
            }
        }

        if (!filter_var($data['email'], FILTER_VALIDATE_EMAIL)) {
            $this->respond(400, false, 'Invalid email address');
            return;
        }
        if (strlen($data['password']) < 6) {
            $this->respond(400, false, 'Password must be at least 6 characters');
            return;
        }

        // Check duplicates
        $stmt = $this->db->prepare('SELECT id FROM users WHERE email=? OR username=?');
        $stmt->execute([$data['email'], $data['username']]);
        if ($stmt->fetch()) {
            $this->respond(409, false, 'Email or username already exists');
            return;
        }

        $hash = password_hash($data['password'], PASSWORD_BCRYPT, ['cost'=>12]);

        $this->db->beginTransaction();
        try {
            $stmt = $this->db->prepare(
                'INSERT INTO users (username,email,password_hash,role,first_name,last_name,phone,language_pref,email_verified)
                 VALUES (?,?,?,?,?,?,?,?,1)'
            );
            $stmt->execute([
                $data['username'], $data['email'], $hash, 'student',
                $data['first_name'], $data['last_name'],
                $data['phone'] ?? null,
                $data['language_pref'] ?? 'en'
            ]);
            $userId = (int)$this->db->lastInsertId();

            // Create student profile if school info provided
            if (!empty($data['school_id']) && !empty($data['program_id'])) {
                $academicYear = $this->getCurrentAcademicYear();
                $studentId    = $data['student_id'] ?? $this->generateStudentId($data['school_id']);
                $stmt2 = $this->db->prepare(
                    'INSERT INTO students (user_id,student_id,school_id,program_id,section,level,year_of_study,academic_year,enrollment_date)
                     VALUES (?,?,?,?,?,?,?,?,CURDATE())'
                );
                $stmt2->execute([
                    $userId, $studentId,
                    $data['school_id'], $data['program_id'],
                    $data['section'] ?? 'english',
                    $data['level']   ?? 'BTS',
                    $data['year_of_study'] ?? 1,
                    $academicYear
                ]);
            }

            $this->db->commit();

            $token = JwtHelper::generate([
                'id'   => $userId,
                'role' => 'student',
                'name' => $data['first_name'] . ' ' . $data['last_name'],
                'email'=> $data['email'],
            ]);

            $this->respond(201, true, 'Account created successfully', [
                'token' => $token,
                'user'  => [
                    'id'         => $userId,
                    'username'   => $data['username'],
                    'email'      => $data['email'],
                    'first_name' => $data['first_name'],
                    'last_name'  => $data['last_name'],
                    'role'       => 'student',
                    'language_pref'=> $data['language_pref'] ?? 'en',
                ]
            ]);
        } catch (Exception $e) {
            $this->db->rollBack();
            $this->respond(500, false, 'Registration failed: ' . $e->getMessage());
        }
    }

    public function login(): void {
        $data = json_decode(file_get_contents('php://input'), true) ?? [];

        if (empty($data['login']) || empty($data['password'])) {
            $this->respond(400, false, 'Login and password are required');
            return;
        }

        $stmt = $this->db->prepare(
            'SELECT u.*, s.student_id, COALESCE(u.school_id, s.school_id) AS resolved_school_id, s.program_id, s.section, s.level, s.academic_year,
                    sc.code AS school_code, sc.name_en AS school_name_en, sc.name_fr AS school_name_fr, sc.logo_url AS school_logo_url
             FROM users u
             LEFT JOIN students s ON s.user_id = u.id
             LEFT JOIN schools sc ON sc.id = COALESCE(u.school_id, s.school_id)
             WHERE (u.email=? OR u.username=?) AND u.deleted_at IS NULL'
        );
        $stmt->execute([$data['login'], $data['login']]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($data['password'], $user['password_hash'])) {
            $this->respond(401, false, 'Invalid credentials');
            return;
        }
        if (!$user['is_active']) {
            $this->respond(403, false, 'Account is deactivated. Contact admin.');
            return;
        }

        // Update last login
        $this->db->prepare('UPDATE users SET last_login=NOW() WHERE id=?')->execute([$user['id']]);

        // FCM token update if provided
        if (!empty($data['fcm_token'])) {
            $this->db->prepare('UPDATE users SET fcm_token=? WHERE id=?')->execute([$data['fcm_token'], $user['id']]);
        }

        $resolvedSchoolId = !empty($user['resolved_school_id']) ? (int)$user['resolved_school_id'] : null;
        $school = null;
        if ($resolvedSchoolId) {
            $schoolStmt = $this->db->prepare('SELECT id, code, name_en, name_fr, logo_url FROM schools WHERE id = ?');
            $schoolStmt->execute([$resolvedSchoolId]);
            $school = $schoolStmt->fetch();
        }

        $token = JwtHelper::generate([
            'id'        => (int)$user['id'],
            'role'      => $user['role'],
            'name'      => $user['first_name'] . ' ' . $user['last_name'],
            'email'     => $user['email'],
            'school_id' => $resolvedSchoolId,
        ]);

        $userData = [
            'id'           => (int)$user['id'],
            'username'     => $user['username'],
            'email'        => $user['email'],
            'first_name'   => $user['first_name'],
            'last_name'    => $user['last_name'],
            'role'         => $user['role'],
            'phone'        => $user['phone'],
            'language_pref'=> $user['language_pref'],
            'profile_picture_url' => $user['profile_picture_url'] ?? null,
            'student_id'   => $user['student_id'] ?? null,
            'school_id'    => $resolvedSchoolId,
            'school'       => $school ? [
                'id'       => (int)$school['id'],
                'code'     => $school['code'],
                'name_en'  => $school['name_en'],
                'name_fr'  => $school['name_fr'],
                'logo_url' => $school['logo_url'],
            ] : null,
            'program_id'   => $user['program_id'] ?? null,
            'section'      => $user['section'] ?? null,
            'level'        => $user['level'] ?? null,
        ];

        // If staff, attach department info
        if ($user['role'] === 'staff') {
            $dStmt = $this->db->prepare(
                'SELECT sd.department_id, d.name_en, d.name_fr, sd.is_head
                 FROM staff_departments sd JOIN departments d ON d.id=sd.department_id
                 WHERE sd.user_id=?'
            );
            $dStmt->execute([$user['id']]);
            $userData['departments'] = $dStmt->fetchAll();
        }

        $this->respond(200, true, 'Login successful', ['token' => $token, 'user' => $userData]);
    }

    public function logout(): void {
        // Stateless JWT: client deletes the token
        $this->respond(200, true, 'Logged out successfully');
    }

    public function me(array $user): void {
        // Fetch fresh profile including school
        $stmt = $this->db->prepare(
            'SELECT u.id, u.username, u.email, u.first_name, u.last_name, u.role,
                    u.phone, u.language_pref, u.profile_picture_url, COALESCE(u.school_id, s.school_id) AS school_id, u.is_active,
                    sc.id AS sc_id, sc.code AS school_code,
                    sc.name_en AS school_name_en, sc.name_fr AS school_name_fr, sc.logo_url AS school_logo_url,
                    s.student_id, s.level, s.section, s.program_id
             FROM users u
             LEFT JOIN students s ON s.user_id = u.id
             LEFT JOIN schools sc ON sc.id = COALESCE(u.school_id, s.school_id)
             WHERE u.id = ? LIMIT 1'
        );
        $stmt->execute([$user['id']]);
        $row = $stmt->fetch();
        if (!$row) { $this->respond(404, false, 'User not found'); return; }

        $profile = [
            'id'           => (int)$row['id'],
            'username'     => $row['username'],
            'email'        => $row['email'],
            'first_name'   => $row['first_name'],
            'last_name'    => $row['last_name'],
            'role'         => $row['role'],
            'phone'        => $row['phone'],
            'language_pref'=> $row['language_pref'],
            'profile_picture_url' => $row['profile_picture_url'] ?? null,
            'school_id'    => $row['school_id'] ? (int)$row['school_id'] : null,
            'student_id'   => $row['student_id'],
            'level'        => $row['level'],
            'section'      => $row['section'],
            'program_id'   => $row['program_id'],
            'school'       => $row['school_id'] ? [
                'id'       => (int)$row['sc_id'],
                'code'     => $row['school_code'],
                'name_en'  => $row['school_name_en'],
                'name_fr'  => $row['school_name_fr'],
                'logo_url' => $row['school_logo_url'],
            ] : null,
        ];

        if ($row['role'] === 'staff') {
            $ds = $this->db->prepare(
                'SELECT sd.department_id, d.name_en, d.name_fr, sd.is_head
                 FROM staff_departments sd JOIN departments d ON d.id=sd.department_id
                 WHERE sd.user_id=?'
            );
            $ds->execute([$user['id']]);
            $profile['departments'] = $ds->fetchAll();
        }

        $this->respond(200, true, 'OK', ['user' => $profile]);
    }

    private function getCurrentAcademicYear(): string {
        $year = (int)date('Y');
        $month = (int)date('n');
        return $month >= 9 ? "$year-" . ($year+1) : ($year-1) . "-$year";
    }

    private function generateStudentId(int $schoolId): string {
        $codes = [1=>'ESG',2=>'ISTA',3=>'ISA',4=>'LIC',5=>'MST'];
        $code  = $codes[$schoolId] ?? 'IUG';
        $year  = date('Y');
        $count = $this->db->query("SELECT COUNT(*)+1 FROM students")->fetchColumn();
        return sprintf('IUG-%s-%d-%04d', $code, $year, $count);
    }

    private function respond(int $code, bool $success, string $message, array $data = []): void {
        http_response_code($code);
        $response = ['success' => $success, 'message' => $message];
        if ($data) $response['data'] = $data;
        echo json_encode($response);
    }
}
