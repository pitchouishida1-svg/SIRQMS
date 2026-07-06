<?php
require 'backend/config/database.php';
$db = Database::getInstance()->getConnection();
$rows = $db->query("SELECT school_id, level, section, COUNT(*) as cnt FROM programs WHERE school_id IN (1,2,3) GROUP BY school_id, level, section ORDER BY school_id, level")->fetchAll(PDO::FETCH_ASSOC);
foreach ($rows as $r) {
    echo "School {$r['school_id']} | level={$r['level']} | section={$r['section']} | count={$r['cnt']}\n";
}
