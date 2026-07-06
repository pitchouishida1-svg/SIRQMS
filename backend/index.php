<?php
// ─── CORS Headers ────────────────────────────────────────────────────────────
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200); exit;
}

// ─── Autoload config & middleware ────────────────────────────────────────────
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/config/jwt.php';
require_once __DIR__ . '/config/mail.php';
require_once __DIR__ . '/middleware/AuthMiddleware.php';
require_once __DIR__ . '/controllers/AuthController.php';
require_once __DIR__ . '/controllers/TicketController.php';
require_once __DIR__ . '/controllers/DepartmentController.php';
require_once __DIR__ . '/controllers/NotificationController.php';
require_once __DIR__ . '/controllers/DashboardController.php';
require_once __DIR__ . '/controllers/AdminController.php';
require_once __DIR__ . '/controllers/ReportController.php';

// ─── Parse request ───────────────────────────────────────────────────────────
$method = $_SERVER['REQUEST_METHOD'];
$uri    = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$uri    = rtrim($uri, '/');

// Strip subfolder if running inside XAMPP htdocs/sirqms/backend
$uri = preg_replace('#^/sirqms/backend#', '', $uri);
$uri = preg_replace('#^/api#', '', $uri);

$segments = array_values(array_filter(explode('/', $uri)));

// ─── Helper ──────────────────────────────────────────────────────────────────
function notFound(): void {
    http_response_code(404);
    echo json_encode(['success' => false, 'message' => 'Endpoint not found']);
    exit;
}

