-- =============================================================
-- SIRQMS - Student Inquiry, Request and Complaint Management System
-- Institut Universitaire du Golfe de Guinée (IUG) - Cameroon
-- Database Schema v1.0
-- =============================================================

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
SET time_zone = "+00:00";

CREATE DATABASE IF NOT EXISTS `sirqms` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `sirqms`;

-- =============================================================
-- TABLE: departments (7 administrative service departments)
-- =============================================================
CREATE TABLE `departments` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(20) NOT NULL UNIQUE,
  `name_en` VARCHAR(100) NOT NULL,
  `name_fr` VARCHAR(100) NOT NULL,
  `description_en` TEXT,
  `description_fr` TEXT,
  `email` VARCHAR(100),
  `is_active` TINYINT(1) DEFAULT 1,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================
-- TABLE: schools (ESG, ISTA, ISA + Licence/Master cycles)
-- =============================================================
CREATE TABLE `schools` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(20) NOT NULL UNIQUE,
  `name_en` VARCHAR(100) NOT NULL,
  `name_fr` VARCHAR(100) NOT NULL,
  `logo_url` VARCHAR(500) DEFAULT NULL,
  `description_en` TEXT,
  `description_fr` TEXT,
  `is_active` TINYINT(1) DEFAULT 1,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================
-- TABLE: programs (specialities within each school)
-- =============================================================
CREATE TABLE `programs` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `school_id` INT UNSIGNED NOT NULL,
  `code` VARCHAR(30) NOT NULL UNIQUE,
  `name_en` VARCHAR(150) NOT NULL,
  `name_fr` VARCHAR(150) NOT NULL,
  `section` ENUM('english','french','both') DEFAULT 'both',
  `level` ENUM('BTS','HND','Licence','Master') NOT NULL,
  `duration_years` TINYINT DEFAULT 2,
  `is_active` TINYINT(1) DEFAULT 1,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`school_id`) REFERENCES `schools`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================
-- TABLE: request_categories (types of requests per department)
-- =============================================================
CREATE TABLE `request_categories` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `department_id` INT UNSIGNED NOT NULL,
  `type` ENUM('request','complaint','inquiry','suggestion') NOT NULL DEFAULT 'request',
  `name_en` VARCHAR(150) NOT NULL,
  `name_fr` VARCHAR(150) NOT NULL,
  `description_en` TEXT,
  `description_fr` TEXT,
  `requires_document` TINYINT(1) DEFAULT 0,
  `is_active` TINYINT(1) DEFAULT 1,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================
-- TABLE: users (all actors: student, staff, admin)
-- =============================================================
CREATE TABLE `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(50) NOT NULL UNIQUE,
  `email` VARCHAR(150) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('student','staff','admin') NOT NULL DEFAULT 'student',
  `first_name` VARCHAR(80) NOT NULL,
  `last_name` VARCHAR(80) NOT NULL,
  `phone` VARCHAR(20),
  `language_pref` ENUM('en','fr') DEFAULT 'en',
  `school_id` INT UNSIGNED NULL,
  `fcm_token` VARCHAR(255) NULL,
  `is_active` TINYINT(1) DEFAULT 1,
  `email_verified` TINYINT(1) DEFAULT 0,
  `staff_status` ENUM('online','busy','away','offline') DEFAULT 'offline' COMMENT 'Availability status for staff members',
  `last_login` DATETIME NULL,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` DATETIME NULL,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`school_id`) REFERENCES `schools`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================
-- TABLE: students (extended student profile)
-- =============================================================
CREATE TABLE `students` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL UNIQUE,
  `student_id` VARCHAR(30) NOT NULL UNIQUE COMMENT 'e.g. IUG-ESG-2024-001',
  `school_id` INT UNSIGNED NOT NULL,
  `program_id` INT UNSIGNED NOT NULL,
  `section` ENUM('english','french') NOT NULL DEFAULT 'english',
  `level` ENUM('BTS','HND','Licence','Master') NOT NULL,
  `year_of_study` TINYINT NOT NULL DEFAULT 1,
  `academic_year` VARCHAR(10) NOT NULL COMMENT 'e.g. 2025-2026',
  `enrollment_date` DATE,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`school_id`) REFERENCES `schools`(`id`),
  FOREIGN KEY (`program_id`) REFERENCES `programs`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================
