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

        $stmt = $this->db->prepare('SELECT id FROM users WHERE email=? OR username=?');
        $stmt->execute([$data['email'], $data['username']]);
        if ($stmt->fetch()) {
            $this->respond(409, false, 'Email or username already exists');
            return;
        }

        $hash = password_hash($data['password'], PASSWORD_BCRYPT, ['cost'=>12]);

        $this->db->beginTransaction();
        try {
            // is_active=0 (pending email verification), password_set=1 (student sets own password)
            $stmt = $this->db->prepare(
                'INSERT INTO users (username,email,password_hash,role,first_name,last_name,phone,language_pref,email_verified,is_active,password_set)
                 VALUES (?,?,?,?,?,?,?,?,0,0,1)'
            );
            $stmt->execute([
                $data['username'], $data['email'], $hash, 'student',
                $data['first_name'], $data['last_name'],
                $data['phone'] ?? null,
                $data['language_pref'] ?? 'en'
            ]);
            $userId = (int)$this->db->lastInsertId();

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

            // Send OTP for email verification
            $otp     = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            $expires = date('Y-m-d H:i:s', strtotime('+15 minutes'));
            $this->db->prepare('UPDATE users SET otp_code=?, otp_expires_at=? WHERE id=?')
                     ->execute([$otp, $expires, $userId]);

            $lang = $data['language_pref'] ?? 'en';
            $html = mailTemplateOtp($data['first_name'], $otp, $lang);
            $subj = str_starts_with($lang, 'fr')
                ? 'IUG SIRQMS – Vérifiez votre adresse e-mail'
                : 'IUG SIRQMS – Verify Your Email Address';
            sendMail($data['email'], $subj, $html);

            // Mask email for display
            $parts  = explode('@', $data['email']);
            $masked = substr($parts[0], 0, 2) . str_repeat('*', max(2, strlen($parts[0]) - 2)) . '@' . $parts[1];

            $this->respond(201, true, 'otp_required', [
                'status'  => 'otp_required',
                'user_id' => $userId,
                'email'   => $masked,
                'language'=> $lang,
            ]);
        } catch (Exception $e) {
            $this->db->rollBack();
            $this->respond(500, false, 'Registration failed: ' . $e->getMessage());
        }
    }

    public function login(): void {
        $data = json_decode(file_get_contents('php://input'), true) ?? [];

        if (empty($data['login'])) {
            $this->respond(400, false, 'Login is required');
            return;
        }

        $stmt = $this->db->prepare(
            'SELECT u.*, s.student_id, COALESCE(u.school_id, s.school_id) AS resolved_school_id, s.program_id, s.section, s.level, s.year_of_study, s.academic_year,
                    sc.code AS school_code, sc.name_en AS school_name_en, sc.name_fr AS school_name_fr, sc.logo_url AS school_logo_url
             FROM users u
             LEFT JOIN students s ON s.user_id = u.id
             LEFT JOIN schools sc ON sc.id = COALESCE(u.school_id, s.school_id)
             WHERE (u.email=? OR u.username=?) AND u.deleted_at IS NULL'
        );
        $stmt->execute([$data['login'], $data['login']]);
        $user = $stmt->fetch();

        if (!$user) {
            $this->respond(401, false, 'Invalid credentials');
            return;
        }

        // ── First-time user: no password set yet → initiate OTP flow ─────────
        if ((int)($user['password_set'] ?? 1) === 0) {
            // Generate and send OTP
            $otp     = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            $expires = date('Y-m-d H:i:s', strtotime('+15 minutes'));

            $this->db->prepare('UPDATE users SET otp_code=?, otp_expires_at=? WHERE id=?')
                     ->execute([$otp, $expires, $user['id']]);

            $lang = $user['language_pref'] ?? 'en';
            $html = mailTemplateOtp($user['first_name'], $otp, $lang);
            $subj = str_starts_with($lang, 'fr')
                ? 'IUG SIRQMS – Votre Code d\'Activation'
                : 'IUG SIRQMS – Your Activation Code';

            sendMail($user['email'], $subj, $html);

            // Mask email for display
            $parts    = explode('@', $user['email']);
            $masked   = substr($parts[0], 0, 2) . str_repeat('*', max(2, strlen($parts[0]) - 2)) . '@' . $parts[1];

            $this->respond(200, true, 'otp_required', [
                'status'   => 'otp_required',
                'user_id'  => (int)$user['id'],
                'email'    => $masked,
                'language' => $lang,
            ]);
            return;
        }

        // ── Normal login ──────────────────────────────────────────────────────
        if (empty($data['password'])) {
            $this->respond(400, false, 'Password is required');
            return;
        }

        if (!password_verify($data['password'], $user['password_hash'])) {
            $this->respond(401, false, 'Invalid credentials');
            return;
        }
        if (!$user['is_active']) {
            $this->respond(403, false, 'Account is deactivated. Contact admin.');
            return;
        }

        $this->db->prepare('UPDATE users SET last_login=NOW() WHERE id=?')->execute([$user['id']]);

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
            'year_of_study'=> $user['year_of_study'] ? (int)$user['year_of_study'] : null,
        ];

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

    // ── Send / Resend OTP ─────────────────────────────────────────────────────
    public function sendOtp(): void {
        $data = json_decode(file_get_contents('php://input'), true) ?? [];
        if (empty($data['user_id'])) { $this->respond(400, false, 'user_id is required'); return; }

        $stmt = $this->db->prepare('SELECT id, first_name, email, language_pref, password_set FROM users WHERE id=? AND deleted_at IS NULL');
        $stmt->execute([(int)$data['user_id']]);
        $user = $stmt->fetch();

        if (!$user) { $this->respond(404, false, 'User not found'); return; }
        if ((int)($user['password_set'] ?? 1) === 1) { $this->respond(400, false, 'Account already activated'); return; }

        $otp     = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $expires = date('Y-m-d H:i:s', strtotime('+15 minutes'));

        $this->db->prepare('UPDATE users SET otp_code=?, otp_expires_at=? WHERE id=?')
                 ->execute([$otp, $expires, $user['id']]);

        $lang = $user['language_pref'] ?? 'en';
        $html = mailTemplateOtp($user['first_name'], $otp, $lang);
        $subj = str_starts_with($lang, 'fr')
            ? 'IUG SIRQMS – Votre Code d\'Activation'
            : 'IUG SIRQMS – Your Activation Code';

        $sent = sendMail($user['email'], $subj, $html);
        if (!$sent) {
            $this->respond(500, false, 'Failed to send OTP email. Please try again.');
            return;
        }

        $parts  = explode('@', $user['email']);
        $masked = substr($parts[0], 0, 2) . str_repeat('*', max(2, strlen($parts[0]) - 2)) . '@' . $parts[1];

        $this->respond(200, true, 'OTP sent successfully', ['email' => $masked]);
    }

    // ── Verify OTP ────────────────────────────────────────────────────────────
    public function verifyOtp(): void {
        $data = json_decode(file_get_contents('php://input'), true) ?? [];
        if (empty($data['user_id']) || empty($data['otp'])) {
            $this->respond(400, false, 'user_id and otp are required');
            return;
        }

        $stmt = $this->db->prepare(
            'SELECT u.*, s.student_id, COALESCE(u.school_id, s.school_id) AS resolved_school_id
             FROM users u
             LEFT JOIN students s ON s.user_id = u.id
             WHERE u.id=? AND u.deleted_at IS NULL'
        );
        $stmt->execute([(int)$data['user_id']]);
        $user = $stmt->fetch();

        if (!$user) { $this->respond(404, false, 'User not found'); return; }
        if (empty($user['otp_code'])) { $this->respond(400, false, 'No OTP requested. Please request a new one.'); return; }
        if (new DateTime() > new DateTime($user['otp_expires_at'])) {
            $this->respond(400, false, 'OTP has expired. Please request a new one.');
            return;
        }
        if (trim($data['otp']) !== $user['otp_code']) {
            $this->respond(400, false, 'Invalid OTP code. Please try again.');
            return;
        }

        // ── STUDENT FLOW (password_set=1): just activate account, return JWT ─
        if ((int)($user['password_set'] ?? 1) === 1) {
            $this->db->prepare(
                'UPDATE users SET is_active=1, email_verified=1, otp_code=NULL, otp_expires_at=NULL, last_login=NOW() WHERE id=?'
            )->execute([$user['id']]);

            $resolvedSchoolId = !empty($user['resolved_school_id']) ? (int)$user['resolved_school_id'] : null;
            $token = JwtHelper::generate([
                'id'        => (int)$user['id'],
                'role'      => $user['role'],
                'name'      => $user['first_name'] . ' ' . $user['last_name'],
                'email'     => $user['email'],
                'school_id' => $resolvedSchoolId,
            ]);

            $this->respond(200, true, 'Email verified', [
                'status' => 'activated',
                'token'  => $token,
                'user'   => [
                    'id'         => (int)$user['id'],
                    'username'   => $user['username'],
                    'email'      => $user['email'],
                    'first_name' => $user['first_name'],
                    'last_name'  => $user['last_name'],
                    'role'       => $user['role'],
                    'school_id'  => $resolvedSchoolId,
                    'language_pref' => $user['language_pref'],
                ],
            ]);
            return;
        }

        // ── STAFF/ADMIN FLOW (password_set=0): return setup_token for SetPassword screen ─
        $setupToken   = bin2hex(random_bytes(32));
        $setupExpires = date('Y-m-d H:i:s', strtotime('+30 minutes'));
        $this->db->prepare('UPDATE users SET otp_code=?, otp_expires_at=? WHERE id=?')
                 ->execute([$setupToken, $setupExpires, $user['id']]);

        $this->respond(200, true, 'OTP verified', [
            'status'      => 'set_password',
            'setup_token' => $setupToken,
            'user_id'     => (int)$user['id'],
        ]);
    }

    // ── Set Password (activates account) ─────────────────────────────────────
    public function setPassword(): void {
        $data = json_decode(file_get_contents('php://input'), true) ?? [];
        if (empty($data['user_id']) || empty($data['setup_token']) || empty($data['password'])) {
            $this->respond(400, false, 'user_id, setup_token, and password are required');
            return;
        }
        if (strlen($data['password']) < 6) {
            $this->respond(400, false, 'Password must be at least 6 characters');
            return;
        }

        $stmt = $this->db->prepare(
            'SELECT u.*, s.student_id, COALESCE(u.school_id, s.school_id) AS resolved_school_id
             FROM users u
             LEFT JOIN students s ON s.user_id = u.id
             WHERE u.id=? AND u.deleted_at IS NULL'
        );
        $stmt->execute([(int)$data['user_id']]);
        $user = $stmt->fetch();

        if (!$user) { $this->respond(404, false, 'User not found'); return; }
        if ((int)($user['password_set'] ?? 1) === 1) { $this->respond(400, false, 'Account already activated'); return; }
        if ($user['otp_code'] !== $data['setup_token']) {
            $this->respond(403, false, 'Invalid setup token. Please verify OTP again.');
            return;
        }
        if (new DateTime() > new DateTime($user['otp_expires_at'])) {
            $this->respond(400, false, 'Setup session expired. Please verify OTP again.');
            return;
        }

        // Hash new password, activate account, clear OTP fields
        $hash = password_hash($data['password'], PASSWORD_BCRYPT, ['cost'=>12]);
        $this->db->prepare(
            'UPDATE users SET password_hash=?, password_set=1, is_active=1, otp_code=NULL, otp_expires_at=NULL, last_login=NOW() WHERE id=?'
        )->execute([$hash, $user['id']]);

        // Generate full JWT
        $resolvedSchoolId = !empty($user['resolved_school_id']) ? (int)$user['resolved_school_id'] : null;
        $token = JwtHelper::generate([
            'id'        => (int)$user['id'],
            'role'      => $user['role'],
            'name'      => $user['first_name'] . ' ' . $user['last_name'],
            'email'     => $user['email'],
            'school_id' => $resolvedSchoolId,
        ]);

        $this->respond(200, true, 'Account activated successfully', [
            'token' => $token,
            'user'  => [
                'id'         => (int)$user['id'],
                'username'   => $user['username'],
                'email'      => $user['email'],
                'first_name' => $user['first_name'],
                'last_name'  => $user['last_name'],
                'role'       => $user['role'],
                'school_id'  => $resolvedSchoolId,
                'language_pref' => $user['language_pref'],
            ],
        ]);
    }

    public function logout(): void {
        $this->respond(200, true, 'Logged out successfully');
    }

    public function me(array $user): void {
        $stmt = $this->db->prepare(
            'SELECT u.id, u.username, u.email, u.first_name, u.last_name, u.role,
                    u.phone, u.language_pref, u.profile_picture_url, COALESCE(u.school_id, s.school_id) AS school_id, u.is_active,
                    sc.id AS sc_id, sc.code AS school_code,
                    sc.name_en AS school_name_en, sc.name_fr AS school_name_fr, sc.logo_url AS school_logo_url,
                    s.student_id, s.level, s.year_of_study, s.section, s.program_id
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
            'year_of_study'=> $row['year_of_study'] ? (int)$row['year_of_study'] : null,
            'section'      => $row['section'],
            'program_id'   => $row['program_id'] ? (int)$row['program_id'] : null,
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

    public function forgotPassword(): void {
        $data = json_decode(file_get_contents('php://input'), true) ?? [];
        if (empty($data['login'])) {
            $this->respond(400, false, 'Email or username is required');
            return;
        }

        $stmt = $this->db->prepare(
            'SELECT id, first_name, email, language_pref FROM users WHERE (email=? OR username=?) AND deleted_at IS NULL'
        );
        $stmt->execute([$data['login'], $data['login']]);
        $user = $stmt->fetch();

        if (!$user) {
            $this->respond(404, false, 'No account found with that email or username');
            return;
        }

        $otp = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $expires = date('Y-m-d H:i:s', strtotime('+15 minutes'));

        $this->db->prepare('UPDATE users SET otp_code=?, otp_expires_at=? WHERE id=?')
                 ->execute([$otp, $expires, $user['id']]);

        $lang = $user['language_pref'] ?? 'en';
        $html = mailTemplateForgotPassword($user['first_name'], $otp, $lang);
        $subj = str_starts_with($lang, 'fr')
            ? 'IUG SIRQMS – Réinitialisation de votre mot de passe'
            : 'IUG SIRQMS – Reset Your Password';

        $sent = sendMail($user['email'], $subj, $html);
        if (!$sent) {
            $this->respond(500, false, 'Failed to send recovery email. Please try again.');
            return;
        }

        $parts  = explode('@', $user['email']);
        $masked = substr($parts[0], 0, 2) . str_repeat('*', max(2, strlen($parts[0]) - 2)) . '@' . $parts[1];

        $this->respond(200, true, 'Recovery OTP sent successfully', [
            'user_id' => (int)$user['id'],
            'email'   => $masked
        ]);
    }

    public function resetPassword(): void {
        $data = json_decode(file_get_contents('php://input'), true) ?? [];
        if (empty($data['user_id']) || empty($data['otp']) || empty($data['password'])) {
            $this->respond(400, false, 'user_id, otp, and password are required');
            return;
        }
        if (strlen($data['password']) < 6) {
            $this->respond(400, false, 'Password must be at least 6 characters');
            return;
        }

        $stmt = $this->db->prepare('SELECT id, otp_code, otp_expires_at FROM users WHERE id=? AND deleted_at IS NULL');
        $stmt->execute([(int)$data['user_id']]);
        $user = $stmt->fetch();

        if (!$user) {
            $this->respond(404, false, 'User not found');
            return;
        }

        if (empty($user['otp_code'])) {
            $this->respond(400, false, 'No recovery request found. Please request a new one.');
            return;
        }

        if (new DateTime() > new DateTime($user['otp_expires_at'])) {
            $this->respond(400, false, 'OTP has expired. Please request a new one.');
            return;
        }

        if (trim($data['otp']) !== $user['otp_code']) {
            $this->respond(400, false, 'Invalid OTP code. Please try again.');
            return;
        }

        $hash = password_hash($data['password'], PASSWORD_BCRYPT, ['cost' => 12]);
        $this->db->prepare(
            'UPDATE users SET password_hash=?, password_set=1, otp_code=NULL, otp_expires_at=NULL WHERE id=?'
        )->execute([$hash, $user['id']]);

        $this->respond(200, true, 'Password reset successfully');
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
