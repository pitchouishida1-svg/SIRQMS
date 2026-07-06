<?php
require_once __DIR__ . '/../config/database.php';

class DashboardController {
    private PDO $db;
    public function __construct() { $this->db = Database::getInstance()->getConnection(); }

    public function studentDashboard(array $user): void {
        $uid = $user['id'];
        $stats = [];
        foreach (['pending','in_progress','resolved','rejected'] as $status) {
            $s = $this->db->prepare('SELECT COUNT(*) FROM tickets WHERE student_id=? AND status=? AND is_archived=0 AND deleted_at IS NULL');
            $s->execute([$uid,$status]);
            $stats[$status] = (int)$s->fetchColumn();
        }
        $total = $this->db->prepare('SELECT COUNT(*) FROM tickets WHERE student_id=? AND deleted_at IS NULL');
        $total->execute([$uid]);
        $stats['total'] = (int)$total->fetchColumn();

        // Recent 5 tickets
        $recent = $this->db->prepare(
            'SELECT t.id,t.ticket_number,t.title,t.status,t.type,t.created_at,t.updated_at,
                    d.name_en AS dept_name_en, d.name_fr AS dept_name_fr
             FROM tickets t JOIN departments d ON d.id=t.department_id
             WHERE t.student_id=? AND t.deleted_at IS NULL
             ORDER BY t.updated_at DESC LIMIT 5'
        );
        $recent->execute([$uid]);

        // Unread notifications
        $notif = $this->db->prepare('SELECT COUNT(*) FROM notifications WHERE user_id=? AND is_read=0');
        $notif->execute([$uid]);

        $schoolStmt = $this->db->prepare(
            'SELECT sc.id, sc.code, sc.name_en, sc.name_fr, sc.logo_url
             FROM schools sc
             JOIN users u ON sc.id = COALESCE(u.school_id, (SELECT school_id FROM students WHERE user_id = u.id LIMIT 1))
             WHERE u.id=? LIMIT 1'
        );
        $schoolStmt->execute([$uid]);
        $school = $schoolStmt->fetch() ?: null;

        $programStmt = $this->db->prepare(
            'SELECT p.id, p.code, p.name_en, p.name_fr, p.level
             FROM programs p
             JOIN students s ON p.id = s.program_id
             WHERE s.user_id = ? LIMIT 1'
        );
        $programStmt->execute([$uid]);
        $program = $programStmt->fetch() ?: null;

        $this->respond(200,true,'OK',[
            'stats'            => $stats,
            'recent_tickets'   => $recent->fetchAll(),
            'unread_notifications' => (int)$notif->fetchColumn(),
            'school'           => $school,
            'program'          => $program,
        ]);
    }

