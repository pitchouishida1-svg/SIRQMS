<?php
require_once __DIR__ . '/../config/database.php';

class ReportController {
    private PDO $db;
    public function __construct() { $this->db = Database::getInstance()->getConnection(); }

    public function generate(array $user): void {
        $where  = ['t.deleted_at IS NULL'];
        $params = [];

        if (!empty($_GET['department_id'])) { $where[]='t.department_id=?'; $params[]=$_GET['department_id']; }
        if (!empty($_GET['start_date']))    { $where[]='t.created_at>=?';   $params[]=$_GET['start_date'].' 00:00:00'; }
        if (!empty($_GET['end_date']))      { $where[]='t.created_at<=?';   $params[]=$_GET['end_date'].' 23:59:59'; }
        if (!empty($_GET['type']))          { $where[]='t.type=?';          $params[]=$_GET['type']; }
        if (!empty($_GET['status']))        { $where[]='t.status=?';        $params[]=$_GET['status']; }
        if ($user['role']==='staff') {
            $ds = $this->db->prepare('SELECT department_id FROM staff_departments WHERE user_id=?');
            $ds->execute([$user['id']]);
            $dids = array_column($ds->fetchAll(),'department_id');
            if (!empty($dids)) {
                $pl = implode(',',array_fill(0,count($dids),'?'));
                $where[] = "t.department_id IN ($pl)";
                $params  = array_merge($params,$dids);
            }
            if (!empty($user['school_id'])) {
                $where[] = 't.student_id IN (SELECT u.id FROM users u LEFT JOIN students s ON s.user_id = u.id WHERE COALESCE(u.school_id, s.school_id) = ?)';
                $params[] = $user['school_id'];
            }
        }
        $ws = implode(' AND ',$where);

        // Summary totals
        $total = (int)$this->db->prepare("SELECT COUNT(*) FROM tickets t WHERE $ws")->execute($params) ? null : 0;
        $totStmt = $this->db->prepare("SELECT COUNT(*) FROM tickets t WHERE $ws"); $totStmt->execute($params);
        $total = (int)$totStmt->fetchColumn();

        // By status
        $byStatus = [];
        foreach (['pending','in_progress','resolved','rejected'] as $s) {
            $st = $this->db->prepare("SELECT COUNT(*) FROM tickets t WHERE $ws AND t.status=?");
            $st->execute(array_merge($params,[$s]));
            $byStatus[$s] = (int)$st->fetchColumn();
        }

        // By type
        $typeStmt = $this->db->prepare(
            "SELECT t.type, COUNT(*) AS count FROM tickets t WHERE $ws GROUP BY t.type"
        );
        $typeStmt->execute($params);
        $byType = $typeStmt->fetchAll();

        // By department
        $deptStmt = $this->db->prepare(
            "SELECT d.name_en,d.name_fr,d.code,COUNT(t.id) AS total,
                    SUM(t.status='resolved') AS resolved,
                    SUM(t.status='pending') AS pending
             FROM tickets t JOIN departments d ON d.id=t.department_id
             WHERE $ws GROUP BY d.id ORDER BY total DESC"
        );
        $deptStmt->execute($params);
        $byDept = $deptStmt->fetchAll();

        // By category
        $catStmt = $this->db->prepare(
            "SELECT c.name_en,c.name_fr,COUNT(t.id) AS count
             FROM tickets t JOIN request_categories c ON c.id=t.category_id
             WHERE $ws GROUP BY c.id ORDER BY count DESC LIMIT 10"
        );
        $catStmt->execute($params);
        $byCat = $catStmt->fetchAll();

        // Avg resolution time
        $avgStmt = $this->db->prepare(
            "SELECT ROUND(AVG(TIMESTAMPDIFF(HOUR,t.created_at,t.resolved_at)),1)
             FROM tickets t WHERE $ws AND t.resolved_at IS NOT NULL"
        );
        $avgStmt->execute($params);
        $avgHours = (float)($avgStmt->fetchColumn() ?? 0);

        // Resolution rate
        $rate = $total > 0 ? round((($byStatus['resolved']+$byStatus['rejected'])/$total)*100,1) : 0;

        // Monthly trend
        $monthStmt = $this->db->prepare(
            "SELECT DATE_FORMAT(t.created_at,'%Y-%m') AS month, COUNT(*) AS count
             FROM tickets t WHERE $ws GROUP BY month ORDER BY month ASC"
        );
        $monthStmt->execute($params);

        $this->respond(200,true,'Report generated',[
            'summary' => [
                'total'              => $total,
                'by_status'          => $byStatus,
                'resolution_rate'    => $rate,
                'avg_resolution_hrs' => $avgHours,
            ],
            'by_type'       => $byType,
            'by_department' => $byDept,
            'by_category'   => $byCat,
            'monthly_trend' => $monthStmt->fetchAll(),
            'generated_at'  => date('Y-m-d H:i:s'),
            'filters'       => $_GET,
        ]);
    }

    private function respond(int $code, bool $ok, string $msg, array $data=[]): void {
        http_response_code($code);
        $r=['success'=>$ok,'message'=>$msg]; if($data) $r['data']=$data; echo json_encode($r);
    }
}
