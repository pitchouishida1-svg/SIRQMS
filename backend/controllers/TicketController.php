<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/mail.php';
require_once __DIR__ . '/../middleware/AuthMiddleware.php';

class TicketController {
    private PDO $db;

    public function __construct() {
        $this->db = Database::getInstance()->getConnection();
    }

    public function create(array $user): void {
        $data = json_decode(file_get_contents('php://input'), true) ?? [];
        $required = ['department_id','category_id','title','description','type'];
        foreach ($required as $f) {
            if (empty($data[$f])) { $this->respond(400,false,"Field '$f' is required"); return; }
        }

        if (empty($user['name'])) {
            $uStmt = $this->db->prepare('SELECT CONCAT(first_name, \' \', last_name) AS name, language_pref FROM users WHERE id=?');
            $uStmt->execute([$user['id']]);
            $uData = $uStmt->fetch(PDO::FETCH_ASSOC);
            $user['name'] = $uData['name'] ?? 'Student';
            $user['language_pref'] = $uData['language_pref'] ?? 'en';
        } else {
            // we have name, but we still need language_pref if it wasn't in JWT
            $uStmt = $this->db->prepare('SELECT language_pref FROM users WHERE id=?');
            $uStmt->execute([$user['id']]);
            $user['language_pref'] = $uStmt->fetchColumn() ?: 'en';
        }

        // Generate ticket number via stored procedure
        $this->db->exec("CALL generate_ticket_number(@tkt)");
        $ticketNum = $this->db->query("SELECT @tkt")->fetchColumn();

        $acYear = $this->getAcademicYear();
        $stmt = $this->db->prepare(
            'INSERT INTO tickets (ticket_number,student_id,department_id,category_id,title,description,type,status,priority,academic_year)
             VALUES (?,?,?,?,?,?,?,\'pending\',?,?)'
        );
        $stmt->execute([
            $ticketNum, $user['id'], $data['department_id'], $data['category_id'],
            $data['title'], $data['description'], $data['type'],
            $data['priority'] ?? 'medium', $acYear
        ]);
        $ticketId = (int)$this->db->lastInsertId();

        // Notify department staff
        $this->notifyDeptStaff($data['department_id'], $ticketId, $ticketNum, $data['title'], $user);

        // Send email to student
        $langPref = $user['language_pref'] ?? 'en';
        $deptStmt = $this->db->prepare('SELECT name_en, name_fr FROM departments WHERE id=?');
        $deptStmt->execute([$data['department_id']]);
        $deptData = $deptStmt->fetch(PDO::FETCH_ASSOC);
        $deptName = str_starts_with($langPref, 'fr') ? ($deptData['name_fr'] ?? 'Département') : ($deptData['name_en'] ?? 'Department');
        $body = mailTemplateTicketCreated($user['name'], $ticketNum, $data['title'], $deptName, $langPref);
        $subject = str_starts_with($langPref, 'fr') ? "Ticket Soumis - $ticketNum" : "Ticket Submitted - $ticketNum";
        @sendMail($user['email'], $subject, $body);

        $ticket = $this->fetchTicket($ticketId);
        $this->respond(201,true,'Ticket created successfully', ['ticket'=>$ticket]);
    }

    public function getAll(array $user): void {
        $page   = max(1,(int)($_GET['page'] ?? 1));
        $limit  = min(50,(int)($_GET['limit'] ?? 20));
        $offset = ($page - 1) * $limit;

        $where  = ['t.deleted_at IS NULL'];
        $params = [];

        if ($user['role'] === 'student') {
            $where[] = 't.student_id = ?'; $params[] = $user['id'];
        } elseif ($user['role'] === 'staff') {
            $dStmt = $this->db->prepare('SELECT department_id FROM staff_departments WHERE user_id=?');
            $dStmt->execute([$user['id']]);
            $deptIds = array_column($dStmt->fetchAll(),'department_id');
            if (empty($deptIds)) { $this->respond(200,true,'No department assigned',['tickets'=>[],'total'=>0]); return; }
            $placeholders = implode(',',array_fill(0,count($deptIds),'?'));
            $where[] = "t.department_id IN ($placeholders)";
            $params = array_merge($params,$deptIds);
            if (!empty($user['school_id'])) {
                $where[] = 't.student_id IN (SELECT u.id FROM users u LEFT JOIN students s ON s.user_id = u.id WHERE COALESCE(u.school_id, s.school_id) = ?)';
                $params[] = $user['school_id'];
            }
        }
        // admin sees all

        if (!empty($_GET['status']))        { $where[] = 't.status = ?';        $params[] = $_GET['status']; }
        if (!empty($_GET['department_id'])) { $where[] = 't.department_id = ?'; $params[] = $_GET['department_id']; }
        if (!empty($_GET['type']))          { $where[] = 't.type = ?';           $params[] = $_GET['type']; }
        if (!empty($_GET['search'])) {
            $where[] = '(t.title LIKE ? OR t.ticket_number LIKE ?)';
            $params[] = '%'.$_GET['search'].'%'; $params[] = '%'.$_GET['search'].'%';
        }
        if (!empty($_GET['is_archived']))   { $where[] = 't.is_archived = ?';   $params[] = (int)$_GET['is_archived']; }
        else                                { $where[] = 't.is_archived = 0'; }

        $whereStr = implode(' AND ', $where);
        $countStmt = $this->db->prepare("SELECT COUNT(*) FROM tickets t WHERE $whereStr");
        $countStmt->execute($params);
        $total = (int)$countStmt->fetchColumn();

        $stmt = $this->db->prepare(
            "SELECT t.*, 
                    u.first_name, u.last_name, u.email,
                    d.name_en AS dept_name_en, d.name_fr AS dept_name_fr,
                    c.name_en AS cat_name_en, c.name_fr AS cat_name_fr,
                    CONCAT(su.first_name,' ',su.last_name) AS assigned_staff_name
             FROM tickets t
             JOIN users u ON u.id = t.student_id
             JOIN departments d ON d.id = t.department_id
             JOIN request_categories c ON c.id = t.category_id
             LEFT JOIN users su ON su.id = t.assigned_staff_id
             WHERE $whereStr
             ORDER BY t.created_at DESC
             LIMIT $limit OFFSET $offset"
        );
        $stmt->execute($params);
        $tickets = $stmt->fetchAll();

        $this->respond(200,true,'OK',['tickets'=>$tickets,'total'=>$total,'page'=>$page,'limit'=>$limit]);
    }

    public function getOne(array $user, int $id): void {
        $ticket = $this->fetchTicket($id);
        if (!$ticket) { $this->respond(404,false,'Ticket not found'); return; }

        // Students can only see their own
        if ($user['role']==='student' && (int)$ticket['student_id'] !== $user['id']) {
            $this->respond(403,false,'Access denied'); return;
        }

        // Staff can only access tickets in their departments and school
        if ($user['role']==='staff' && !$this->staffCanAccessTicket($ticket,$user)) {
            $this->respond(403,false,'Access denied'); return;
        }

        // Messages
        $mStmt = $this->db->prepare(
            "SELECT m.*, CONCAT(u.first_name,' ',u.last_name) AS sender_name, u.role AS sender_role
             FROM ticket_messages m JOIN users u ON u.id=m.sender_id
             WHERE m.ticket_id=? " . ($user['role']==='student' ? 'AND m.is_internal=0' : '') . "
             ORDER BY m.created_at ASC"
        );
        $mStmt->execute([$id]);
        $ticket['messages'] = $mStmt->fetchAll();

        // Attachments
        $aStmt = $this->db->prepare(
            'SELECT a.*, CONCAT(u.first_name,\' \',u.last_name) AS uploaded_by_name
             FROM attachments a JOIN users u ON u.id=a.uploaded_by
             WHERE a.ticket_id=? ORDER BY a.created_at ASC'
        );
        $aStmt->execute([$id]);
        $ticket['attachments'] = $aStmt->fetchAll();

        $this->respond(200,true,'OK',['ticket'=>$ticket]);
    }

    public function updateStatus(array $user, int $id): void {
        AuthMiddleware::requireRole($user,['staff','admin']);
        $data = json_decode(file_get_contents('php://input'), true) ?? [];
        $allowed = ['pending','in_progress','resolved','rejected'];
        if (empty($data['status']) || !in_array($data['status'],$allowed)) {
            $this->respond(400,false,'Invalid status'); return;
        }

        $ticket = $this->fetchTicket($id);
        if (!$ticket) { $this->respond(404,false,'Ticket not found'); return; }
        if ($user['role']==='staff' && !$this->staffCanAccessTicket($ticket,$user)) {
            $this->respond(403,false,'Access denied'); return;
        }

        $resolvedAt = in_array($data['status'],['resolved','rejected']) ? 'NOW()' : 'NULL';
        $stmt = $this->db->prepare(
            "UPDATE tickets SET status=?, assigned_staff_id=?, updated_at=NOW(), resolved_at=$resolvedAt WHERE id=?"
        );
        $stmt->execute([$data['status'], $user['id'], $id]);

        // Add internal message/reason
        if (!empty($data['message'])) {
            $mStmt = $this->db->prepare(
                'INSERT INTO ticket_messages (ticket_id,sender_id,message,is_internal) VALUES (?,?,?,0)'
            );
            $mStmt->execute([$id,$user['id'],$data['message']]);
        }

        // Log audit
        $this->logAudit($user['id'],'status_update','ticket',$id,
            ['status'=>$ticket['status']],['status'=>$data['status']]);

        // Notify student
        $this->createNotification(
            (int)$ticket['student_id'], $id, 'status_update',
            'Ticket Status Updated', 'Statut du Ticket Mis à Jour',
            "Your ticket {$ticket['ticket_number']} is now ".ucfirst(str_replace('_',' ',$data['status'])),
            "Votre ticket {$ticket['ticket_number']} est maintenant ".ucfirst(str_replace('_',' ',$data['status']))
        );

        // Email student
        $sStmt = $this->db->prepare('SELECT email, CONCAT(first_name,\' \',last_name) AS name, language_pref FROM users WHERE id=?');
        $sStmt->execute([$ticket['student_id']]);
        $student = $sStmt->fetch();
        if ($student) {
            $langPref = $student['language_pref'] ?? 'en';
            $body = mailTemplateStatusUpdate($student['name'],$ticket['ticket_number'],$data['status'],$data['message'] ?? '', $langPref);
            $subject = str_starts_with($langPref, 'fr') ? "Mise à jour du Ticket - {$ticket['ticket_number']}" : "Ticket Update - {$ticket['ticket_number']}";
            @sendMail($student['email'], $subject, $body);
        }

        $this->respond(200,true,'Status updated successfully');
    }

    public function addMessage(array $user, int $id): void {
        $data = json_decode(file_get_contents('php://input'), true) ?? [];
        if (empty($data['message'])) { $this->respond(400,false,'Message is required'); return; }

        $ticket = $this->fetchTicket($id);
        if (!$ticket) { $this->respond(404,false,'Ticket not found'); return; }
        if ($user['role']==='student' && (int)$ticket['student_id'] !== $user['id']) {
            $this->respond(403,false,'Access denied'); return;
        }
        if ($user['role']==='staff' && !$this->staffCanAccessTicket($ticket,$user)) {
            $this->respond(403,false,'Access denied'); return;
        }

        $isInternal = ($user['role']!=='student') && !empty($data['is_internal']) ? 1 : 0;
        $stmt = $this->db->prepare(
            'INSERT INTO ticket_messages (ticket_id,sender_id,message,is_internal) VALUES (?,?,?,?)'
        );
        $stmt->execute([$id,$user['id'],$data['message'],$isInternal]);
        $msgId = (int)$this->db->lastInsertId();

        // Notify the other party (if student sent → notify staff; if staff → notify student)
        if ($user['role']==='student') {
            $this->notifyDeptStaff($ticket['department_id'],$id,$ticket['ticket_number'],'New message from student',$user);
        } else {
            $this->createNotification(
                (int)$ticket['student_id'], $id, 'new_message',
                'New Reply on Your Ticket', 'Nouvelle Réponse sur Votre Ticket',
                "Staff replied to your ticket {$ticket['ticket_number']}",
                "Le personnel a répondu à votre ticket {$ticket['ticket_number']}"
            );
        }

        $this->respond(201,true,'Message sent',['message_id'=>$msgId]);
    }

    public function addAttachment(array $user, int $id): void {
        if (empty($_FILES['file'])) { $this->respond(400,false,'No file uploaded'); return; }
        $file   = $_FILES['file'];
        $maxSize = 10 * 1024 * 1024; // 10MB
        if ($file['size'] > $maxSize) { $this->respond(400,false,'File exceeds 10MB limit'); return; }
        if ($file['error'] !== UPLOAD_ERR_OK) { $this->respond(400,false,'File upload error'); return; }

        $uploadDir = __DIR__ . '/../uploads/';
        if (!is_dir($uploadDir)) mkdir($uploadDir, 0755, true);

        $ext      = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
        $unique   = uniqid('att_',true) . '.' . $ext;
        $destPath = $uploadDir . $unique;

        if (!move_uploaded_file($file['tmp_name'], $destPath)) {
            $this->respond(500,false,'Failed to save file'); return;
        }

        $stmt = $this->db->prepare(
            'INSERT INTO attachments (ticket_id,uploaded_by,file_name,file_path,file_type,file_size)
             VALUES (?,?,?,?,?,?)'
        );
        $stmt->execute([$id,$user['id'],$file['name'],'uploads/'.$unique,$file['type'],$file['size']]);
        $this->respond(201,true,'File uploaded',['file_name'=>$file['name'],'path'=>'uploads/'.$unique]);
    }

    public function remindStaff(array $user, int $id): void {
        // Only students can remind
        AuthMiddleware::requireRole($user, ['student']);

        $ticket = $this->fetchTicket($id);
        if (!$ticket) { $this->respond(404, false, 'Ticket not found'); return; }

        // Only owner can remind
        if ((int)$ticket['student_id'] !== $user['id']) {
            $this->respond(403, false, 'Access denied'); return;
        }

        // Only pending / in_progress tickets
        if (!in_array($ticket['status'], ['pending', 'in_progress'], true)) {
            $this->respond(400, false, 'You can only remind staff on pending or in-progress tickets'); return;
        }

        // 24-hour cooldown: check last reminder system message in ticket_messages
        $cooldownStmt = $this->db->prepare(
            "SELECT id FROM ticket_messages
             WHERE ticket_id = ? AND sender_id = ? AND message LIKE '⏰ Student sent a reminder%'
             AND created_at >= NOW() - INTERVAL 24 HOUR
             LIMIT 1"
        );
        $cooldownStmt->execute([$id, $user['id']]);
        if ($cooldownStmt->fetch()) {
            $this->respond(429, false, 'You already sent a reminder in the last 24 hours. Please wait before sending another.'); return;
        }

        // Fetch student name for notification message
        if (empty($user['name'])) {
            $uStmt = $this->db->prepare("SELECT CONCAT(first_name,' ',last_name) AS name FROM users WHERE id=?");
            $uStmt->execute([$user['id']]);
            $user['name'] = $uStmt->fetchColumn() ?: 'Student';
        }

        // Notify all department staff using 'system' type which is valid in the database enum constraint
        $sStmt = $this->db->prepare('SELECT user_id FROM staff_departments WHERE department_id=?');
        $sStmt->execute([$ticket['department_id']]);
        $staffList = $sStmt->fetchAll();
        foreach ($staffList as $s) {
            $this->createNotification(
                (int)$s['user_id'], $id, 'system',
                '⏰ Reminder: Pending Ticket', '⏰ Rappel : Ticket en Attente',
                "Student {$user['name']} is requesting a follow-up on ticket {$ticket['ticket_number']}: {$ticket['title']}",
                "L'étudiant {$user['name']} demande un suivi sur le ticket {$ticket['ticket_number']} : {$ticket['title']}"
            );
        }

        // Insert a visible system message in the thread
        $systemMsg = '⏰ Student sent a reminder to department staff. Staff will respond shortly.';
        $msgStmt = $this->db->prepare(
            'INSERT INTO ticket_messages (ticket_id, sender_id, message, is_internal) VALUES (?, ?, ?, 0)'
        );
        $msgStmt->execute([$id, $user['id'], $systemMsg]);

        $this->logAudit($user['id'], 'remind_staff', 'ticket', $id, [], ['action' => 'reminder_sent']);

        $this->respond(200, true, 'Reminder sent to department staff successfully');
    }

    public function delete(array $user, int $id): void {
        $ticket = $this->fetchTicket($id);
        if (!$ticket) { $this->respond(404,false,'Ticket not found'); return; }

        if ($user['role'] === 'student' && (int)$ticket['student_id'] !== $user['id']) {
            $this->respond(403,false,'Access denied'); return;
        }

        try {
            $this->db->beginTransaction();

            // 1. Delete physical attachment files if any
            $aStmt = $this->db->prepare('SELECT file_path FROM attachments WHERE ticket_id=?');
            $aStmt->execute([$id]);
            $attachments = $aStmt->fetchAll();
            foreach ($attachments as $att) {
                $filePath = __DIR__ . '/../' . $att['file_path'];
                if (file_exists($filePath)) {
                    @unlink($filePath);
                }
            }

            // 2. Cascade delete related records
            $this->db->prepare('DELETE FROM attachments WHERE ticket_id=?')->execute([$id]);
            $this->db->prepare('DELETE FROM ticket_messages WHERE ticket_id=?')->execute([$id]);
            $this->db->prepare('DELETE FROM notifications WHERE ticket_id=?')->execute([$id]);

            // 3. Delete the ticket
            $stmt = $this->db->prepare('DELETE FROM tickets WHERE id=?');
            $stmt->execute([$id]);

            $this->logAudit($user['id'], 'delete', 'ticket', $id, ['ticket_number'=>$ticket['ticket_number']], ['action'=>'hard_delete']);

            $this->db->commit();
            $this->respond(200,true,'Ticket deleted successfully');
        } catch (Exception $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            $this->respond(500,false,'Failed to delete ticket: ' . $e->getMessage());
        }
    }

    // ── Helpers ────────────────────────────────────────────────────────────
    private function fetchTicket(int $id): array|false {
        $stmt = $this->db->prepare(
            "SELECT t.*,
                    CONCAT(u.first_name,' ',u.last_name) AS student_name, u.email AS student_email,
                    d.name_en AS dept_name_en, d.name_fr AS dept_name_fr, d.code AS dept_code,
                    c.name_en AS cat_name_en, c.name_fr AS cat_name_fr, c.type AS cat_type,
                    CONCAT(su.first_name,' ',su.last_name) AS assigned_staff_name
             FROM tickets t
             JOIN users u ON u.id=t.student_id
             JOIN departments d ON d.id=t.department_id
             JOIN request_categories c ON c.id=t.category_id
             LEFT JOIN users su ON su.id=t.assigned_staff_id
             WHERE t.id=? AND t.deleted_at IS NULL"
        );
        $stmt->execute([$id]);
        return $stmt->fetch();
    }

    private function notifyDeptStaff(int $deptId, int $ticketId, string $ticketNum, string $title, array $fromUser): void {
        $sStmt = $this->db->prepare('SELECT user_id FROM staff_departments WHERE department_id=?');
        $sStmt->execute([$deptId]);
        $staffList = $sStmt->fetchAll();
        foreach ($staffList as $s) {
            $this->createNotification(
                (int)$s['user_id'], $ticketId, 'ticket_created',
                'New Ticket Received', 'Nouveau Ticket Reçu',
                "New ticket $ticketNum: $title from {$fromUser['name']}",
                "Nouveau ticket $ticketNum: $title de {$fromUser['name']}"
            );
        }
    }

    private function createNotification(int $userId, int $ticketId, string $type,
        string $titleEn, string $titleFr, string $msgEn, string $msgFr): void {
        $stmt = $this->db->prepare(
            'INSERT INTO notifications (user_id,ticket_id,type,title_en,title_fr,message_en,message_fr)
             VALUES (?,?,?,?,?,?,?)'
        );
        $stmt->execute([$userId,$ticketId,$type,$titleEn,$titleFr,$msgEn,$msgFr]);
    }

    private function staffCanAccessTicket(array $ticket, array $user): bool {
        $dStmt = $this->db->prepare('SELECT department_id FROM staff_departments WHERE user_id=?');
        $dStmt->execute([$user['id']]);
        $deptIds = array_column($dStmt->fetchAll(),'department_id');
        if (empty($deptIds) || !in_array($ticket['department_id'],$deptIds, true)) {
            return false;
        }
        if (!empty($user['school_id'])) {
            $sStmt = $this->db->prepare(
                'SELECT 1 FROM users u 
                 LEFT JOIN students s ON s.user_id = u.id 
                 WHERE u.id=? AND COALESCE(u.school_id, s.school_id)=?'
            );
            $sStmt->execute([$ticket['student_id'], $user['school_id']]);
            if (!$sStmt->fetch()) {
                return false;
            }
        }
        return true;
    }

    private function logAudit(int $userId, string $action, string $entity, int $entityId,
        array $old=[], array $new=[]): void {
        $stmt = $this->db->prepare(
            'INSERT INTO audit_log (user_id,action,entity_type,entity_id,old_value,new_value,ip_address)
             VALUES (?,?,?,?,?,?,?)'
        );
        $stmt->execute([$userId,$action,$entity,$entityId,json_encode($old),json_encode($new),$_SERVER['REMOTE_ADDR']??null]);
    }

    private function getAcademicYear(): string {
        $y = (int)date('Y'); $m = (int)date('n');
        return $m >= 9 ? "$y-".($y+1) : ($y-1)."-$y";
    }

    private function respond(int $code, bool $ok, string $msg, array $data=[]): void {
        http_response_code($code);
        $r = ['success'=>$ok,'message'=>$msg];
        if ($data) $r['data'] = $data;
        echo json_encode($r);
    }
}
