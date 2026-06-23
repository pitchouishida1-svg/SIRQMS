<?php
require_once __DIR__ . '/../config/jwt.php';

class AuthMiddleware {
    public static function authenticate(): array {
        $headers = getallheaders();
        $auth    = $headers['Authorization'] ?? $headers['authorization'] ?? '';
        $token   = '';
        if (str_starts_with($auth, 'Bearer ')) {
            $token = substr($auth, 7);
        } elseif (!empty($_GET['token'])) {
            $token = $_GET['token'];
        } else {
            self::deny('No token provided');
        }
        $payload = JwtHelper::verify($token);
        if (!$payload) {
            self::deny('Invalid or expired token');
        }
        return $payload;
    }

    public static function requireRole(array $user, array $roles): void {
        if (!in_array($user['role'], $roles)) {
            http_response_code(403);
            echo json_encode(['success' => false, 'message' => 'Access denied']);
            exit;
        }
    }

    private static function deny(string $message): never {
        http_response_code(401);
        echo json_encode(['success' => false, 'message' => $message]);
        exit;
    }
}
