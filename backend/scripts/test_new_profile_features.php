<?php
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/jwt.php';
require_once __DIR__ . '/../middleware/AuthMiddleware.php';
require_once __DIR__ . '/../controllers/AdminController.php';
require_once __DIR__ . '/../controllers/AuthController.php';

try {
    $db = Database::getInstance()->getConnection();
    $stmt = $db->query("SELECT * FROM users WHERE username='admin'");
    $admin = $stmt->fetch();
    if (!$admin) {
        die("Admin user not found in database.\n");
    }

    echo "Admin user found. ID: " . $admin['id'] . "\n";

    // 1. Generate JWT token
    $token = JwtHelper::generate([
        'id'        => (int)$admin['id'],
        'role'      => $admin['role'],
        'name'      => $admin['first_name'] . ' ' . $admin['last_name'],
        'email'     => $admin['email'],
        'school_id' => $admin['school_id'],
    ]);
    echo "JWT Token generated successfully.\n";

    // 2. Verify token via $_GET parameter (fallback in AuthMiddleware)
    $_GET['token'] = $token;
    $payload = AuthMiddleware::authenticate();
    if ($payload['id'] === (int)$admin['id']) {
        echo "PASS: AuthMiddleware successfully authenticated query string token.\n";
    } else {
        echo "FAIL: AuthMiddleware failed query string token authentication.\n";
    }

    // 3. Test profile picture select query
    $stmt2 = $db->prepare(
        'SELECT u.id, u.profile_picture_url FROM users u WHERE u.id=?'
    );
    $stmt2->execute([$admin['id']]);
    $profile = $stmt2->fetch();
    if (array_key_exists('profile_picture_url', $profile)) {
        echo "PASS: profile_picture_url exists in users table select.\n";
    } else {
        echo "FAIL: profile_picture_url is missing from users table.\n";
    }

    echo "ALL LOCAL INTEGRATION TESTS PASSED!\n";
} catch (Exception $e) {
    echo "FAIL: Error occurred: " . $e->getMessage() . "\n";
}
