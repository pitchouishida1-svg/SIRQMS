<?php
require_once __DIR__ . '/backend/config/database.php';
try {
    $db = Database::getInstance()->getConnection();
    $stmt = $db->query("SELECT user_id, student_id, school_id, program_id, section, level, year_of_study FROM students");
    $students = $stmt->fetchAll(PDO::FETCH_ASSOC);
    foreach ($students as $s) {
        echo "User: {$s['user_id']}, SID: {$s['student_id']}, School: {$s['school_id']}, Prog: {$s['program_id']}, Section: {$s['section']}, Level: {$s['level']}, Year: {$s['year_of_study']}\n";
    }
} catch (Exception $e) {
    echo $e->getMessage();
}

