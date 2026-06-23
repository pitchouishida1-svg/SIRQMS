<?php
require_once __DIR__ . '/../config/database.php';

class AdminController {
    private PDO $db;
    public function __construct() { $this->db = Database::getInstance()->getConnection(); }

    public function getUsers(): void {
        $page = max(1,(int)($_GET['page']??1));
        $limit = min(100,(int)($_GET['limit']??20));
        $offset = ($page-1)*$limit;
        $where = ['u.deleted_at IS NULL'];
        $params = [];
        if (!empty($_GET['role']))   { $where[] = 'u.role=?';              $params[] = $_GET['role']; }
        if (!empty($_GET['search'])) { $where[] = '(u.first_name LIKE ? OR u.last_name LIKE ? OR u.email LIKE ?)';
            $s='%'.$_GET['search'].'%'; $params=array_merge($params,[$s,$s,$s]); }
        $ws = implode(' AND ',$where);
        $count = $this->db->prepare("SELECT COUNT(*) FROM users u WHERE $ws");
        $count->execute($params); $total=(int)$count->fetchColumn();
        
        error_log('🔍 getUsers() executing...');
        
        // Step 1: Get basic user data with school references
        $baseQuery = "SELECT u.id, u.username, u.email, u.first_name, u.last_name, u.role, 
                            u.phone, u.school_id, u.is_active, u.last_login, u.created_at
                     FROM users u
                     WHERE $ws
                     ORDER BY u.created_at DESC
                     LIMIT $limit OFFSET $offset";
        
        error_log('📝 Base query: '.$baseQuery);
        
        $stmt = $this->db->prepare($baseQuery);
        $stmt->execute($params);
        $users = $stmt->fetchAll();
        
        error_log('✅ Base query got ' . count($users) . ' users');
        
        if (!empty($users)) {
            error_log('📊 First user (base): ' . json_encode($users[0]));
        }
        
        // Step 2: Enrich each user with school and department info
        $enrichedUsers = [];
        foreach ($users as $user) {
            // Get school info if school_id exists
            if ($user['school_id']) {
                $schoolStmt = $this->db->prepare(
                    "SELECT id, code, name_en, name_fr, logo_url 
                     FROM schools 
                     WHERE id = ?"
                );
                $schoolStmt->execute([$user['school_id']]);
                $school = $schoolStmt->fetch();
                
                if ($school) {
                    $user['school_name_en'] = $school['name_en'];
                    $user['school_name_fr'] = $school['name_fr'];
                    $user['school_code'] = $school['code'];
                    $user['school_logo_url'] = $school['logo_url'];
                    error_log('✅ Added school info for user ' . $user['id'] . ': ' . $school['name_en']);
                } else {
                    error_log('⚠️  School ID ' . $user['school_id'] . ' not found in schools table!');
                    $user['school_name_en'] = null;
                    $user['school_name_fr'] = null;
                    $user['school_code'] = null;
                    $user['school_logo_url'] = null;
                }
            } else {
                $user['school_name_en'] = null;
                $user['school_name_fr'] = null;
                $user['school_code'] = null;
                $user['school_logo_url'] = null;
            }
            
            // Get departments if staff
            if ($user['role'] === 'staff') {
                $deptStmt = $this->db->prepare(
                    "SELECT GROUP_CONCAT(DISTINCT d.name_en SEPARATOR ', ') AS departments
                     FROM staff_departments sd
                     JOIN departments d ON d.id = sd.department_id
                     WHERE sd.user_id = ?"
                );
                $deptStmt->execute([$user['id']]);
                $deptResult = $deptStmt->fetch();
                $user['departments'] = $deptResult['departments'] ?? null;
            } else {
                $user['departments'] = null;
            }
            
            $enrichedUsers[] = $user;
        }
        
        if (!empty($enrichedUsers)) {
            error_log('📊 First enriched user: ' . json_encode($enrichedUsers[0]));
        }
        
        $this->respond(200,true,'OK',['users'=>$enrichedUsers,'total'=>$total,'page'=>$page,'limit'=>$limit]);
    }

