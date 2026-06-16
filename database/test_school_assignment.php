<?php
/**
 * Quick test script to verify school assignments are being saved correctly
 * Run: php test_school_assignment.php
 */

require_once __DIR__ . '/backend/config/database.php';

try {
    $db = Database::getInstance()->getConnection();
    
    echo "═══════════════════════════════════════════════════════════\n";
    echo "School Assignment - Database Verification\n";
    echo "═══════════════════════════════════════════════════════════\n\n";
    
    // 1. Count staff with schools
    echo "📊 STAFF MEMBER STATISTICS:\n";
    echo "─────────────────────────────────────────────────────────\n";
    
    $total_staff = $db->query('SELECT COUNT(*) FROM users WHERE role="staff"')->fetchColumn();
    $with_school = $db->query('SELECT COUNT(*) FROM users WHERE role="staff" AND school_id IS NOT NULL')->fetchColumn();
    $without_school = $total_staff - $with_school;
    
    echo "Total Staff Members: $total_staff\n";
    echo "With School Assigned: $with_school ✅\n";
    echo "Without School Assigned: $without_school ⚠️\n\n";
    
    // 2. List staff members
    echo "📋 STAFF MEMBERS WITH DETAILS:\n";
    echo "─────────────────────────────────────────────────────────\n";
    
    $staff = $db->query(
        'SELECT u.id, u.first_name, u.last_name, u.email, u.school_id, 
                s.code, s.name_en, s.name_fr,
                GROUP_CONCAT(d.name_en SEPARATOR ", ") as depts
         FROM users u
         LEFT JOIN schools s ON s.id = u.school_id
         LEFT JOIN staff_departments sd ON sd.user_id = u.id
         LEFT JOIN departments d ON d.id = sd.department_id
         WHERE u.role = "staff"
         GROUP BY u.id
         ORDER BY u.created_at DESC'
    )->fetchAll(PDO::FETCH_ASSOC);
    
    if (!empty($staff)) {
        foreach ($staff as $member) {
            $id = str_pad($member['id'], 2, '0', STR_PAD_LEFT);
            $name = "{$member['first_name']} {$member['last_name']}";
            $school = $member['school_id'] 
                ? "✅ {$member['code']} ({$member['name_en']})"
                : "❌ UNASSIGNED";
            $depts = $member['depts'] ? "👔 {$member['depts']}" : "👔 NONE";
            
            echo "[$id] $name\n";
            echo "     Email: {$member['email']}\n";
            echo "     School: $school\n";
            echo "     {$depts}\n\n";
        }
    } else {
        echo "No staff members found.\n\n";
    }
    
    // 3. Recently updated users
    echo "⏰ RECENTLY MODIFIED USERS:\n";
    echo "─────────────────────────────────────────────────────────\n";
    
    $recent = $db->query(
        'SELECT u.id, u.first_name, u.last_name, u.role, u.school_id,
                s.name_en as school_name, u.updated_at
         FROM users u
         LEFT JOIN schools s ON s.id = u.school_id
         WHERE u.deleted_at IS NULL
         ORDER BY u.updated_at DESC
         LIMIT 5'
    )->fetchAll(PDO::FETCH_ASSOC);
    
    foreach ($recent as $user) {
        $school = $user['school_id'] ? $user['school_name'] : "Unassigned";
        $updated = date('Y-m-d H:i:s', strtotime($user['updated_at']));
        echo "{$user['first_name']} {$user['last_name']} ({$user['role']})\n";
        echo "   School: {$school}\n";
        echo "   Updated: {$updated}\n\n";
    }
    
    // 4. Verify school data
    echo "🏫 AVAILABLE SCHOOLS IN DATABASE:\n";
    echo "─────────────────────────────────────────────────────────\n";
    
    $schools = $db->query(
        'SELECT id, code, name_en, name_fr, is_active FROM schools ORDER BY id'
    )->fetchAll(PDO::FETCH_ASSOC);
    
    foreach ($schools as $school) {
        $status = $school['is_active'] ? '✅' : '❌';
        echo "{$status} [$school[id]] {$school[code]} - {$school[name_en]}\n";
    }
    
    echo "\n═══════════════════════════════════════════════════════════\n";
    echo "✅ Database verification complete\n";
    echo "═══════════════════════════════════════════════════════════\n";
    
} catch (Exception $e) {
    echo "❌ Error: " . $e->getMessage() . "\n";
}
?>
