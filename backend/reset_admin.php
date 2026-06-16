<?php
require_once __DIR__ . '/config/database.php';
try {
    $db = Database::getInstance()->getConnection();
    $pwd = 'Admin@IUG2026';
    $hash = password_hash($pwd, PASSWORD_BCRYPT, ['cost'=>12]);
    $stmt = $db->prepare("UPDATE users SET password_hash=? WHERE username='admin'");
    $stmt->execute([$hash]);
    echo json_encode(['success'=>true,'password'=> $pwd, 'rows_updated' => $stmt->rowCount(), 'hash' => $hash]);
} catch (Exception $e) {
    echo json_encode(['success'=>false,'error'=>$e->getMessage()]);
}
