<?php
require_once __DIR__ . '/../config/database.php';
$db = Database::getInstance()->getConnection();

// Helper to add programs
function addPrograms($db, $schoolId, $level, $programs) {
    $stmt = $db->prepare("INSERT INTO programs (school_id, code, name_en, name_fr, section, level, duration_years, is_active) VALUES (?, ?, ?, ?, 'both', ?, ?, 1)");
    $duration = ($level === 'Master') ? 2 : 3;
    $count = 1;
    
    foreach ($programs as $fr => $en) {
        // Generate a simple code
        $code = "PRG-S{$schoolId}-L" . strtoupper(substr($level,0,3)) . "-" . substr(md5($fr), 0, 4) . "-$count";
        try {
            $stmt->execute([$schoolId, $code, $en, $fr, $level, $duration]);
        } catch(Exception $e) {
            echo "Skipped (maybe duplicate): $fr\n";
        }
        $count++;
    }
}

// ESG (School 1)
$esgLicence = [
    "Banque & Assurance" => "Banking / Customer Management Advisory",
    "Comptabilité Contrôle et Audit" => "Accounting, Control and Auditing",
    "Communication Marketing" => "Operational Marketing Management",
    "Comptabilité et Gestion des Entreprises" => "Management Accounting",
    "Douane et Transit" => "Customs and Transit",
    "Gestion des Ressources Humaines" => "Human Resource Management",
    "Assurances" => "Insurance",
    "Droit Foncier et Domanial" => "Land and Property Law",
    "Marketing Manager Opérationnel" => "Marketing Trade Sale",
    "Management des Opérations du Commerce International" => "Management of International Trade Operations",
    "Publicité & Communication des Organisations" => "Communication in Organisations",
    "Sciences et Techniques Administratives" => "Administrative Sciences and Techniques",
    "Logistique et Transport" => "Logistic and Transport Management",
    "Gestion des Projets" => "Project Management"
];

$esgMaster = [
    "Comptabilité et Gestion" => "Accounting and Management",
    "Fiscalité Appliquée" => "Applied Taxation",
    "Ressources Humaines" => "Human Resource Management",
    "Assurance et Gestion du portefeuille" => "Insurance Portfolio Management",
    "Communication Marketing" => "Marketing Business and Communication",
    "Publicité" => "Advertising",
    "Management des Transports" => "Logistics and Transport Management",
    "Gouvernance et Développement Local" => "Governance and Local Development",
    "Droit et Administration Foncière" => "Land Law and Administration",
    "Comptabilité Contrôle Audit" => "Accounting Control and Auditing",
    "Sciences et Techniques Administratives" => "Administrative Sciences and Techniques",
    "Banque et Ingénierie Financière" => "Banking and Finance",
    "Marketing Chef de Produit" => "Product Manager Marketing",
    "Distribution et Pilotage des Equipes Commerciales" => "Distribution and Commercial Teams Management",
    "Supply Chain Management" => "Supply Chain Management",
    "Management de la Douane et Transit" => "Customs and Transit Management",
    "Management de la Qualité, Sécurité et Environnement" => "Quality, Health, Safety and Environment Management",
    "Management des CTD" => "Management of CTD",
    "Marketing" => "Marketing",
    "Finance and Accounting" => "Finance and Accounting",
    "Strategic Reform" => "Strategic Reform"
];

// ISTA (School 2)
$istaLicence = [
    "Ingénierie Electrique" => "Electrical Engineering",
    "Maintenance des Systèmes Industriels" => "Industrial and Production Maintenance",
    "Génie Civil / Bâtiment" => "Civil Engineering",
    "Système d'Information d'Aide à la Décision" => "Decision Support Information System",
    "Automatique et Informatique Industrielle" => "Industrial Computer and Automation",
    "Management des Services Automobiles" => "Automotive Services Management",
    "Management de l'Expertise Automobile" => "Automotive Expertise Management",
    "Mécatronique" => "Mechatronics",
    "Télécommunications" => "Telecommunications and Networks Engineering",
    "Infographie & Web design" => "Computer Graphics & Web design",
    "Marketing Digital" => "Digital Marketing",
    "Gestion Fiscale" => "Tax Management",
    "Administration des Collectivités Territoriale" => "Local Authorities Administration",
    "Journalisme" => "Journalism",
    "Networking and Security" => "Networking and Security",
    "Topography" => "Topography",
    "Software Engineering and Hardware Maintenance" => "Software Engineering and Hardware Maintenance"
];

