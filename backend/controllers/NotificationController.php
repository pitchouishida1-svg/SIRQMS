<?php
require_once __DIR__ . '/../config/database.php';

class NotificationController {
    private PDO $db;
    public function __construct() { $this->db = Database::getInstance()->getConnection(); }

    public function getAll(array $user): void {
        $page   = max(1,(int)($_GET['page']??1));
        $limit  = min(50,(int)($_GET['limit']??20));
        $offset = ($page-1)*$limit;
        $stmt = $this->db->prepare(
            'SELECT n.*, t.ticket_number FROM notifications n
             LEFT JOIN tickets t ON t.id=n.ticket_id
             WHERE n.user_id=? ORDER BY n.created_at DESC LIMIT '.$limit.' OFFSET '.$offset
        );
        $stmt->execute([$user['id']]);
        $notes = $stmt->fetchAll();
        $unread = $this->db->prepare('SELECT COUNT(*) FROM notifications WHERE user_id=? AND is_read=0');
        $unread->execute([$user['id']]);
        $this->respond(200,true,'OK',['notifications'=>$notes,'unread_count'=>(int)$unread->fetchColumn()]);
    }

    public function markRead(array $user, int $id): void {
        $stmt = $this->db->prepare('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?');
        $stmt->execute([$id,$user['id']]);
        $this->respond(200,true,'Marked as read');
    }

    public function markAllRead(array $user): void {
        $stmt = $this->db->prepare('UPDATE notifications SET is_read=1 WHERE user_id=?');
        $stmt->execute([$user['id']]);
        $this->respond(200,true,'All notifications marked as read');
    }

    private function respond(int $code, bool $ok, string $msg, array $data=[]): void {
        http_response_code($code);
        $r=['success'=>$ok,'message'=>$msg]; if($data) $r['data']=$data; echo json_encode($r);
    }
}
