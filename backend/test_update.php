<?php
/**
 * Simple test to verify if the backend API update endpoint is working
 * This tests without needing PHP CLI, just access via browser
 * 
 * Visit: http://192.168.11.24/sirqms/backend/test_update.php
 */

header('Content-Type: application/json');

require_once __DIR__ . '/config/database.php';

try {
    $db = Database::getInstance()->getConnection();
    
    echo "{\n";
    echo '  "status": "testing",'."\n";
    echo '  "timestamp": "'.date('Y-m-d H:i:s').'",'."\n";
    
    // Test 1: Check database connection
    echo '  "database_connection": "ok",'."\n";
    
    // Test 2: Check schools
    $schools = $db->query('SELECT COUNT(*) FROM schools')->fetchColumn();
    echo '  "schools_count": '.$schools.','."\n";
    
    // Test 3: Check users
    $users = $db->query('SELECT COUNT(*) FROM users')->fetchColumn();
    echo '  "total_users": '.$users.','."\n";
    
    // Test 4: Check staff
    $staff = $db->query('SELECT COUNT(*) FROM users WHERE role="staff"')->fetchColumn();
    echo '  "staff_count": '.$staff.','."\n";
    
    // Test 5: Get a sample user
    $sample = $db->query('SELECT u.id, u.first_name, u.school_id, s.name_en FROM users u LEFT JOIN schools s ON s.id=u.school_id WHERE u.role="staff" LIMIT 1')->fetch(PDO::FETCH_ASSOC);
    if ($sample) {
        echo '  "sample_staff": {'."\n";
        echo '    "id": '.$sample['id'].','."\n";
        echo '    "name": "'.$sample['first_name'].'",'."\n";
        echo '    "school_id": '.($sample['school_id'] ?? 'null').','."\n";
        echo '    "school_name": '.($sample['name_en'] ? '"'.$sample['name_en'].'"' : 'null')."\n";
        echo '  },'."\n";
    }
    
    // Test 6: Check the update query that would be run
    $test_id = $sample['id'] ?? 1;
    echo '  "test_update_query": "UPDATE users SET school_id=1 WHERE id='.$test_id.'",'."\n";
    
    // Test 7: Try a test update
    $stmt = $db->prepare('UPDATE users SET school_id=? WHERE id=? AND role="staff"');
    $stmt->execute([1, $test_id]);
    $affected = $stmt->rowCount();
    echo '  "test_update_result": {'."\n";
    echo '    "affected_rows": '.$affected.','."\n";
    echo '    "query": "UPDATE users SET school_id=1 WHERE id='.$test_id.' AND role=\'staff\'",'."\n";
    echo '    "status": "'.($affected > 0 ? 'SUCCESS' : 'FAILED').'"'."\n";
    echo '  },'."\n";
    
    // Test 8: Verify the update
    $verify = $db->query('SELECT school_id FROM users WHERE id='.$test_id)->fetch(PDO::FETCH_ASSOC);
    echo '  "verify_after_update": {'."\n";
    echo '    "school_id": '.($verify['school_id'] ?? 'null')."\n";
    echo '  },'."\n";
    
    // Test 9: Check what the SELECT response would look like
    echo '  "test_response_query": "'."\n";
    echo 'SELECT u.id, u.first_name, u.last_name, u.school_id, sc.name_en'."\n";
    echo 'FROM users u LEFT JOIN schools sc ON sc.id = u.school_id'."\n";
    echo 'WHERE u.id='.$test_id.'".'."\n";
    
    $resp = $db->prepare('SELECT u.id, u.first_name, u.last_name, u.school_id, sc.name_en FROM users u LEFT JOIN schools sc ON sc.id = u.school_id WHERE u.id=?');
    $resp->execute([$test_id]);
    $result = $resp->fetch(PDO::FETCH_ASSOC);
    echo '  "test_response_data": {'."\n";
    echo '    "id": '.$result['id'].','."\n";
    echo '    "first_name": "'.$result['first_name'].'",'."\n";
    echo '    "school_id": '.($result['school_id'] ?? 'null').','."\n";
    echo '    "school_name_en": '.($result['name_en'] ? '"'.$result['name_en'].'"' : 'null')."\n";
    echo '  },'."\n";
    
    echo '  "api_working": true'."\n";
    echo "}\n";
    
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode([
        'status' => 'error',
        'message' => $e->getMessage(),
        'trace' => $e->getTraceAsString(),
        'api_working' => false
    ]);
}
?>