    public function createUser(): void {
        $data = json_decode(file_get_contents('php://input'),true)??[];
        $req  = ['first_name','last_name','email','username','password','role'];
        foreach ($req as $f) { if (empty($data[$f])) { $this->respond(400,false,"Field '$f' is required"); return; } }
        if (!in_array($data['role'],['staff','admin'])) { $this->respond(400,false,'Role must be staff or admin'); return; }
        if ($data['role'] === 'staff' && empty($data['school_id'])) {
            $this->respond(400,false,'School selection is required for staff accounts'); return;
        }

        if (!empty($data['school_id'])) {
            $schoolStmt = $this->db->prepare('SELECT id FROM schools WHERE id=?');
            $schoolStmt->execute([(int)$data['school_id']]);
            if (!$schoolStmt->fetchColumn()) {
                $this->respond(400,false,'Selected school does not exist');
                return;
            }
        }

        $chk = $this->db->prepare('SELECT id FROM users WHERE email=? OR username=?');
        $chk->execute([$data['email'],$data['username']]);
        if ($chk->fetch()) { $this->respond(409,false,'Email or username already exists'); return; }

        $hash = password_hash($data['password'],PASSWORD_BCRYPT,['cost'=>12]);
        $this->db->beginTransaction();
        try {
            $stmt = $this->db->prepare(
                'INSERT INTO users (username,email,password_hash,role,first_name,last_name,phone,language_pref,school_id,email_verified,is_active)
                 VALUES (?,?,?,?,?,?,?,?,?,1,1)'
            );
            $stmt->execute([
                $data['username'],$data['email'],$hash,$data['role'],
                $data['first_name'],$data['last_name'],$data['phone']??null,$data['language_pref']??'en',
                !empty($data['school_id']) ? (int)$data['school_id'] : null
            ]);
            $uid = (int)$this->db->lastInsertId();

            if ($data['role']==='staff' && !empty($data['department_id'])) {
                $ds = $this->db->prepare(
                    'INSERT INTO staff_departments (user_id,department_id,position,is_head) VALUES (?,?,?,?)'
                );
                $ds->execute([$uid,$data['department_id'],$data['position']??null,(int)($data['is_head']??0)]);
            }
            $this->db->commit();
            $this->respond(201,true,'User created successfully',['user_id'=>$uid]);
        } catch (Exception $e) {
            $this->db->rollBack();
            $this->respond(500,false,'Failed: '.$e->getMessage());
        }
    }

    public function updateUser(int $id): void {
        $data = json_decode(file_get_contents('php://input'),true)??[];
        
        // Log the incoming request
        error_log('🔍 updateUser called with ID: '.$id);
        error_log('📥 Received data: '.json_encode($data, JSON_PRETTY_PRINT));

        if (array_key_exists('password', $data) && trim((string)$data['password']) !== '') {
            $this->respond(403, false, 'Password cannot be updated by system admin');
            return;
        }
        
        $sets=[]; $params=[];
        // school_id is allowed for ALL roles so admin can assign school to students too
        $allowed=['first_name','last_name','phone','language_pref','is_active','school_id','role'];
        foreach ($allowed as $f) {
            if (array_key_exists($f, $data)) {
                $sets[]="$f=?";
                // Allow NULL to clear school_id
                $params[]= ($f === 'school_id' && $data[$f] === null) ? null : $data[$f];
                error_log('  ✅ Setting '.$f.' = '.($data[$f] ?? 'NULL'));
            }
        }
        if (empty($sets)) { error_log('❌ No fields to update'); $this->respond(400,false,'Nothing to update'); return; }
        $params[]=$id;
        
        $updateQuery = 'UPDATE users SET '.implode(',',$sets).' WHERE id=?';
        error_log('📤 Executing update query: '.$updateQuery);
        error_log('📋 Parameters: '.json_encode($params));
        
        $stmt = $this->db->prepare($updateQuery);
        $stmt->execute($params);
        error_log('✅ Update executed, affected rows: '.$stmt->rowCount());

        // Update department assignment if provided (clears old one first)
        if (array_key_exists('department_id', $data)) {
            error_log('🔄 Updating department assignment');
            $this->db->prepare('DELETE FROM staff_departments WHERE user_id=?')->execute([$id]);
            if (!empty($data['department_id'])) {
                $ds = $this->db->prepare('INSERT INTO staff_departments (user_id,department_id,position,is_head) VALUES (?,?,?,?)');
                $ds->execute([$id,$data['department_id'],$data['position']??null,(int)($data['is_head']??0)]);
                error_log('✅ Department assigned: '.$data['department_id']);
            }
        }

        // Return the updated user so the front-end can refresh its state
        $selectQuery = "SELECT u.id, u.username, u.email, u.first_name, u.last_name, u.role, u.phone, u.school_id, u.is_active, u.created_at, u.last_login,
                    sc.name_en AS school_name_en, sc.name_fr AS school_name_fr,
                    sc.code AS school_code, sc.logo_url AS school_logo_url
             FROM users u 
             LEFT JOIN schools sc ON sc.id = u.school_id
             WHERE u.id = ?";
        error_log('📤 Fetching updated user with query: '.$selectQuery);
        
        $updated = $this->db->prepare($selectQuery);
        $updated->execute([$id]);
        $result = $updated->fetch();
        
        error_log('✅ Updated user data: '.json_encode($result, JSON_PRETTY_PRINT));
        
        $this->respond(200,true,'User updated successfully',['user'=>$result]);
    }

    public function deleteUser(int $id): void {
        $this->db->prepare('UPDATE users SET deleted_at=NOW(),is_active=0 WHERE id=?')->execute([$id]);
        $this->respond(200,true,'User deactivated successfully');
    }