// ─── Route matching ──────────────────────────────────────────────────────────
try {
    // AUTH routes (public)
    if ($segments[0] === 'auth') {
        $auth = new AuthController();
        // Public auth routes (no token needed)
        if (in_array([$method, $segments[1] ?? ''], [
            ['POST', 'register'],
            ['POST', 'login'],
            ['POST', 'logout'],
            ['POST', 'send-otp'],
            ['POST', 'verify-otp'],
            ['POST', 'set-password'],
            ['POST', 'forgot-password'],
            ['POST', 'reset-password'],
        ], true)) {
            match ([$method, $segments[1] ?? '']) {
                ['POST', 'register']        => $auth->register(),
                ['POST', 'login']           => $auth->login(),
                ['POST', 'logout']          => $auth->logout(),
                ['POST', 'send-otp']        => $auth->sendOtp(),
                ['POST', 'verify-otp']      => $auth->verifyOtp(),
                ['POST', 'set-password']    => $auth->setPassword(),
                ['POST', 'forgot-password'] => $auth->forgotPassword(),
                ['POST', 'reset-password']  => $auth->resetPassword(),
                default                     => notFound(),
            };
            exit;
        }
        // Protected auth routes
        $user = AuthMiddleware::authenticate();
        if ($method === 'GET' && ($segments[1] ?? '') === 'me') {
            $auth->me($user);
            exit;
        }
        notFound();
        exit;
    }


    // SCHOOLS & PROGRAMS (public for registration)
    if ($segments[0] === 'schools') {
        $dc = new DepartmentController();
        if (!isset($segments[1])) {
            if ($method === 'GET') { $dc->getSchools(); exit; }
        }
        if (isset($segments[1]) && isset($segments[2]) && $segments[2] === 'programs') {
            if ($method === 'GET') { $dc->getPrograms((int)$segments[1]); exit; }
        }
        notFound();
    }

    // All other routes require authentication
    $user = AuthMiddleware::authenticate();

    // DEPARTMENTS
    if ($segments[0] === 'departments') {
        $dc = new DepartmentController();
        if (!isset($segments[1])) {
            if ($method === 'GET') { $dc->getAll(); exit; }
        }
        if (isset($segments[1]) && isset($segments[2]) && $segments[2] === 'categories') {
            if ($method === 'GET') { $dc->getCategories((int)$segments[1]); exit; }
        }
        notFound();
    }

    // TICKETS
    if ($segments[0] === 'tickets') {
        $tc = new TicketController();
        if (!isset($segments[1])) {
            match ($method) {
                'GET'  => $tc->getAll($user),
                'POST' => $tc->create($user),
                default => notFound(),
            };
            exit;
        }
        $ticketId = (int)$segments[1];
        if (!isset($segments[2])) {
            match ($method) {
                'GET'    => $tc->getOne($user, $ticketId),
                'DELETE' => $tc->delete($user, $ticketId),
                default  => notFound(),
            };
            exit;
        }
        match ([$method, $segments[2]]) {
            ['PUT',  'status']      => $tc->updateStatus($user, $ticketId),
            ['POST', 'messages']    => $tc->addMessage($user, $ticketId),
            ['POST', 'attachments'] => $tc->addAttachment($user, $ticketId),
            ['POST', 'remind']      => $tc->remindStaff($user, $ticketId),
            default                 => notFound(),
        };
        exit;
    }

    // NOTIFICATIONS
    if ($segments[0] === 'notifications') {
        $nc = new NotificationController();
        if (!isset($segments[1])) {
            match ($method) {
                'GET' => $nc->getAll($user),
                default => notFound(),
            };
            exit;
        }
        if ($segments[1] === 'read-all' && $method === 'PUT') { $nc->markAllRead($user); exit; }
        if (is_numeric($segments[1]) && isset($segments[2]) && $segments[2] === 'read' && $method === 'PUT') {
            $nc->markRead($user, (int)$segments[1]); exit;
        }
        notFound();
    }

    // DASHBOARD
    if ($segments[0] === 'dashboard') {
        $dc = new DashboardController();
        match ([$method, $segments[1] ?? '']) {
            ['GET', 'student'] => $dc->studentDashboard($user),
            ['GET', 'admin']   => $dc->adminDashboard($user),
            ['GET', 'staff']   => $dc->staffDashboard($user),
            default            => notFound(),
        };
        exit;
    }

    // REPORTS
    if ($segments[0] === 'reports') {
        AuthMiddleware::requireRole($user, ['staff', 'admin']);
        $rc = new ReportController();
        if ($method === 'GET') { $rc->generate($user); exit; }
        notFound();
    }

    // ADMIN / USER MANAGEMENT
    if ($segments[0] === 'admin') {
        AuthMiddleware::requireRole($user, ['admin']);
        $ac = new AdminController();
        if ($segments[1] === 'users') {
            if (!isset($segments[2])) {
                match ($method) {
                    'GET'  => $ac->getUsers(),
                    'POST' => $ac->createUser(),
                    default => notFound(),
                };
                exit;
            }
            $uid = (int)$segments[2];
            // Sub-resource route: PUT /admin/users/{id}/email
            if (isset($segments[3]) && $segments[3] === 'email' && $method === 'PUT') {
                $ac->updateUserEmail($uid);
                exit;
            }
            match ($method) {
                'PUT'    => $ac->updateUser($uid),
                'DELETE' => $ac->deleteUser($uid),
                default  => notFound(),
            };
            exit;
        }
        notFound();
    }

    // PROFILE
    if ($segments[0] === 'profile') {
        $ac = new AdminController();
        if (isset($segments[1]) && $segments[1] === 'picture' && $method === 'POST') {
            $ac->updateProfilePicture($user);
            exit;
        }
        match ($method) {
            'GET' => $ac->getProfile($user),
            'PUT' => $ac->updateProfile($user),
            default => notFound(),
        };
        exit;
    }

    // SERVE UPLOADED FILES (protected)
    if ($segments[0] === 'uploads' && $method === 'GET') {
        $file = __DIR__ . '/' . implode('/', $segments);
        if (file_exists($file)) {
            $mime = mime_content_type($file);
            header('Content-Type: ' . $mime);
            header('Content-Length: ' . filesize($file));
            readfile($file); exit;
        }
        http_response_code(404); echo json_encode(['success'=>false,'message'=>'File not found']); exit;
    }

    notFound();

} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error: ' . $e->getMessage()]);
}
