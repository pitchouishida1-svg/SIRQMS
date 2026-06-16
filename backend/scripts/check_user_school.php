<?php
// Usage: php check_user_school.php <email_or_id>
require_once __DIR__ . '/../config/database.php';

$arg = $argv[1] ?? null;
if (!$arg) {
    echo "Usage: php check_user_school.php <email_or_id>\n";
    echo "Example: php check_user_school.php staff@example.com\n";
    echo "Example (by id): php check_user_school.php 123\n";
    exit(1);
}

$db = Database::getInstance()->getConnection();

// If numeric, treat as id
if (is_numeric($arg)) {
    $stmt = $db->prepare('SELECT u.id,u.email,u.first_name,u.last_name,u.school_id, sc.code AS school_code, sc.name_en AS school_name FROM users u LEFT JOIN schools sc ON sc.id=u.school_id WHERE u.id=?');
    $stmt->execute([(int)$arg]);
} else {
    $stmt = $db->prepare('SELECT u.id,u.email,u.first_name,u.last_name,u.school_id, sc.code AS school_code, sc.name_en AS school_name FROM users u LEFT JOIN schools sc ON sc.id=u.school_id WHERE u.email=? OR u.username=? LIMIT 1');
    $stmt->execute([$arg, $arg]);
}

$row = $stmt->fetch(PDO::FETCH_ASSOC);
if (!$row) {
    echo "User not found for: {$arg}\n";
    exit(2);
}

echo "User: {$row['id']} | {$row['email']} | {$row['first_name']} {$row['last_name']}\n";
if ($row['school_id']) {
    echo "school_id: {$row['school_id']}\n";
    echo "school_code: " . ($row['school_code'] ?? 'NULL') . "\n";
    echo "school_name: " . ($row['school_name'] ?? 'NULL') . "\n";
} else {
    echo "school_id: NULL (Unassigned)\n";
}

// Print JSON as well
echo "\nJSON:\n" . json_encode($row, JSON_PRETTY_PRINT) . "\n";
