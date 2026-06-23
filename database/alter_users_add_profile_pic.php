<?php
require_once __DIR__ . '/../backend/config/database.php';

try {
    $db = Database::getInstance()->getConnection();
    // Check if the column profile_picture_url already exists
    $q = $db->query("SHOW COLUMNS FROM users LIKE 'profile_picture_url'");
    if ($q->fetch() === false) {
        $db->exec("ALTER TABLE users ADD COLUMN profile_picture_url VARCHAR(500) NULL DEFAULT NULL AFTER language_pref");
        echo "Column 'profile_picture_url' added successfully.\n";
    } else {
        echo "Column 'profile_picture_url' already exists.\n";
    }
} catch (Exception $e) {
    echo "Error: " . $e->getMessage() . "\n";
}