    public function getProfile(array $user): void {
        $stmt = $this->db->prepare(
            'SELECT u.id,u.username,u.email,u.first_name,u.last_name,u.phone,u.role,u.language_pref,u.last_login,u.created_at,
                    u.school_id, u.profile_picture_url,
                    s.student_id,s.academic_year,s.level,s.section,
                    sc.name_en AS school_name_en, sc.name_fr AS school_name_fr, sc.logo_url AS school_logo_url,
                    p.name_en AS program_name_en, p.name_fr AS program_name_fr
             FROM users u
             LEFT JOIN students s ON s.user_id=u.id
             LEFT JOIN schools sc ON sc.id=COALESCE(u.school_id, s.school_id)
             LEFT JOIN programs p ON p.id=s.program_id
             WHERE u.id=?'
        );
        $stmt->execute([$user['id']]);
        $profile = $stmt->fetch();
        if ($user['role']==='staff') {
            $ds = $this->db->prepare(
                'SELECT sd.*,d.name_en,d.name_fr,d.code FROM staff_departments sd JOIN departments d ON d.id=sd.department_id WHERE sd.user_id=?'
            );
            $ds->execute([$user['id']]);
            $profile['departments'] = $ds->fetchAll();
        }
        $this->respond(200,true,'OK',['profile'=>$profile]);
    }

    public function updateProfile(array $user): void {
        $data = json_decode(file_get_contents('php://input'),true)??[];
        $sets=[]; $params=[];
        foreach (['first_name','last_name','phone','language_pref'] as $f) {
            if (isset($data[$f])) { $sets[]="$f=?"; $params[]=$data[$f]; }
        }
        if (!empty($data['password'])) {
            if (empty($data['current_password'])) {
                $this->respond(400, false, 'Current password is required to change password');
                return;
            }
            $chk = $this->db->prepare('SELECT password_hash FROM users WHERE id=?');
            $chk->execute([$user['id']]);
            $currentHash = $chk->fetchColumn();
            if (!$currentHash || !password_verify($data['current_password'], $currentHash)) {
                $this->respond(400, false, 'Incorrect current password');
                return;
            }
            $sets[]='password_hash=?';
            $params[]=password_hash($data['password'],PASSWORD_BCRYPT,['cost'=>12]);
        }
        if (!empty($data['fcm_token'])) { $sets[]='fcm_token=?'; $params[]=$data['fcm_token']; }
        if (empty($sets)) { $this->respond(400,false,'Nothing to update'); return; }
        $params[]=$user['id'];
        $this->db->prepare('UPDATE users SET '.implode(',',$sets).' WHERE id=?')->execute($params);
        $this->respond(200,true,'Profile updated successfully');
    }

    public function updateProfilePicture(array $user): void {
        if (empty($_FILES['file'])) { $this->respond(400,false,'No file uploaded'); return; }
        $file = $_FILES['file'];
        $maxSize = 5 * 1024 * 1024; // 5MB
        if ($file['size'] > $maxSize) { $this->respond(400,false,'File exceeds 5MB limit'); return; }
        if ($file['error'] !== UPLOAD_ERR_OK) { $this->respond(400,false,'File upload error'); return; }

        $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
        $allowed = ['jpg','jpeg','png','gif','webp'];
        if (!in_array($ext, $allowed, true)) {
            $this->respond(400,false,'Invalid file type. Only JPG, PNG, GIF, and WEBP images are allowed.');
            return;
        }

        $uploadDir = __DIR__ . '/../uploads/profile_pics/';
        if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);

        $unique = uniqid('pfp_',true) . '.' . $ext;
        $destPath = $uploadDir . $unique;

        if (!move_uploaded_file($file['tmp_name'], $destPath)) {
            $this->respond(500,false,'Failed to save file'); return;
        }

        $stmt = $this->db->prepare('SELECT profile_picture_url FROM users WHERE id=?');
        $stmt->execute([$user['id']]);
        $oldPic = $stmt->fetchColumn();

        $relativePath = 'uploads/profile_pics/' . $unique;

        $update = $this->db->prepare('UPDATE users SET profile_picture_url=? WHERE id=?');
        $update->execute([$relativePath, $user['id']]);

        if ($oldPic && str_starts_with($oldPic, 'uploads/profile_pics/')) {
            $oldFullPath = __DIR__ . '/../' . $oldPic;
            if (file_exists($oldFullPath)) {
                @unlink($oldFullPath);
            }
        }

        $this->respond(200,true,'Profile picture updated successfully', ['profile_picture_url' => $relativePath]);
    }

    private function respond(int $code, bool $ok, string $msg, array $data=[]): void {
        http_response_code($code);
        $r=['success'=>$ok,'message'=>$msg]; if($data) $r['data']=$data; echo json_encode($r);
    }
}
