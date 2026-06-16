<?php
// Direct test of getUsers to see what fields are returned
require_once __DIR__ . '/backend/config/database.php';
require_once __DIR__ . '/backend/controllers/AdminController.php';

// Simulate $_GET parameters
$_GET = [];

// Create a buffer to capture output
ob_start();

// Create and call the controller
$admin = new AdminController();
$admin->getUsers();

// Get the output
$output = ob_get_clean();
$response = json_decode($output, true);

echo "=== DIRECT API TEST ===\n\n";

if (!$response['success']) {
    echo "❌ API Error: " . $response['message'] . "\n";
    exit(1);
}

$users = $response['data']['users'] ?? [];

if (empty($users)) {
    echo "⚠️  No users found\n";
    exit(0);
}

echo "✅ Found " . count($users) . " users\n\n";

// Show first user
echo "📊 FIRST USER:\n";
$first = $users[0];
echo json_encode($first, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n\n";

// Show all keys
echo "🔑 KEYS IN FIRST USER:\n";
foreach (array_keys($first) as $key) {
    $value = $first[$key];
    $valueStr = is_null($value) ? 'NULL' : (is_string($value) ? '"'.$value.'"' : $value);
    echo "  - $key: $valueStr\n";
}

echo "\n";

// Check for school fields specifically
echo "🏫 SCHOOL FIELDS CHECK:\n";
echo "  - school_id: " . ($first['school_id'] ?? 'MISSING') . "\n";
echo "  - school_name_en: " . ($first['school_name_en'] ?? 'MISSING') . "\n";
echo "  - school_name_fr: " . ($first['school_name_fr'] ?? 'MISSING') . "\n";
echo "  - school_code: " . ($first['school_code'] ?? 'MISSING') . "\n";
echo "  - school_logo_url: " . ($first['school_logo_url'] ?? 'MISSING') . "\n";

// If school_id is present, check database
if (isset($first['school_id']) && $first['school_id']) {
    echo "\n✅ User has school_id = " . $first['school_id'] . "\n";
    
    // Query schools table
    $db = Database::getInstance()->getConnection();
    $stmt = $db->prepare("SELECT id, name_en, name_fr FROM schools WHERE id = ?");
    $stmt->execute([$first['school_id']]);
    $school = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if ($school) {
        echo "✅ School found in database: " . $school['name_en'] . "\n";
    } else {
        echo "❌ School ID " . $first['school_id'] . " not found in schools table!\n";
    }
} else if (isset($first['school_id'])) {
    echo "\n⚠️  User's school_id is NULL (no school assigned)\n";
} else {
    echo "\n❌ school_id field is MISSING from response!\n";
}
?>