-- TABLE: staff_departments (staff linked to departments)
-- =============================================================
CREATE TABLE `staff_departments` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `department_id` INT UNSIGNED NOT NULL,
  `position` VARCHAR(100),
  `is_head` TINYINT(1) DEFAULT 0,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `staff_dept_unique` (`user_id`, `department_id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================
-- TABLE: tickets (core ticket/request table)
-- =============================================================
CREATE TABLE `tickets` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ticket_number` VARCHAR(20) NOT NULL UNIQUE COMMENT 'e.g. TKT-2026-00001',
  `student_id` INT UNSIGNED NOT NULL,
  `department_id` INT UNSIGNED NOT NULL,
  `category_id` INT UNSIGNED NOT NULL,
  `assigned_staff_id` INT UNSIGNED NULL,
  `title` VARCHAR(255) NOT NULL,
  `description` TEXT NOT NULL,
  `type` ENUM('request','complaint','inquiry','suggestion') NOT NULL DEFAULT 'request',
  `status` ENUM('pending','in_progress','resolved','rejected') NOT NULL DEFAULT 'pending',
  `priority` ENUM('low','medium','high','urgent') NOT NULL DEFAULT 'medium',
  `academic_year` VARCHAR(10) NOT NULL,
  `is_archived` TINYINT(1) DEFAULT 0,
  `archived_at` DATETIME NULL,
  `resolved_at` DATETIME NULL,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` DATETIME NULL,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`student_id`) REFERENCES `users`(`id`),
  FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`),
  FOREIGN KEY (`category_id`) REFERENCES `request_categories`(`id`),
  FOREIGN KEY (`assigned_staff_id`) REFERENCES `users`(`id`) ON DELETE SET NULL,
  INDEX `idx_status` (`status`),
  INDEX `idx_department` (`department_id`),
  INDEX `idx_student` (`student_id`),
  INDEX `idx_academic_year` (`academic_year`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================
-- TABLE: ticket_counter (for auto-increment ticket numbers)
-- =============================================================
CREATE TABLE `ticket_counter` (
  `year` YEAR NOT NULL,
  `counter` INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (`year`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================
-- TABLE: ticket_messages (communication thread)
-- =============================================================
CREATE TABLE `ticket_messages` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ticket_id` INT UNSIGNED NOT NULL,
  `sender_id` INT UNSIGNED NOT NULL,
  `message` TEXT NOT NULL,
  `is_internal` TINYINT(1) DEFAULT 0 COMMENT 'Internal staff notes not visible to student',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`ticket_id`) REFERENCES `tickets`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`sender_id`) REFERENCES `users`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================
-- TABLE: attachments (uploaded files)
-- =============================================================
CREATE TABLE `attachments` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `ticket_id` INT UNSIGNED NULL,
  `message_id` INT UNSIGNED NULL,
  `uploaded_by` INT UNSIGNED NOT NULL,
  `file_name` VARCHAR(255) NOT NULL,
  `file_path` VARCHAR(500) NOT NULL,
  `file_type` VARCHAR(100),
  `file_size` INT UNSIGNED COMMENT 'Size in bytes',
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`ticket_id`) REFERENCES `tickets`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`message_id`) REFERENCES `ticket_messages`(`id`) ON DELETE SET NULL,
  FOREIGN KEY (`uploaded_by`) REFERENCES `users`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================
-- TABLE: notifications
-- =============================================================
CREATE TABLE `notifications` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `ticket_id` INT UNSIGNED NULL,
  `type` ENUM('ticket_created','status_update','new_message','assignment','escalation','system') NOT NULL,
  `title_en` VARCHAR(200) NOT NULL,
  `title_fr` VARCHAR(200) NOT NULL,
  `message_en` TEXT NOT NULL,
  `message_fr` TEXT NOT NULL,
  `is_read` TINYINT(1) DEFAULT 0,
  `sent_push` TINYINT(1) DEFAULT 0,
  `sent_email` TINYINT(1) DEFAULT 0,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`ticket_id`) REFERENCES `tickets`(`id`) ON DELETE SET NULL,
  INDEX `idx_user_unread` (`user_id`, `is_read`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================
-- TABLE: audit_log (security & activity tracking)
-- =============================================================
CREATE TABLE `audit_log` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NULL,
  `action` VARCHAR(100) NOT NULL,
  `entity_type` VARCHAR(50),
  `entity_id` INT UNSIGNED,
  `old_value` JSON NULL,
  `new_value` JSON NULL,
  `ip_address` VARCHAR(45),
  `user_agent` VARCHAR(500),
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  INDEX `idx_user` (`user_id`),
  INDEX `idx_entity` (`entity_type`, `entity_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================
-- TABLE: password_resets
-- =============================================================
CREATE TABLE `password_resets` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL,
  `token` VARCHAR(255) NOT NULL UNIQUE,
  `expires_at` DATETIME NOT NULL,
  `used` TINYINT(1) DEFAULT 0,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================
-- TABLE: system_settings
-- =============================================================
CREATE TABLE `system_settings` (
  `key` VARCHAR(100) NOT NULL,
  `value` TEXT,
  `description` VARCHAR(255),
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================
-- STORED PROCEDURE: Generate ticket number
-- =============================================================
DELIMITER $$
CREATE PROCEDURE `generate_ticket_number`(OUT ticket_num VARCHAR(20))
BEGIN
  DECLARE current_year YEAR;
  DECLARE new_counter INT;
  SET current_year = YEAR(NOW());

  INSERT INTO ticket_counter (year, counter) VALUES (current_year, 1)
    ON DUPLICATE KEY UPDATE counter = counter + 1;

  SELECT counter INTO new_counter FROM ticket_counter WHERE year = current_year;
  SET ticket_num = CONCAT('TKT-', current_year, '-', LPAD(new_counter, 5, '0'));
END$$
DELIMITER ;

-- =============================================================
-- EVENT: Auto-archive resolved tickets after 2 months
-- =============================================================
SET GLOBAL event_scheduler = ON;

CREATE EVENT IF NOT EXISTS `auto_archive_tickets`
ON SCHEDULE EVERY 1 DAY
DO
  UPDATE tickets
  SET is_archived = 1, archived_at = NOW()
  WHERE status = 'resolved'
    AND resolved_at < DATE_SUB(NOW(), INTERVAL 2 MONTH)
    AND is_archived = 0;

-- =============================================================
-- SEED: Departments
-- =============================================================
INSERT INTO `departments` (`code`, `name_en`, `name_fr`, `description_en`, `description_fr`, `email`) VALUES
('ADMIN',     'Administration Department',             'Département Administration',                  'Handles general administrative matters',            'Gère les affaires administratives générales',         'admin@iug.cm'),
('ADMISSIONS','Admissions Department',                 'Département Admissions',                     'Manages student admissions and registrations',      'Gère les admissions et inscriptions',                 'admissions@iug.cm'),
('FINANCE',   'Finance / Bursary Department',          'Département Finance / Scolarité',             'Manages tuition fees and financial matters',        'Gère les frais de scolarité et finances',             'finance@iug.cm'),
('RECORDS',   'Student Affairs & Records Department',  'Département Scolarité & Dossiers Étudiants', 'Manages academic records and student affairs',     'Gère les dossiers académiques et affaires étudiants', 'records@iug.cm'),
('ICT',       'ICT / Computer Department',             'Département Informatique / TIC',              'Manages IT infrastructure and digital services',   'Gère l''infrastructure IT et services numériques',    'ict@iug.cm'),
('LIBRARY',   'Library Department',                    'Département Bibliothèque',                    'Manages library resources and services',            'Gère les ressources et services bibliothèques',       'library@iug.cm'),
('SECURITY',  'Security Department',                   'Département Sécurité',                        'Manages campus security and safety',                'Gère la sécurité et la sûreté du campus',             'security@iug.cm');

-- =============================================================
-- SEED: Schools
-- =============================================================
INSERT INTO `schools` (`code`, `name_en`, `name_fr`, `logo_url`, `description_en`, `description_fr`) VALUES
('ESG',     'Higher School of Management',           'École Supérieure de Gestion',             'https://univ-iug.sfe-learning.com/assets/images/ESG.png', 'Business, Commerce, Management and Law',                     'Commerce, Gestion, Communication et Droit'),
('ISTA',    'Higher Institute of Advanced Technology','Institut Supérieur des Technologies Avancées','https://univ-iug.sfe-learning.com/assets/images/ISTA.png','Engineering, IT, Telecommunications and Civil Engineering', 'Ingénierie, Informatique, Télécoms et Génie Civil'),
('ISA',     'Higher Institute of Applied Sciences',  'Institut Supérieur des Sciences Appliquées','https://univ-iug.sfe-learning.com/assets/images/isa.png','Paramedical and Applied Sciences',                           'Sciences paramédicales et sciences appliquées'),
('LICENCE', 'Licence Cycle',                          'École de Licence',                        NULL, 'Professional Bachelor programmes (LMD system)',               'Licences professionnelles (système LMD)'),
('MASTER',  'Master Cycle',                           'École des Masters',                       NULL, 'Professional Master programmes (LMD system)',                 'Masters professionnels (système LMD)'),
('IUG',     'Institut Universitaire du Golfe de Guinée','Institut Universitaire du Golfe de Guinée','https://univ-iug.sfe-learning.com/assets/images/logo_IUG_1181x1181.png','University group covering ESG/ISTA/ISA/ISBB','Groupe universitaire couvrant ESG/ISTA/ISA/ISBB');

-- =============================================================
-- SEED: Programs
-- =============================================================
INSERT INTO `programs` (`school_id`, `code`, `name_en`, `name_fr`, `section`, `level`, `duration_years`) VALUES
-- ESG - BTS/HND Programs
(1, 'ESG-ACC-BTS-EN',  'Accounting and Management',            'Comptabilité et Gestion',                      'english', 'BTS', 2),
(1, 'ESG-ACC-BTS-FR',  'Accounting and Management',            'Comptabilité et Gestion',                      'french',  'BTS', 2),
(1, 'ESG-COM-BTS-EN',  'International Trade',                  'Commerce International',                       'english', 'BTS', 2),
(1, 'ESG-COM-BTS-FR',  'International Trade',                  'Commerce International',                       'french',  'BTS', 2),
(1, 'ESG-MKT-BTS-EN',  'Marketing and Sales Management',       'Marketing et Management des Ventes',           'english', 'BTS', 2),
(1, 'ESG-MKT-BTS-FR',  'Marketing and Sales Management',       'Marketing et Management des Ventes',           'french',  'BTS', 2),
(1, 'ESG-LAW-BTS-EN',  'Legal Careers',                        'Carrières Juridiques',                         'english', 'BTS', 2),
(1, 'ESG-LAW-BTS-FR',  'Legal Careers',                        'Carrières Juridiques',                         'french',  'BTS', 2),
(1, 'ESG-HRM-BTS-EN',  'Human Resource Management',            'Gestion des Ressources Humaines',              'english', 'BTS', 2),
(1, 'ESG-HRM-BTS-FR',  'Human Resource Management',            'Gestion des Ressources Humaines',              'french',  'BTS', 2),
(1, 'ESG-COM2-BTS-EN', 'Communication and Multimedia',         'Communication et Multimédia',                  'english', 'BTS', 2),
(1, 'ESG-COM2-BTS-FR', 'Communication and Multimedia',         'Communication et Multimédia',                  'french',  'BTS', 2),
-- ISTA - BTS/HND Programs
(2, 'ISTA-SW-BTS-EN',  'Software Engineering',                 'Génie Logiciel',                               'english', 'BTS', 2),
(2, 'ISTA-SW-BTS-FR',  'Software Engineering',                 'Génie Logiciel',                               'french',  'BTS', 2),
(2, 'ISTA-NET-BTS-EN', 'Networks and Telecommunications',      'Réseaux et Télécommunications',                'english', 'BTS', 2),
(2, 'ISTA-NET-BTS-FR', 'Networks and Telecommunications',      'Réseaux et Télécommunications',                'french',  'BTS', 2),
(2, 'ISTA-CIV-BTS-EN', 'Civil Engineering and Construction',   'Génie Civil et Bâtiment',                      'english', 'BTS', 2),
(2, 'ISTA-CIV-BTS-FR', 'Civil Engineering and Construction',   'Génie Civil et Bâtiment',                      'french',  'BTS', 2),
(2, 'ISTA-MEC-BTS-EN', 'Mechanical Engineering',               'Génie Mécanique',                              'english', 'BTS', 2),
(2, 'ISTA-MEC-BTS-FR', 'Mechanical Engineering',               'Génie Mécanique',                              'french',  'BTS', 2),
(2, 'ISTA-ELE-BTS-EN', 'Electrical Engineering',               'Génie Électrique',                             'english', 'BTS', 2),
(2, 'ISTA-ELE-BTS-FR', 'Electrical Engineering',               'Génie Électrique',                             'french',  'BTS', 2),
(2, 'ISTA-IND-BTS-EN', 'Industrial IT',                        'Informatique Industrielle',                    'english', 'BTS', 2),
(2, 'ISTA-IND-BTS-FR', 'Industrial IT',                        'Informatique Industrielle',                    'french',  'BTS', 2),
-- ISA - BTS/HND Programs
(3, 'ISA-KIN-BTS-EN',  'Physiotherapy / Kinesitherapy',        'Kinésithérapie',                               'english', 'BTS', 3),
(3, 'ISA-KIN-BTS-FR',  'Physiotherapy / Kinesitherapy',        'Kinésithérapie',                               'french',  'BTS', 3),
(3, 'ISA-MLS-BTS-EN',  'Medical Laboratory Science',           'Sciences de Laboratoire Médical',              'english', 'BTS', 3),
(3, 'ISA-MLS-BTS-FR',  'Medical Laboratory Science',           'Sciences de Laboratoire Médical',              'french',  'BTS', 3),
(3, 'ISA-BIO-BTS-EN',  'Applied Biology',                      'Biologie Appliquée',                           'english', 'BTS', 3),
(3, 'ISA-BIO-BTS-FR',  'Applied Biology',                      'Biologie Appliquée',                           'french',  'BTS', 3),
-- Licence Cycle
(4, 'LIC-MGMT-EN',     'Bachelor in Management Sciences',      'Licence en Sciences de Gestion',               'english', 'Licence', 3),
(4, 'LIC-MGMT-FR',     'Bachelor in Management Sciences',      'Licence en Sciences de Gestion',               'french',  'Licence', 3),
(4, 'LIC-IT-EN',       'Bachelor in Computer Science',         'Licence en Informatique',                      'english', 'Licence', 3),
(4, 'LIC-IT-FR',       'Bachelor in Computer Science',         'Licence en Informatique',                      'french',  'Licence', 3),
(4, 'LIC-COMM-EN',     'Bachelor in Communication',            'Licence en Communication',                     'english', 'Licence', 3),
(4, 'LIC-COMM-FR',     'Bachelor in Communication',            'Licence en Communication',                     'french',  'Licence', 3),
(4, 'LIC-LAW-EN',      'Bachelor in Law',                      'Licence en Droit',                             'english', 'Licence', 3),
(4, 'LIC-LAW-FR',      'Bachelor in Law',                      'Licence en Droit',                             'french',  'Licence', 3),
-- Master Cycle
(5, 'MST-MBA-EN',      'Master of Business Administration',    'Master en Administration des Affaires (MBA)',   'english', 'Master', 2),
(5, 'MST-MBA-FR',      'Master of Business Administration',    'Master en Administration des Affaires (MBA)',   'french',  'Master', 2),
(5, 'MST-IT-EN',       'Master in Computer Science',           'Master en Informatique',                       'english', 'Master', 2),
(5, 'MST-IT-FR',       'Master in Computer Science',           'Master en Informatique',                       'french',  'Master', 2),
(5, 'MST-FIN-EN',      'Master in Finance',                    'Master en Finance',                            'english', 'Master', 2),
(5, 'MST-FIN-FR',      'Master in Finance',                    'Master en Finance',                            'french',  'Master', 2);

-- =============================================================
-- SEED: Request Categories per Department
-- =============================================================

-- ADMIN Department (id=1)
INSERT INTO `request_categories` (`department_id`, `type`, `name_en`, `name_fr`, `requires_document`) VALUES
(1,'request',  'Campus Entry Pass / Morator',             'Laissez-passer / Morator',                          0),
(1,'request',  'Authorization Letter',                    'Lettre d''Autorisation',                            0),
(1,'request',  'Student ID Card Request',                 'Demande de Carte Étudiante',                        1),
(1,'request',  'Document Signature',                      'Signature de Document',                             1),
(1,'request',  'Administrative Clearance',                'Quitus Administratif',                              1),
(1,'complaint','Administrative Delays',                   'Retards Administratifs',                            0),
(1,'complaint','Poor Service Delivery',                   'Mauvaise Qualité de Service',                       0),
(1,'complaint','Missing Student Files',                   'Dossiers Étudiants Manquants',                      0),
(1,'complaint','Poor Communication',                      'Mauvaise Communication',                            0),
(1,'inquiry',  'General Administrative Information',      'Information Administrative Générale',               0),
(1,'suggestion','Service Improvement Suggestion',         'Suggestion d''Amélioration de Service',             0);

-- ADMISSIONS Department (id=2)
INSERT INTO `request_categories` (`department_id`, `type`, `name_en`, `name_fr`, `requires_document`) VALUES
(2,'request',  'Admission Information Request',           'Demande d''Information sur l''Admission',           0),
(2,'request',  'Admission Letter Request',                'Demande de Lettre d''Admission',                    1),
(2,'request',  'Program Change Request',                  'Demande de Changement de Filière',                  1),
(2,'request',  'Registration Assistance',                 'Aide à l''Inscription',                             0),
(2,'complaint','Admission Process Delays',                'Retards dans le Processus d''Admission',            0),
(2,'complaint','Incorrect Admission Information',         'Informations d''Admission Incorrectes',             0),
(2,'complaint','Registration Problems',                   'Problèmes d''Inscription',                          0),
(2,'inquiry',  'Program and Course Inquiry',              'Renseignement sur les Programmes et Cours',         0),
(2,'suggestion','Admission Process Improvement',          'Amélioration du Processus d''Admission',            0);

-- FINANCE Department (id=3)
INSERT INTO `request_categories` (`department_id`, `type`, `name_en`, `name_fr`, `requires_document`) VALUES
(3,'request',  'Payment Receipt Request',                 'Demande de Reçu de Paiement',                       0),
(3,'request',  'Payment Confirmation',                    'Confirmation de Paiement',                          1),
(3,'request',  'Installment Payment Request',             'Demande de Paiement Échelonné',                     1),
(3,'request',  'Tuition Fee Information',                 'Information sur les Frais de Scolarité',            0),
(3,'complaint','Incorrect School Fees Charged',           'Frais de Scolarité Incorrects Facturés',            1),
(3,'complaint','Missing Payment Records',                 'Enregistrements de Paiements Manquants',            1),
(3,'inquiry',  'Financial Aid Inquiry',                   'Renseignement sur l''Aide Financière',              0),
(3,'suggestion','Financial Service Improvement',          'Amélioration des Services Financiers',              0);

-- RECORDS Department (id=4)
INSERT INTO `request_categories` (`department_id`, `type`, `name_en`, `name_fr`, `requires_document`) VALUES
(4,'request',  'Transcript Request',                      'Demande de Relevé de Notes',                        0),
(4,'request',  'Attestation / Enrollment Certificate',   'Demande d''Attestation / Certificat d''Inscription', 0),
(4,'request',  'Result Slip Request',                     'Demande de Bulletin de Notes',                      0),
(4,'request',  'Academic Registration',                   'Inscription Académique',                            1),
(4,'request',  'Internship Request Letter',               'Lettre de Demande de Stage',                        0),
(4,'complaint','Missing Grades',                          'Notes Manquantes',                                  0),
(4,'complaint','Incorrect Grades',                        'Notes Incorrectes',                                 1),
(4,'complaint','Transcript Processing Delays',            'Retards dans le Traitement des Relevés',            0),
(4,'complaint','Academic Issues',                         'Problèmes Académiques',                             0),
(4,'complaint','Examination Problems',                    'Problèmes d''Examens',                              0),
(4,'inquiry',  'Academic Calendar Inquiry',               'Renseignement sur le Calendrier Académique',        0),
(4,'suggestion','Academic Process Improvement',           'Amélioration des Processus Académiques',            0);

-- ICT Department (id=5)
INSERT INTO `request_categories` (`department_id`, `type`, `name_en`, `name_fr`, `requires_document`) VALUES
(5,'request',  'Password Reset Request',                  'Demande de Réinitialisation de Mot de Passe',       0),
(5,'request',  'Wi-Fi Access Request',                    'Demande d''Accès Wi-Fi',                            0),
(5,'request',  'Email Account Setup',                     'Configuration de Compte Email',                     0),
(5,'complaint','Internet Downtime / Connectivity Issues', 'Pannes Internet / Problèmes de Connexion',          0),
(5,'complaint','Software or System Issues',               'Problèmes Logiciels ou Systèmes',                   0),
(5,'inquiry',  'IT Services Inquiry',                     'Renseignement sur les Services Informatiques',      0),
(5,'suggestion','IT Service Improvement',                 'Amélioration des Services Informatiques',           0);

-- LIBRARY Department (id=6)
INSERT INTO `request_categories` (`department_id`, `type`, `name_en`, `name_fr`, `requires_document`) VALUES
(6,'request',  'Library Card Request',                    'Demande de Carte de Bibliothèque',                  0),
(6,'request',  'Book Reservation',                        'Réservation de Livre',                              0),
(6,'request',  'Research Assistance',                     'Aide à la Recherche',                               0),
(6,'complaint','Missing Books / Unavailable Resources',   'Livres Manquants / Ressources Indisponibles',       0),
(6,'complaint','Excessive Noise in Library',              'Bruit Excessif à la Bibliothèque',                  0),
(6,'complaint','Poor Library Service',                    'Mauvaise Qualité du Service Bibliothèque',          0),
(6,'inquiry',  'Library Resources Inquiry',               'Renseignement sur les Ressources Bibliothèques',    0),
(6,'suggestion','Library Service Improvement',            'Amélioration des Services de Bibliothèque',         0);

-- SECURITY Department (id=7)
INSERT INTO `request_categories` (`department_id`, `type`, `name_en`, `name_fr`, `requires_document`) VALUES
(7,'request',  'Lost and Found Declaration',              'Déclaration d''Objets Perdus et Trouvés',           0),
(7,'complaint','Theft Report',                            'Signalement de Vol',                                0),
(7,'complaint','Unsafe Campus Conditions',                'Conditions de Campus Dangereuses',                  0),
(7,'inquiry',  'Campus Security Information',             'Informations sur la Sécurité du Campus',            0),
(7,'suggestion','Security Improvement Suggestion',        'Suggestion d''Amélioration de la Sécurité',         0);

-- =============================================================
-- SEED: System Admin user (default password: password)
-- =============================================================
INSERT INTO `users` (`username`, `email`, `password_hash`, `role`, `first_name`, `last_name`, `language_pref`, `is_active`, `email_verified`) VALUES
('admin', 'admin@iug.cm', '$2y$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uIfeaTK/i', 'admin', 'System', 'Administrator', 'en', 1, 1);

-- =============================================================
-- SEED: System Settings
-- =============================================================
INSERT INTO `system_settings` (`key`, `value`, `description`) VALUES
('app_name',             'SIRQMS',                          'Application name'),
('institution_name',     'Institut Universitaire du Golfe de Guinée', 'Institution full name'),
('institution_short',    'IUG',                             'Institution short name'),
('current_academic_year','2025-2026',                       'Current academic year'),
('archive_after_months', '2',                               'Auto-archive resolved tickets after N months'),
('max_file_size_mb',     '10',                              'Maximum file upload size in MB'),
('allowed_file_types',   'pdf,doc,docx,xls,xlsx,jpg,jpeg,png,gif,zip,rar', 'Comma-separated allowed file extensions'),
('smtp_host',            'smtp.gmail.com',                  'SMTP server host'),
('smtp_port',            '587',                             'SMTP server port'),
('smtp_user',            '',                                'SMTP username/email'),
('smtp_pass',            '',                                'SMTP password (app password)'),
('smtp_from_name',       'IUG SIRQMS',                      'From name for emails'),
('fcm_server_key',       '',                                'Firebase Cloud Messaging server key'),
('default_language',     'auto',                            'Default app language: auto, en, fr');