$istaMaster = [
    "Génie des Télécommunications et Systèmes" => "Network and Telecommunications",
    "Système d'Information et Génie Logiciel" => "Information System and Software Engineering",
    "Système d'Information Réseaux" => "Network Information System",
    "Data sciences" => "Data Sciences",
    "Sécurité Numérique" => "Information System and Digital Security",
    "Computer Engineering" => "Computer Engineering",
    "Software engineering" => "Software Engineering",
    "Administration des Réseaux de service de Télécommunications" => "Telecommunications Service Networks Administration",
    "Système Informatique et Génie Logiciel" => "Computer System and Software Engineering",
    "Electrical Power Engineering" => "Electrical Power Engineering",
    "Renewable Energy Engineering" => "Renewable Energy Engineering",
    "Automation and Control" => "Automation and Control",
    "Structural and Geo-Technical Engineering" => "Structural and Geo-Technical Engineering",
    "E-commerce and digital marketing" => "E-commerce and digital marketing",
    "Communication et Marketing Digital" => "Communication and Digital Marketing",
    "Electronique et Informatique Industrielle" => "Electronics and Industrial Computing",
    "Ingénierie de Constructions Electromécaniques" => "Electromechanical Construction Engineering",
    "Maintenance Industrielle et Productique" => "Industrial and Production Maintenance",
    "Ingénierie Electrique" => "Electrical Engineering",
    "Génie Thermique, Energie et Management de l'Environnement" => "Thermal Engineering, Energy and Environmental Management",
    "Ingénierie de Construction des Infrastructures" => "Infrastructure Construction Engineering",
    "Qualité, Hygiène, sécurité Environnement" => "Quality, Health, Safety Environment",
    "Technologies de l'Information et de la Communication" => "Information and Communication Technologies",
    "Carrosserie et Suspension" => "Bodywork and Suspension"
];

// ISA (School 3)
$isaLicence = [
    "Radiologie et Imagerie Médicale" => "Radiology and Medical Imaging",
    "Sciences Infirmières" => "Nursing",
    "Sciences Biomédicales" => "Medical Laboratory Science",
    "Contrôle Qualité et Sécurité Alimentaire" => "Quality Control and Food Safety",
    "Sage Femme" => "Midwifery",
    "Physiotherapy" => "Pharmacy and Physiotherapy",
    "Kinésithérapie et Réadaptation" => "Physiotherapy and Rehabilitation",
    "Analyses Biomédicales" => "Biomedical Analysis",
    "Odontostomatologie" => "Odontostomatology",
    "Physique" => "Physics",
    "Mathématiques" => "Mathematics",
    "Chimie" => "Chemistry",
    "Biochimie" => "Biochemistry",
    "Biologie des Organismes Animaux" => "Biology of Animal Organisms",
    "Biologie des Organismes Végétaux" => "Biology of Plant Organisms"
];

$isaMaster = [
    "Midwifery Science" => "Midwifery Science",
    "Public Health" => "Public Health",
    "Nursing Medical Biochemistry" => "Nursing Medical Biochemistry",
    "Nursing -Heamatology" => "Nursing -Heamatology",
    "Nursing Science" => "Nursing Science",
    "Nursing Clinical Microbiology and Parasitology" => "Nursing Clinical Microbiology and Parasitology",
    "Nursing Infectious Desease Control" => "Nursing Infectious Desease Control",
    "Science Occupational Health and Therapy" => "Science Occupational Health and Therapy",
    "Analyses Biomédicales" => "Biomedical Analysis",
    "Sciences Infirmières" => "Nursing Sciences",
    "Biologie de la Reproduction Humaine" => "Human Reproduction Biology",
    "Kinésithérapie et Réadaptation" => "Physiotherapy and Rehabilitation",
    "Radiologie et Imagerie Médicale" => "Radiology and Medical Imaging",
    "Biologie Clinique" => "Clinical Biology",
    "Gestion de Service Alimentaire et Nutritionnel" => "Food and Nutrition Service Management",
    "Santé Publique" => "Public Health",
    "Anesthésie et Réanimation" => "Anesthesia and Resuscitation",
    "Assistant Bloc Opératoire" => "Operating Room Assistant",
    "Nutrition Appliquée" => "Applied Nutrition",
    "Nutrition et Diététique" => "Nutrition and Dietetics",
    "Nutrition et Sport" => "Nutrition and Sport"
];

// Delete existing Licence/Master programs to avoid duplicates
$db->exec("DELETE FROM programs WHERE level IN ('Licence', 'Master')");

echo "Seeding ESG Licence...\n"; addPrograms($db, 1, 'Licence', $esgLicence);
echo "Seeding ESG Master...\n"; addPrograms($db, 1, 'Master', $esgMaster);
echo "Seeding ISTA Licence...\n"; addPrograms($db, 2, 'Licence', $istaLicence);
echo "Seeding ISTA Master...\n"; addPrograms($db, 2, 'Master', $istaMaster);
echo "Seeding ISA Licence...\n"; addPrograms($db, 3, 'Licence', $isaLicence);
echo "Seeding ISA Master...\n"; addPrograms($db, 3, 'Master', $isaMaster);

echo "Database successfully seeded with specific programs from images!\n";
