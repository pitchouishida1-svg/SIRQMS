<?php
/**
 * Verification script to check if schools are properly loaded in the database
 * Run this file to diagnose school-related issues
 */

require_once __DIR__ . '/../backend/config/database.php';

try {
    $db = Database::getInstance()->getConnection();
    
    echo "═══════════════════════════════════════════════════════════\n";
    echo "SIRQMS - Schools Verification Report\n";
    echo "═══════════════════════════════════════════════════════════\n\n";
    
    // 1. Check schools count
    $schoolCount = $db->query('SELECT COUNT(*) FROM schools')->fetchColumn();
    echo "✓ Total schools in database: $schoolCount\n";
    
    // 2. List all schools
    $schools = $db->query('SELECT id, code, name_en, name_fr, is_active FROM schools ORDER BY id')->fetchAll(PDO::FETCH_ASSOC);
    if (count($schools) > 0) {
        echo "\n📚 Schools List:\n";
        echo "─────────────────────────────────────────────────────────\n";
        foreach ($schools as $school) {
            $status = $school['is_active'] ? '✅ ACTIVE' : '❌ INACTIVE';
            echo "  [{$school['id']}] {$school['code']}\n";
            echo "      EN: {$school['name_en']}\n";
            echo "      FR: {$school['name_fr']}\n";
            echo "      Status: $status\n\n";
        }
    } else {
        echo "\n⚠️  WARNING: No schools found in database!\n";
        echo "   This explains why staff cannot be assigned to schools.\n";
        echo "\n   SOLUTION: Run the schema insert statements:\n";
        echo "   ──────────────────────────────────────────\n";
        echo "   INSERT INTO \`schools\` (\`code\`, \`name_en\`, \`name_fr\`, \`logo_url\`, \`description_en\`, \`description_fr\`) VALUES\n";
        echo "   ('ESG','Higher School of Management','École Supérieure de Gestion','https://univ-iug.sfe-learning.com/assets/images/ESG.png','Business, Commerce, Management and Law','Commerce, Gestion, Communication et Droit'),\n";
        echo "   ('ISTA','Higher Institute of Advanced Technology','Institut Supérieur des Technologies Avancées','https://univ-iug.sfe-learning.com/assets/images/ISTA.png','Engineering, IT, Telecommunications and Civil Engineering','Ingénierie, Informatique, Télécoms et Génie Civil'),\n";
        echo "   ('ISA','Higher Institute of Applied Sciences','Institut Supérieur des Sciences Appliquées','https://univ-iug.sfe-learning.com/assets/images/isa.png','Paramedical and Applied Sciences','Sciences paramédicales et sciences appliquées');\n";
    }
    
    // 3. Check active schools
    $activeCount = $db->query('SELECT COUNT(*) FROM schools WHERE is_active=1')->fetchColumn();
    echo "\n✓ Active schools: $activeCount\n";
    
    // 4. Check staff assignments
    $staffWithSchools = $db->query(
        'SELECT COUNT(*) FROM users WHERE role="staff" AND school_id IS NOT NULL'
    )->fetchColumn();
    $staffTotal = $db->query('SELECT COUNT(*) FROM users WHERE role="staff"')->fetchColumn();
    echo "✓ Staff with schools assigned: $staffWithSchools / $staffTotal\n";
    
    // 5. Sample staff members
    if ($staffTotal > 0) {
        $staff = $db->query(
            'SELECT u.id, u.first_name, u.last_name, u.email, u.school_id, s.code as school_code, s.name_en as school_name
             FROM users u 
             LEFT JOIN schools s ON s.id = u.school_id 
             WHERE u.role="staff" 
             LIMIT 5'
        )->fetchAll(PDO::FETCH_ASSOC);
        echo "\n📋 Sample Staff Members:\n";
        echo "─────────────────────────────────────────────────────────\n";
        foreach ($staff as $member) {
            $school = $member['school_code'] ? "{$member['school_code']} ({$member['school_name']})" : "❌ NOT ASSIGNED";
            echo "  {$member['first_name']} {$member['last_name']} ({$member['email']})\n";
            echo "      School: $school\n\n";
        }
    }
    
    echo "\n═══════════════════════════════════════════════════════════\n";
    echo "✅ Verification Complete\n";
    echo "═══════════════════════════════════════════════════════════\n";
    
} catch (Exception $e) {
    echo "❌ Error: " . $e->getMessage() . "\n";
    echo "\nMake sure your database connection is configured correctly.\n";
}
?>
