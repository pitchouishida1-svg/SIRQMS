<?php
require_once __DIR__ . '/../config/database.php';

try {
    $db = Database::getInstance()->getConnection();

    // 1. Disable foreign key checks
    $db->exec("SET FOREIGN_KEY_CHECKS = 0");

    // 2. Delete all existing programs for school_id 1, 2, 3 where level is BTS or HND
    echo "Wiping existing BTS/HND programs for schools 1, 2, 3...\n";
    $db->exec("DELETE FROM programs WHERE school_id IN (1, 2, 3) AND level IN ('BTS', 'HND')");

    // Helper function to insert programs
    function addProgram($db, $schoolId, $level, $section, $nameEn, $nameFr) {
        $cleanEn = preg_replace('/[^a-zA-Z0-9]/', '_', strtoupper($nameEn));
        $cleanEn = trim(preg_replace('/_+/', '_', $cleanEn), '_');
        $code = "PRG-S{$schoolId}-L{$level}-" . substr($cleanEn, 0, 15) . "-" . substr(md5($nameEn . $section), 0, 4);

        $stmt = $db->prepare("INSERT INTO programs (school_id, code, name_en, name_fr, section, level, duration_years, is_active) VALUES (?, ?, ?, ?, ?, ?, 2, 1)");
        try {
            $stmt->execute([$schoolId, $code, $nameEn, $nameFr, $section, $level]);
        } catch(Exception $e) {
            echo "Skipped duplicate/error: $nameEn ($level) - " . $e->getMessage() . "\n";
        }
    }

    // ==========================================
    // SCHOOL 1: ESG (Ecole Superieure de Gestion)
    // ==========================================
    echo "Seeding ESG (School 1) BTS and HND...\n";

    // French Section: BTS
    $esgBts = [
        "Gestion Fiscale" => "Gestion Fiscale",
        "Local Authorities Management" => "Gestion des Collectivités Territoriales",
        "Logistic & Transport Management" => "Gestion Logistique & Transports",
        "Human Resource Management" => "Gestion des Ressources Humaines",
        "Information Systems Management" => "Gestion des Systèmes d'Informations",
        "Journalism" => "Journalisme",
        "Marketing, Commerce & Sales" => "Marketing Commerce & Vente",
        "Sport Management" => "Management du Sport",
        "Microfinance" => "Microfinance",
        "Statistics" => "Statistiques",
        "Insurance" => "Assurances",
        "Assistant Manager" => "Assistant Manager",
        "Banking & Finance" => "Banque & Finance",
        "International Trade" => "Commerce International",
        "Communication in Organisations" => "Communication des Organisations",
        "Accounting & Business Management" => "Comptabilité & Gestion des Entreprises",
        "Customs & Transit" => "Douane & Transit",
        "Land & Property Law" => "Droit Foncier & Domanial",
        "E-commerce & Digital Marketing" => "E-commerce et Marketing Numérique",
        "Project Management" => "Gestion des Projets",
        "Capacity in Law" => "Capacité en Droit"
    ];

    foreach ($esgBts as $en => $fr) {
        addProgram($db, 1, 'BTS', 'french', $en, $fr);
    }

    // English Section: HND
    $esgHnd = [
        "Assistant Manager" => "Assistant de Direction",
        "Accountancy" => "Comptabilité",
        "Banking and Finance" => "Banque et Finance",
        "Corporate Communication" => "Communication d'Entreprise",
        "E-commerce and Digital Marketing" => "E-commerce et Marketing Numérique",
        "Human Resource Management" => "Gestion des Ressources Humaines",
        "Insurance" => "Assurances",
        "Information Systems Management" => "Gestion des Systèmes d'Information",
        "International Trade" => "Commerce International",
        "Logistic and Transport Management" => "Logistique et Transport",
        "Marketing - Trade - Sales" => "Marketing - Commerce - Vente",
        "Project Management" => "Gestion des Projets"
    ];

    foreach ($esgHnd as $en => $fr) {
        addProgram($db, 1, 'HND', 'english', $en, $fr);
    }

    // ==========================================================
    // SCHOOL 2: ISTA (Institut Superieur des Technologies Avancees)
    // ==========================================================
    echo "Seeding ISTA (School 2) BTS and HND...\n";

    // French Section: BTS
    $istaBts = [
        "Biomedical Equipment Maintenance" => "Maintenance des Appareils Biomédicaux",
        "Computer Systems Maintenance" => "Maintenance des Systèmes Informatiques",
        "Automotive After-Sales Maintenance" => "Maintenance Après-Vente Automobile",
        "Electronic Systems Maintenance" => "Maintenance des Systèmes Electroniques",
        "Mechatronics" => "Mécatronique",
        "Industrial & Production Maintenance" => "Maintenance Industrielle & Productique",
        "Networks & Security" => "Réseaux & Sécurité",
        "Télécommunication" => "Télécommunication",
        "Electrical Engineering" => "Electrotechnique",
        "Air Conditioning and Refrigeration" => "Froid et Climatisation",
        "Software Engineering" => "Génie Logiciel",
        "Civil Engineering (Public Works)" => "Génie Civil (Travaux Publics)",
        "Civil Engineering (Building)" => "Génie Civil (Bâtiment)",
        "Land Surveyor / Topographer" => "Géomètre Topographe",
        "Computer Graphics and Web Design" => "Infographie et Web Design",
        "Industrial Computing & Automation" => "Informatique Industrielle & Automatisme",
        "Industrial Equipment Maintenance" => "Maintenance des Equipements Industriels"
    ];

    foreach ($istaBts as $en => $fr) {
        addProgram($db, 2, 'BTS', 'french', $en, $fr);
    }

    // English Section: HND
    $istaHnd = [
        "Air Conditioning and Refrigeration" => "Froid et Climatisation",
        "Computer Graphics and Web Design" => "Infographie et Web Design",
        "Civil Engineering (Building Science & Technology)" => "Génie Civil (Bâtiment)",
        "Electrical Power Systems" => "Systèmes Électriques",
        "Hardware Maintenance" => "Maintenance Matérielle",
        "Industrial Computing and Automation" => "Informatique Industrielle et Automatisme",
        "Maintenance of Industrial System" => "Maintenance des Systèmes Industriels",
        "Networking and Security" => "Réseaux et Sécurité",
        "Road and Civil Engineering" => "Génie Civil / Travaux Publics",
        "Road and Civil Engineering (Public Works)" => "Génie Civil (Travaux Publics)", // Fallback if needed
        "Software Engineering" => "Génie Logiciel",
        "Telecommunications" => "Télécommunications"
    ];

    foreach ($istaHnd as $en => $fr) {
        addProgram($db, 2, 'HND', 'english', $en, $fr);
    }

    // ==========================================================
    // SCHOOL 3: ISA (Higher Institute of Applied Sciences)
    // ==========================================================
    echo "Seeding ISA (School 3) BTS and HND...\n";

    // French Section: BTS
    $isaBts = [
        "Midwifery (SF)" => "Sage-Femme (SF)",
        "Nursing Sciences (SI)" => "Sciences Infirmières (SI)",
        "Pharmaceutical Technology (TPH)" => "Techniques Pharmaceutiques (TPH)",
        "Medical Laboratory Technology (TLB)" => "Techniques de Laboratoire & d'Analyses Médicales (TLB)",
        "Hotel Management" => "Hôtellerie",
        "Physiotherapy / Kinesitherapy (KIN)" => "Kinésithérapie (KIN)",
        "Odontostomatology (ODO)" => "Odontostomatologie (ODO)",
        "Optician-Lunetier (OPT)" => "Opticien-Lunetier (OPT)",
        "Radiology & Medical Imaging (RIM)" => "Radiologie & Imagerie Médicale (RIM)",
        "Agro-pastoral Entrepreneurship" => "Entrepreneuriat Agro-pastoral"
    ];

    foreach ($isaBts as $en => $fr) {
        addProgram($db, 3, 'BTS', 'french', $en, $fr);
    }

    // English Section: HND
    $isaHnd = [
        "Dental Prosthesis (DPR)" => "Prothèse Dentaire",
        "Dental Therapy (DTH)" => "Thérapeutique Dentaire",
        "Health Sanitary Inspector (HSI)" => "Inspecteur Sanitaire",
        "Health Care Management (HCM)" => "Gestion des Soins de Santé",
        "Medical Laboratory Sciences (MLS)" => "Sciences de Laboratoire Médical",
        "Medical Imaging Technology (MIT)" => "Technologie d'Imagerie Médicale",
        "Midwifery (MID)" => "Sage-Femme",
        "Nursing (NUS)" => "Soins Infirmiers",
        "Nutrition and Dietetics (NTD)" => "Nutrition et Diététique",
        "Ophthalmic Technician (OTE)" => "Technicien Ophtalmique",
        "Optician/Clinical Optometry (OPT)" => "Opticien / Optométrie Clinique",
        "Pharmacy Technology (PHT)" => "Technologie de Pharmacie",
        "Physiotherapy (PHY)" => "Kinésithérapie",
        "Prosthesis and Orthotics (PRO)" => "Prothèse et Orthèse",
        "Ultrasonography (ULS)" => "Échographie"
    ];

    foreach ($isaHnd as $en => $fr) {
        addProgram($db, 3, 'HND', 'english', $en, $fr);
    }

    // 3. Re-map orphaned students to valid seeded programs to maintain database integrity
    echo "Resolving student program references...\n";
    // Find students whose program_id is invalid (doesn't exist in programs table)
    $stmt = $db->query("SELECT s.user_id, s.school_id, s.section, s.level FROM students s LEFT JOIN programs p ON p.id = s.program_id WHERE p.id IS NULL");
    $orphans = $stmt->fetchAll(PDO::FETCH_ASSOC);

    foreach ($orphans as $orphan) {
        $schoolId = $orphan['school_id'];
        $section = $orphan['section'];
        // Find a valid program for this school and section
        $pStmt = $db->prepare("SELECT id FROM programs WHERE school_id = ? AND section = ? LIMIT 1");
        $pStmt->execute([$schoolId, $section]);
        $newProg = $pStmt->fetch();
        if ($newProg) {
            $newProgId = $newProg['id'];
            $db->prepare("UPDATE students SET program_id = ?, level = ? WHERE user_id = ?")
               ->execute([$newProgId, ($section === 'french' ? 'BTS' : 'HND'), $orphan['user_id']]);
            echo "Updated student user_id {$orphan['user_id']} to program_id {$newProgId}\n";
        }
    }

    // 4. Re-enable foreign key checks
    $db->exec("SET FOREIGN_KEY_CHECKS = 1");

    echo "Successfully seeded BTS/HND programs!\n";

} catch (Exception $e) {
    echo "Database Seeding Failed: " . $e->getMessage() . "\n";
}