    public function adminDashboard(array $user): void {
        // Total tickets
        $total = (int)$this->db->query('SELECT COUNT(*) FROM tickets WHERE deleted_at IS NULL')->fetchColumn();

        // By status
        $byStatus = [];
        foreach (['pending','in_progress','resolved','rejected'] as $s) {
            $st = $this->db->prepare('SELECT COUNT(*) FROM tickets WHERE status=? AND deleted_at IS NULL');
            $st->execute([$s]);
            $byStatus[$s] = (int)$st->fetchColumn();
        }

        // By department
        $deptStmt = $this->db->query(
            'SELECT d.id, d.name_en, d.name_fr,
                    COUNT(t.id) AS total,
                    SUM(t.status=\'pending\') AS pending,
                    SUM(t.status=\'in_progress\') AS in_progress,
                    SUM(t.status=\'resolved\') AS resolved,
                    SUM(t.status=\'rejected\') AS rejected
             FROM departments d LEFT JOIN tickets t ON t.department_id=d.id AND t.deleted_at IS NULL
             GROUP BY d.id ORDER BY total DESC'
        );

        // By school
        $schoolStmt = $this->db->query(
            'SELECT sc.id, sc.code, sc.name_en, sc.name_fr, sc.logo_url,
                    COUNT(t.id) AS total,
                    SUM(t.status=\'pending\') AS pending,
                    SUM(t.status=\'in_progress\') AS in_progress,
                    SUM(t.status=\'resolved\') AS resolved,
                    SUM(t.status=\'rejected\') AS rejected
             FROM schools sc
             LEFT JOIN (
                 SELECT COALESCE(u2.school_id, s2.school_id) AS resolved_school_id, t2.id, t2.status, t2.deleted_at
                 FROM tickets t2
                 JOIN users u2 ON u2.id = t2.student_id
                 LEFT JOIN students s2 ON s2.user_id = u2.id
             ) t ON t.resolved_school_id = sc.id AND t.deleted_at IS NULL
             GROUP BY sc.id ORDER BY total DESC'
        );

        // Avg resolution time (hours)
        $avgRes = $this->db->query(
            'SELECT ROUND(AVG(TIMESTAMPDIFF(HOUR,created_at,resolved_at)),1) FROM tickets
             WHERE status IN (\'resolved\',\'rejected\') AND resolved_at IS NOT NULL'
        )->fetchColumn();

        // Resolution rate
        $resolved = $byStatus['resolved'] + $byStatus['rejected'];
        $rate     = $total > 0 ? round(($resolved/$total)*100,1) : 0;

        // Recent activity (last 10 ticket changes)
        $activity = $this->db->query(
            'SELECT t.ticket_number,t.status,t.updated_at,
                    CONCAT(u.first_name,\' \',u.last_name) AS student_name,
                    d.name_en AS dept_name
             FROM tickets t JOIN users u ON u.id=t.student_id JOIN departments d ON d.id=t.department_id
             WHERE t.deleted_at IS NULL ORDER BY t.updated_at DESC LIMIT 10'
        )->fetchAll();

        // Monthly stats (last 6 months)
        $monthly = $this->db->query(
            'SELECT DATE_FORMAT(created_at,\'%Y-%m\') AS month, COUNT(*) AS count
             FROM tickets WHERE created_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH) AND deleted_at IS NULL
             GROUP BY month ORDER BY month ASC'
        )->fetchAll();

        $this->respond(200,true,'OK',[
            'total_tickets'       => $total,
            'by_status'           => $byStatus,
            'by_department'       => $deptStmt->fetchAll(),
            'by_school'           => $schoolStmt->fetchAll(),
            'avg_resolution_hours'=> (float)($avgRes ?? 0),
            'resolution_rate'     => $rate,
            'recent_activity'     => $activity,
            'monthly_stats'       => $monthly,
        ]);
    }

    public function staffDashboard(array $user): void {
        $schoolId = $user['school_id'] ?? null;
        if (!$schoolId) {
            $this->respond(400,false,'Staff member has no school assigned');
            return;
        }

        // Get staff's departments first
        $staffDeptStmt = $this->db->prepare(
            'SELECT sd.department_id, d.name_en, d.name_fr, sd.position, sd.is_head
             FROM staff_departments sd JOIN departments d ON d.id=sd.department_id
             WHERE sd.user_id=?'
        );
        $staffDeptStmt->execute([$user['id']]);
        $staffDepartments = $staffDeptStmt->fetchAll();

        $deptIds = array_column($staffDepartments, 'department_id');

        if (empty($deptIds)) {
            // Return empty stats if no departments are assigned
            $schoolStmt = $this->db->prepare('SELECT id,code,name_en,name_fr,logo_url FROM schools WHERE id=?');
            $schoolStmt->execute([$schoolId]);
            $school = $schoolStmt->fetch() ?: null;

            $this->respond(200,true,'OK',[
                'school'              => $school,
                'departments'         => [],
                'total_tickets'       => 0,
                'by_status'           => ['pending'=>0,'in_progress'=>0,'resolved'=>0,'rejected'=>0],
                'by_department'       => [],
                'avg_resolution_hours'=> 0.0,
                'resolution_rate'     => 0.0,
                'recent_activity'     => [],
            ]);
            return;
        }

        $placeholders = implode(',', array_fill(0, count($deptIds), '?'));

        // Total tickets for assigned departments
        $totalStmt = $this->db->prepare(
            "SELECT COUNT(t.id) FROM tickets t
             JOIN users u ON u.id=t.student_id
             LEFT JOIN students s ON s.user_id=u.id
             WHERE COALESCE(u.school_id, s.school_id)=? AND t.department_id IN ($placeholders) AND t.deleted_at IS NULL"
        );
        $totalStmt->execute(array_merge([$schoolId], $deptIds));
        $total = (int)$totalStmt->fetchColumn();

        // Stats by status for assigned departments
        $byStatus = [];
        foreach (['pending','in_progress','resolved','rejected'] as $status) {
            $st = $this->db->prepare(
                "SELECT COUNT(t.id) FROM tickets t
                 JOIN users u ON u.id=t.student_id
                 LEFT JOIN students s ON s.user_id=u.id
                 WHERE COALESCE(u.school_id, s.school_id)=? AND t.status=? AND t.department_id IN ($placeholders) AND t.deleted_at IS NULL"
            );
            $st->execute(array_merge([$schoolId, $status], $deptIds));
            $byStatus[$status] = (int)$st->fetchColumn();
        }

        // Tickets by department (only for staff's departments, preserving zero-count departments)
        $deptStmt = $this->db->prepare(
            "SELECT d.id, d.name_en, d.name_fr,
                    COUNT(t.id) AS total,
                    COALESCE(SUM(t.status='pending'), 0) AS pending,
                    COALESCE(SUM(t.status='in_progress'), 0) AS in_progress,
                    COALESCE(SUM(t.status='resolved'), 0) AS resolved,
                    COALESCE(SUM(t.status='rejected'), 0) AS rejected
             FROM departments d
             LEFT JOIN tickets t ON t.department_id=d.id AND t.deleted_at IS NULL
                 AND t.student_id IN (
                     SELECT u2.id FROM users u2 LEFT JOIN students s2 ON s2.user_id=u2.id
                     WHERE COALESCE(u2.school_id, s2.school_id)=?
                 )
             WHERE d.id IN ($placeholders)
             GROUP BY d.id ORDER BY total DESC"
        );
        $deptStmt->execute(array_merge([$schoolId], $deptIds));

        // Average resolution time for tickets in assigned departments
        $avgResStmt = $this->db->prepare(
            "SELECT ROUND(AVG(TIMESTAMPDIFF(HOUR,t.created_at,t.resolved_at)),1) FROM tickets t
             JOIN users u ON u.id=t.student_id
             LEFT JOIN students s ON s.user_id=u.id
             WHERE COALESCE(u.school_id, s.school_id)=? AND t.department_id IN ($placeholders) AND t.status IN ('resolved','rejected') AND t.resolved_at IS NOT NULL"
        );
        $avgResStmt->execute(array_merge([$schoolId], $deptIds));
        $avgRes = $avgResStmt->fetchColumn();

        $resolved = $byStatus['resolved'] + $byStatus['rejected'];
        $rate     = $total > 0 ? round(($resolved/$total)*100,1) : 0;

        // Recent activity in assigned departments
        $activityStmt = $this->db->prepare(
            "SELECT t.ticket_number,t.status,t.updated_at,
                    CONCAT(u.first_name,' ',u.last_name) AS student_name,
                    d.name_en AS dept_name
             FROM tickets t
             JOIN users u ON u.id=t.student_id
             JOIN departments d ON d.id=t.department_id
             LEFT JOIN students s ON s.user_id=u.id
             WHERE COALESCE(u.school_id, s.school_id)=? AND t.department_id IN ($placeholders) AND t.deleted_at IS NULL
             ORDER BY t.updated_at DESC LIMIT 10"
        );
        $activityStmt->execute(array_merge([$schoolId], $deptIds));

        $schoolStmt = $this->db->prepare('SELECT id,code,name_en,name_fr,logo_url FROM schools WHERE id=?');
        $schoolStmt->execute([$schoolId]);
        $school = $schoolStmt->fetch() ?: null;

        $this->respond(200,true,'OK',[
            'school'              => $school,
            'departments'         => $staffDepartments,
            'total_tickets'       => $total,
            'by_status'           => $byStatus,
            'by_department'       => $deptStmt->fetchAll(),
            'avg_resolution_hours'=> (float)($avgRes ?? 0),
            'resolution_rate'     => $rate,
            'recent_activity'     => $activityStmt->fetchAll(),
        ]);
    }

    private function respond(int $code, bool $ok, string $msg, array $data=[]): void {
        http_response_code($code);
        $r=['success'=>$ok,'message'=>$msg]; if($data) $r['data']=$data; echo json_encode($r);
    }
}
