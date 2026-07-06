<?php
require_once __DIR__ . '/../config/database.php';

class DepartmentController {
    private PDO $db;
    public function __construct() { $this->db = Database::getInstance()->getConnection(); }

    public function getAll(): void {
        $stmt = $this->db->query('SELECT * FROM departments WHERE is_active=1 ORDER BY name_en');
        $this->respond(200,true,'OK',['departments'=>$stmt->fetchAll()]);
    }

    public function getCategories(int $deptId): void {
        $where  = ['department_id=?','is_active=1'];
        $params = [$deptId];
        if (!empty($_GET['type'])) { $where[] = 'type=?'; $params[] = $_GET['type']; }
        $whereStr = implode(' AND ',$where);
        $stmt = $this->db->prepare("SELECT * FROM request_categories WHERE $whereStr ORDER BY type,name_en");
        $stmt->execute($params);
        $this->respond(200,true,'OK',['categories'=>$stmt->fetchAll()]);
    }

    public function getSchools(): void {
        $stmt = $this->db->query('SELECT * FROM schools WHERE is_active=1 ORDER BY name_en');
        $this->respond(200,true,'OK',['schools'=>$stmt->fetchAll()]);
    }

    public function getPrograms(int $schoolId): void {
        $params = [$schoolId];
        $where  = ['school_id=?','is_active=1'];
        if (!empty($_GET['section'])) { $where[] = 'section IN (?,\'both\')'; $params[] = $_GET['section']; }
        if (!empty($_GET['level'])) { $where[] = 'level=?'; $params[] = $_GET['level']; }
        $whereStr = implode(' AND ',$where);
        $stmt = $this->db->prepare("SELECT * FROM programs WHERE $whereStr ORDER BY name_en, name_fr");
        $stmt->execute($params);
        $this->respond(200,true,'OK',['programs'=>$stmt->fetchAll()]);
    }

    private function respond(int $code, bool $ok, string $msg, array $data=[]): void {
        http_response_code($code);
        $r = ['success'=>$ok,'message'=>$msg];
        if ($data) $r['data'] = $data;
        echo json_encode($r);
    }
}
