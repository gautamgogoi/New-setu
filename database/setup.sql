-- ---------------------------------------------------------------------------
-- SetuServe production database schema
--
-- Generated from the real Laravel migrations plus the production seeders
-- (RoleSeeder, ServiceCatalogSeeder, MarketplaceSeeder, PlatformSeeder,
-- BlogContentSeeder, OnboardingSeeder, ApplicationActionPolicySeeder).
--
-- Contains: table structures + essential default configuration only.
-- Contains NO user accounts, wallets, applications or transactions.
--
-- Usage (command line):
--   mysql -u <user> -p <database> < database/setup.sql
--
-- Or use the browser installer at /setup which runs the migrations for you.
-- ---------------------------------------------------------------------------

SET NAMES utf8mb4;

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
DROP TABLE IF EXISTS `activity_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `activity_logs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `action` varchar(80) NOT NULL,
  `module` varchar(60) NOT NULL,
  `description` text DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `activity_logs_user_id_foreign` (`user_id`),
  KEY `activity_logs_action_index` (`action`),
  KEY `activity_logs_module_index` (`module`),
  CONSTRAINT `activity_logs_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `activity_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `activity_logs` ENABLE KEYS */;
DROP TABLE IF EXISTS `agreement_versions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `agreement_versions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `version` varchar(40) NOT NULL,
  `title` varchar(255) NOT NULL,
  `content` text DEFAULT NULL,
  `summary` varchar(500) DEFAULT NULL,
  `effective_from` date DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `agreement_versions_version_unique` (`version`),
  KEY `agreement_versions_created_by_foreign` (`created_by`),
  KEY `agreement_versions_is_active_index` (`is_active`),
  CONSTRAINT `agreement_versions_created_by_foreign` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `agreement_versions` DISABLE KEYS */;
/*!40000 ALTER TABLE `agreement_versions` ENABLE KEYS */;
DROP TABLE IF EXISTS `announcement_recipients`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `announcement_recipients` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `announcement_id` bigint(20) unsigned NOT NULL,
  `recipient_type` varchar(40) NOT NULL,
  `recipient_id` bigint(20) unsigned NOT NULL,
  `read_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `announcement_recipient_unique` (`announcement_id`,`recipient_type`,`recipient_id`),
  KEY `announcement_recipients_recipient_type_index` (`recipient_type`),
  KEY `announcement_recipients_recipient_id_index` (`recipient_id`),
  CONSTRAINT `announcement_recipients_announcement_id_foreign` FOREIGN KEY (`announcement_id`) REFERENCES `announcements` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `announcement_recipients` DISABLE KEYS */;
/*!40000 ALTER TABLE `announcement_recipients` ENABLE KEYS */;
DROP TABLE IF EXISTS `announcements`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `announcements` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `title` varchar(190) NOT NULL,
  `body` text NOT NULL,
  `channel` varchar(40) NOT NULL DEFAULT 'in_app',
  `audience` varchar(60) NOT NULL DEFAULT 'all',
  `master_distributor_id` bigint(20) unsigned DEFAULT NULL,
  `sent_by` bigint(20) unsigned DEFAULT NULL,
  `published_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `announcements_master_distributor_id_foreign` (`master_distributor_id`),
  KEY `announcements_sent_by_foreign` (`sent_by`),
  KEY `announcements_channel_index` (`channel`),
  KEY `announcements_audience_index` (`audience`),
  CONSTRAINT `announcements_master_distributor_id_foreign` FOREIGN KEY (`master_distributor_id`) REFERENCES `master_distributors` (`id`) ON DELETE SET NULL,
  CONSTRAINT `announcements_sent_by_foreign` FOREIGN KEY (`sent_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `announcements` DISABLE KEYS */;
/*!40000 ALTER TABLE `announcements` ENABLE KEYS */;
DROP TABLE IF EXISTS `application_action_policies`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `application_action_policies` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `action_key` varchar(60) NOT NULL,
  `label` varchar(120) NOT NULL,
  `status_code` varchar(40) NOT NULL DEFAULT '',
  `service_type_code` varchar(60) NOT NULL DEFAULT '',
  `is_enabled` tinyint(1) NOT NULL DEFAULT 1,
  `requires_permission` varchar(80) DEFAULT NULL,
  `placement` varchar(40) NOT NULL DEFAULT 'menu',
  `requires_confirmation` tinyint(1) NOT NULL DEFAULT 0,
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `application_action_policy_unique` (`action_key`,`status_code`,`service_type_code`),
  KEY `application_action_policies_action_key_index` (`action_key`),
  KEY `application_action_policies_status_code_index` (`status_code`),
  KEY `application_action_policies_service_type_code_index` (`service_type_code`),
  KEY `application_action_policies_sort_order_index` (`sort_order`)
) ENGINE=InnoDB AUTO_INCREMENT=59 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `application_action_policies` DISABLE KEYS */;
INSERT INTO `application_action_policies` VALUES
(1,'view_details','View Details','','',1,NULL,'secondary',0,0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(2,'track_application','Track Application','','',1,NULL,'secondary',0,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(3,'contact_support','Contact Support','','',1,NULL,'menu',0,2,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(4,'copy_application_id','Copy Application ID','','',1,NULL,'menu',0,3,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(5,'download_summary','Download Summary','','',1,NULL,'menu',0,4,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(6,'continue_application','Continue Application','DRAFT','',1,NULL,'primary',0,5,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(7,'edit_application','Edit Application','NEW','',1,NULL,'primary',0,6,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(8,'edit_application','Edit Application','SUBMITTED','',1,NULL,'primary',0,6,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(9,'edit_application','Edit Application','UNDER_REVIEW','',1,NULL,'primary',0,6,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(10,'edit_application','Edit Application','DOCUMENT_REQUIRED','',1,NULL,'primary',0,6,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(11,'upload_documents','Upload Documents','NEW','',1,NULL,'primary',0,7,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(12,'upload_documents','Upload Documents','SUBMITTED','',1,NULL,'primary',0,7,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(13,'upload_documents','Upload Documents','UNDER_REVIEW','',1,NULL,'primary',0,7,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(14,'upload_documents','Upload Documents','DOCUMENT_REQUIRED','',1,NULL,'primary',0,7,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(15,'upload_documents','Upload Documents','DOCUMENT_VERIFICATION','',1,NULL,'primary',0,7,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(16,'download_receipt','Download Receipt','NEW','',1,NULL,'secondary',0,8,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(17,'download_receipt','Download Receipt','SUBMITTED','',1,NULL,'secondary',0,8,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(18,'download_receipt','Download Receipt','UNDER_REVIEW','',1,NULL,'secondary',0,8,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(19,'download_receipt','Download Receipt','DOCUMENT_REQUIRED','',1,NULL,'secondary',0,8,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(20,'download_receipt','Download Receipt','DOCUMENT_VERIFICATION','',1,NULL,'secondary',0,8,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(21,'download_receipt','Download Receipt','APPROVED','',1,NULL,'secondary',0,8,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(22,'download_receipt','Download Receipt','IN_PROCESS','',1,NULL,'secondary',0,8,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(23,'download_receipt','Download Receipt','DISBURSED','',1,NULL,'secondary',0,8,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(24,'download_receipt','Download Receipt','COMPLETED','',1,NULL,'secondary',0,8,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(25,'confirm_payment','Confirm Payment','NEW','',1,NULL,'primary',0,9,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(26,'confirm_payment','Confirm Payment','SUBMITTED','',1,NULL,'primary',0,9,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(27,'confirm_payment','Confirm Payment','DOCUMENT_REQUIRED','',1,NULL,'primary',0,9,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(28,'cancel_application','Cancel Application','NEW','',1,NULL,'menu',1,10,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(29,'cancel_application','Cancel Application','SUBMITTED','',1,NULL,'menu',1,10,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(30,'cancel_application','Cancel Application','UNDER_REVIEW','',1,NULL,'menu',1,10,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(31,'cancel_application','Cancel Application','DOCUMENT_REQUIRED','',1,NULL,'menu',1,10,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(32,'cancel_application','Cancel Application','ON_HOLD','',1,NULL,'menu',1,10,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(33,'copy_referral_link','Copy Referral Link','DRAFT','external_referral',1,NULL,'secondary',0,11,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(34,'copy_referral_link','Copy Referral Link','NEW','external_referral',1,NULL,'secondary',0,11,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(35,'copy_referral_link','Copy Referral Link','SUBMITTED','external_referral',1,NULL,'secondary',0,11,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(36,'copy_referral_link','Copy Referral Link','UNDER_REVIEW','external_referral',1,NULL,'secondary',0,11,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(37,'copy_referral_link','Copy Referral Link','DOCUMENT_REQUIRED','external_referral',1,NULL,'secondary',0,11,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(38,'copy_referral_link','Copy Referral Link','DOCUMENT_VERIFICATION','external_referral',1,NULL,'secondary',0,11,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(39,'copy_referral_link','Copy Referral Link','APPROVED','external_referral',1,NULL,'secondary',0,11,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(40,'copy_referral_link','Copy Referral Link','IN_PROCESS','external_referral',1,NULL,'secondary',0,11,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(41,'copy_referral_link','Copy Referral Link','DISBURSED','external_referral',1,NULL,'secondary',0,11,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(42,'copy_referral_link','Copy Referral Link','COMPLETED','external_referral',1,NULL,'secondary',0,11,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(43,'copy_referral_link','Copy Referral Link','REJECTED','external_referral',1,NULL,'secondary',0,11,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(44,'copy_referral_link','Copy Referral Link','CANCELLED','external_referral',1,NULL,'secondary',0,11,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(45,'copy_referral_link','Copy Referral Link','ON_HOLD','external_referral',1,NULL,'secondary',0,11,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(46,'track_referral','Track Referral','DRAFT','external_referral',1,NULL,'secondary',0,12,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(47,'track_referral','Track Referral','NEW','external_referral',1,NULL,'secondary',0,12,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(48,'track_referral','Track Referral','SUBMITTED','external_referral',1,NULL,'secondary',0,12,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(49,'track_referral','Track Referral','UNDER_REVIEW','external_referral',1,NULL,'secondary',0,12,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(50,'track_referral','Track Referral','DOCUMENT_REQUIRED','external_referral',1,NULL,'secondary',0,12,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(51,'track_referral','Track Referral','DOCUMENT_VERIFICATION','external_referral',1,NULL,'secondary',0,12,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(52,'track_referral','Track Referral','APPROVED','external_referral',1,NULL,'secondary',0,12,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(53,'track_referral','Track Referral','IN_PROCESS','external_referral',1,NULL,'secondary',0,12,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(54,'track_referral','Track Referral','DISBURSED','external_referral',1,NULL,'secondary',0,12,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(55,'track_referral','Track Referral','COMPLETED','external_referral',1,NULL,'secondary',0,12,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(56,'track_referral','Track Referral','REJECTED','external_referral',1,NULL,'secondary',0,12,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(57,'track_referral','Track Referral','CANCELLED','external_referral',1,NULL,'secondary',0,12,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(58,'track_referral','Track Referral','ON_HOLD','external_referral',1,NULL,'secondary',0,12,'2026-12-11 11:12:50','2026-12-11 11:12:50');
/*!40000 ALTER TABLE `application_action_policies` ENABLE KEYS */;
DROP TABLE IF EXISTS `application_assignments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `application_assignments` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint(20) unsigned NOT NULL,
  `assigned_to` bigint(20) unsigned DEFAULT NULL,
  `assigned_to_type` varchar(40) NOT NULL DEFAULT 'rm',
  `assigned_by` bigint(20) unsigned DEFAULT NULL,
  `note` text DEFAULT NULL,
  `assigned_at` timestamp NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `application_assignments_application_id_foreign` (`application_id`),
  KEY `application_assignments_assigned_to_foreign` (`assigned_to`),
  KEY `application_assignments_assigned_by_foreign` (`assigned_by`),
  CONSTRAINT `application_assignments_application_id_foreign` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE,
  CONSTRAINT `application_assignments_assigned_by_foreign` FOREIGN KEY (`assigned_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `application_assignments_assigned_to_foreign` FOREIGN KEY (`assigned_to`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `application_assignments` DISABLE KEYS */;
/*!40000 ALTER TABLE `application_assignments` ENABLE KEYS */;
DROP TABLE IF EXISTS `application_communications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `application_communications` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint(20) unsigned NOT NULL,
  `channel` varchar(20) NOT NULL,
  `recipient_type` varchar(20) NOT NULL,
  `recipient_name` varchar(255) DEFAULT NULL,
  `destination` varchar(255) DEFAULT NULL,
  `subject` varchar(255) DEFAULT NULL,
  `body` text NOT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'queued',
  `provider` varchar(60) DEFAULT NULL,
  `provider_message_id` varchar(255) DEFAULT NULL,
  `error` text DEFAULT NULL,
  `sent_by` bigint(20) unsigned DEFAULT NULL,
  `sent_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `application_communications_sent_by_foreign` (`sent_by`),
  KEY `application_communications_application_id_created_at_index` (`application_id`,`created_at`),
  KEY `application_communications_channel_index` (`channel`),
  KEY `application_communications_recipient_type_index` (`recipient_type`),
  KEY `application_communications_status_index` (`status`),
  CONSTRAINT `application_communications_application_id_foreign` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE,
  CONSTRAINT `application_communications_sent_by_foreign` FOREIGN KEY (`sent_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `application_communications` DISABLE KEYS */;
/*!40000 ALTER TABLE `application_communications` ENABLE KEYS */;
DROP TABLE IF EXISTS `application_documents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `application_documents` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint(20) unsigned NOT NULL,
  `document_rule_id` bigint(20) unsigned DEFAULT NULL,
  `doc_type` varchar(80) NOT NULL,
  `label` varchar(255) DEFAULT NULL,
  `file_path` varchar(255) NOT NULL,
  `original_name` varchar(255) DEFAULT NULL,
  `mime_type` varchar(120) DEFAULT NULL,
  `size_bytes` bigint(20) unsigned DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'pending',
  `uploaded_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `application_documents_application_id_foreign` (`application_id`),
  KEY `application_documents_document_rule_id_foreign` (`document_rule_id`),
  KEY `application_documents_uploaded_by_foreign` (`uploaded_by`),
  KEY `application_documents_doc_type_index` (`doc_type`),
  KEY `application_documents_status_index` (`status`),
  CONSTRAINT `application_documents_application_id_foreign` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE,
  CONSTRAINT `application_documents_document_rule_id_foreign` FOREIGN KEY (`document_rule_id`) REFERENCES `document_rules` (`id`) ON DELETE SET NULL,
  CONSTRAINT `application_documents_uploaded_by_foreign` FOREIGN KEY (`uploaded_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `application_documents` DISABLE KEYS */;
/*!40000 ALTER TABLE `application_documents` ENABLE KEYS */;
DROP TABLE IF EXISTS `application_drafts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `application_drafts` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `partner_id` bigint(20) unsigned NOT NULL,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `service_id` bigint(20) unsigned DEFAULT NULL,
  `product_id` bigint(20) unsigned DEFAULT NULL,
  `form_id` bigint(20) unsigned DEFAULT NULL,
  `title` varchar(255) DEFAULT NULL,
  `payload` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`payload`)),
  `status` varchar(40) NOT NULL DEFAULT 'DRAFT',
  `last_saved_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `application_drafts_user_id_foreign` (`user_id`),
  KEY `application_drafts_service_id_foreign` (`service_id`),
  KEY `application_drafts_product_id_foreign` (`product_id`),
  KEY `application_drafts_form_id_foreign` (`form_id`),
  KEY `application_drafts_partner_id_status_index` (`partner_id`,`status`),
  KEY `application_drafts_status_index` (`status`),
  CONSTRAINT `application_drafts_form_id_foreign` FOREIGN KEY (`form_id`) REFERENCES `application_forms` (`id`) ON DELETE SET NULL,
  CONSTRAINT `application_drafts_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE CASCADE,
  CONSTRAINT `application_drafts_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE SET NULL,
  CONSTRAINT `application_drafts_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE SET NULL,
  CONSTRAINT `application_drafts_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `application_drafts` DISABLE KEYS */;
/*!40000 ALTER TABLE `application_drafts` ENABLE KEYS */;
DROP TABLE IF EXISTS `application_forms`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `application_forms` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `service_id` bigint(20) unsigned DEFAULT NULL,
  `product_id` bigint(20) unsigned DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `instructions` text DEFAULT NULL,
  `status` enum('draft','published','archived') NOT NULL DEFAULT 'draft',
  `current_version` int(10) unsigned NOT NULL DEFAULT 1,
  `generated_by` varchar(20) NOT NULL DEFAULT 'manual',
  `ai_prompt` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `application_forms_slug_unique` (`slug`),
  KEY `application_forms_service_id_foreign` (`service_id`),
  KEY `application_forms_product_id_foreign` (`product_id`),
  KEY `application_forms_status_index` (`status`),
  CONSTRAINT `application_forms_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `application_forms_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `application_forms` DISABLE KEYS */;
INSERT INTO `application_forms` VALUES
(1,7,NULL,'Personal Loan Application','personal-loan-application','Apply for a personal loan through a SetuServe partner centre.','Provide accurate personal and income details, and upload legible PAN and Aadhaar documents.','published',1,'manual',NULL,'2026-12-11 11:12:50','2026-12-11 11:12:50');
/*!40000 ALTER TABLE `application_forms` ENABLE KEYS */;
DROP TABLE IF EXISTS `application_remarks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `application_remarks` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint(20) unsigned NOT NULL,
  `body` text NOT NULL,
  `is_internal` tinyint(1) NOT NULL DEFAULT 0,
  `created_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `application_remarks_application_id_foreign` (`application_id`),
  KEY `application_remarks_created_by_foreign` (`created_by`),
  CONSTRAINT `application_remarks_application_id_foreign` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE,
  CONSTRAINT `application_remarks_created_by_foreign` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `application_remarks` DISABLE KEYS */;
/*!40000 ALTER TABLE `application_remarks` ENABLE KEYS */;
DROP TABLE IF EXISTS `application_responses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `application_responses` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint(20) unsigned NOT NULL,
  `form_field_id` bigint(20) unsigned DEFAULT NULL,
  `field_name` varchar(255) NOT NULL,
  `value` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `application_responses_application_id_foreign` (`application_id`),
  KEY `application_responses_form_field_id_foreign` (`form_field_id`),
  KEY `application_responses_field_name_index` (`field_name`),
  CONSTRAINT `application_responses_application_id_foreign` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE,
  CONSTRAINT `application_responses_form_field_id_foreign` FOREIGN KEY (`form_field_id`) REFERENCES `form_fields` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `application_responses` DISABLE KEYS */;
/*!40000 ALTER TABLE `application_responses` ENABLE KEYS */;
DROP TABLE IF EXISTS `application_status_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `application_status_history` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint(20) unsigned NOT NULL,
  `from_status` varchar(40) DEFAULT NULL,
  `to_status` varchar(40) NOT NULL,
  `reason` text DEFAULT NULL,
  `changed_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `application_status_history_application_id_foreign` (`application_id`),
  KEY `application_status_history_changed_by_foreign` (`changed_by`),
  KEY `application_status_history_to_status_index` (`to_status`),
  CONSTRAINT `application_status_history_application_id_foreign` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE,
  CONSTRAINT `application_status_history_changed_by_foreign` FOREIGN KEY (`changed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `application_status_history` DISABLE KEYS */;
/*!40000 ALTER TABLE `application_status_history` ENABLE KEYS */;
DROP TABLE IF EXISTS `application_statuses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `application_statuses` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(40) NOT NULL,
  `label` varchar(255) NOT NULL,
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `is_terminal` tinyint(1) NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `application_statuses_code_unique` (`code`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `application_statuses` DISABLE KEYS */;
INSERT INTO `application_statuses` VALUES
(1,'NEW','New',1,0,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(2,'SUBMITTED','Submitted',2,0,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(3,'UNDER_REVIEW','Under Review',3,0,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(4,'DOCUMENT_REQUIRED','Document Required',4,0,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(5,'DOCUMENT_VERIFICATION','Document Verification',5,0,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(6,'APPROVED','Approved',6,0,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(7,'IN_PROCESS','In Process',7,0,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(8,'DISBURSED','Disbursed',8,0,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(9,'COMPLETED','Completed',9,1,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(10,'REJECTED','Rejected',10,1,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(11,'ON_HOLD','On Hold',11,0,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(12,'CANCELLED','Cancelled',12,1,1,'2026-12-11 11:12:50','2026-12-11 11:12:50');
/*!40000 ALTER TABLE `application_statuses` ENABLE KEYS */;
DROP TABLE IF EXISTS `applications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `applications` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `application_code` varchar(255) NOT NULL,
  `customer_id` bigint(20) unsigned NOT NULL,
  `service_id` bigint(20) unsigned NOT NULL,
  `product_id` bigint(20) unsigned DEFAULT NULL,
  `partner_id` bigint(20) unsigned DEFAULT NULL,
  `field_agent_id` bigint(20) unsigned DEFAULT NULL,
  `assigned_rm_id` bigint(20) unsigned DEFAULT NULL,
  `form_version_id` bigint(20) unsigned DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'NEW',
  `service_charge` decimal(14,2) NOT NULL DEFAULT 0.00,
  `customer_price` decimal(14,2) NOT NULL DEFAULT 0.00,
  `wallet_transaction_id` bigint(20) unsigned DEFAULT NULL,
  `remarks` text DEFAULT NULL,
  `communication_target` varchar(20) DEFAULT NULL,
  `communication_confirmed_at` timestamp NULL DEFAULT NULL,
  `communication_notes` text DEFAULT NULL,
  `submitted_at` timestamp NULL DEFAULT NULL,
  `completed_at` timestamp NULL DEFAULT NULL,
  `created_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `applications_application_code_unique` (`application_code`),
  KEY `applications_customer_id_foreign` (`customer_id`),
  KEY `applications_service_id_foreign` (`service_id`),
  KEY `applications_product_id_foreign` (`product_id`),
  KEY `applications_field_agent_id_foreign` (`field_agent_id`),
  KEY `applications_form_version_id_foreign` (`form_version_id`),
  KEY `applications_created_by_foreign` (`created_by`),
  KEY `applications_partner_id_status_index` (`partner_id`,`status`),
  KEY `applications_assigned_rm_id_status_index` (`assigned_rm_id`,`status`),
  KEY `applications_status_index` (`status`),
  CONSTRAINT `applications_assigned_rm_id_foreign` FOREIGN KEY (`assigned_rm_id`) REFERENCES `relationship_managers` (`id`) ON DELETE SET NULL,
  CONSTRAINT `applications_created_by_foreign` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `applications_customer_id_foreign` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE,
  CONSTRAINT `applications_field_agent_id_foreign` FOREIGN KEY (`field_agent_id`) REFERENCES `field_agents` (`id`) ON DELETE SET NULL,
  CONSTRAINT `applications_form_version_id_foreign` FOREIGN KEY (`form_version_id`) REFERENCES `form_versions` (`id`) ON DELETE SET NULL,
  CONSTRAINT `applications_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE SET NULL,
  CONSTRAINT `applications_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE SET NULL,
  CONSTRAINT `applications_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `applications` DISABLE KEYS */;
/*!40000 ALTER TABLE `applications` ENABLE KEYS */;
DROP TABLE IF EXISTS `audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_logs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `action` varchar(80) NOT NULL,
  `subject_type` varchar(80) DEFAULT NULL,
  `subject_id` bigint(20) unsigned DEFAULT NULL,
  `description` varchar(255) DEFAULT NULL,
  `old_values` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`old_values`)),
  `new_values` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`new_values`)),
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `audit_logs_user_id_foreign` (`user_id`),
  KEY `audit_logs_subject_type_subject_id_index` (`subject_type`,`subject_id`),
  KEY `audit_logs_action_index` (`action`),
  CONSTRAINT `audit_logs_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `audit_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `audit_logs` ENABLE KEYS */;
DROP TABLE IF EXISTS `bank_statement_imports`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `bank_statement_imports` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `import_no` varchar(60) NOT NULL,
  `file_name` varchar(255) NOT NULL,
  `file_path` varchar(255) NOT NULL,
  `file_size` bigint(20) unsigned NOT NULL DEFAULT 0,
  `file_hash` varchar(64) DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'pending',
  `total_rows` int(10) unsigned NOT NULL DEFAULT 0,
  `imported_rows` int(10) unsigned NOT NULL DEFAULT 0,
  `matched_rows` int(10) unsigned NOT NULL DEFAULT 0,
  `unmatched_rows` int(10) unsigned NOT NULL DEFAULT 0,
  `duplicate_rows` int(10) unsigned NOT NULL DEFAULT 0,
  `error_message` text DEFAULT NULL,
  `uploaded_by` bigint(20) unsigned DEFAULT NULL,
  `processed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `bank_statement_imports_import_no_unique` (`import_no`),
  KEY `bank_statement_imports_uploaded_by_foreign` (`uploaded_by`),
  KEY `bank_statement_imports_file_hash_index` (`file_hash`),
  KEY `bank_statement_imports_status_index` (`status`),
  CONSTRAINT `bank_statement_imports_uploaded_by_foreign` FOREIGN KEY (`uploaded_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `bank_statement_imports` DISABLE KEYS */;
/*!40000 ALTER TABLE `bank_statement_imports` ENABLE KEYS */;
DROP TABLE IF EXISTS `bank_statement_transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `bank_statement_transactions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `bank_statement_import_id` bigint(20) unsigned DEFAULT NULL,
  `utr` varchar(80) NOT NULL,
  `transaction_date` date DEFAULT NULL,
  `value_date` date DEFAULT NULL,
  `amount` decimal(14,2) NOT NULL,
  `direction` varchar(20) NOT NULL DEFAULT 'credit',
  `description` text DEFAULT NULL,
  `reference_no` varchar(120) DEFAULT NULL,
  `payer_name` varchar(160) DEFAULT NULL,
  `payer_account` varchar(80) DEFAULT NULL,
  `bank_name` varchar(120) DEFAULT NULL,
  `raw_row` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`raw_row`)),
  `status` varchar(40) NOT NULL DEFAULT 'unmatched',
  `matched_payment_order_id` bigint(20) unsigned DEFAULT NULL,
  `matched_payment_transaction_id` bigint(20) unsigned DEFAULT NULL,
  `match_method` varchar(60) DEFAULT NULL,
  `failure_reason` text DEFAULT NULL,
  `matched_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `bank_statement_transactions_utr_unique` (`utr`),
  KEY `bank_statement_transactions_bank_statement_import_id_foreign` (`bank_statement_import_id`),
  KEY `bank_statement_transactions_status_amount_index` (`status`,`amount`),
  KEY `bank_statement_transactions_transaction_date_index` (`transaction_date`),
  KEY `bank_statement_transactions_direction_index` (`direction`),
  KEY `bank_statement_transactions_reference_no_index` (`reference_no`),
  KEY `bank_statement_transactions_status_index` (`status`),
  KEY `bank_statement_transactions_matched_payment_order_id_index` (`matched_payment_order_id`),
  KEY `bank_statement_transactions_matched_payment_transaction_id_index` (`matched_payment_transaction_id`),
  CONSTRAINT `bank_statement_transactions_bank_statement_import_id_foreign` FOREIGN KEY (`bank_statement_import_id`) REFERENCES `bank_statement_imports` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `bank_statement_transactions` DISABLE KEYS */;
/*!40000 ALTER TABLE `bank_statement_transactions` ENABLE KEYS */;
DROP TABLE IF EXISTS `blog_banners`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `blog_banners` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `key` varchar(80) NOT NULL,
  `title` varchar(255) NOT NULL,
  `subtitle` varchar(255) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `badge` varchar(255) DEFAULT NULL,
  `cta_label` varchar(255) DEFAULT NULL,
  `cta_url` varchar(255) NOT NULL,
  `placement` varchar(40) NOT NULL DEFAULT 'index_hero',
  `service_category_id` bigint(20) unsigned DEFAULT NULL,
  `theme` varchar(40) NOT NULL DEFAULT 'brand',
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `starts_at` timestamp NULL DEFAULT NULL,
  `ends_at` timestamp NULL DEFAULT NULL,
  `impressions` int(10) unsigned NOT NULL DEFAULT 0,
  `clicks` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `blog_banners_key_unique` (`key`),
  KEY `blog_banners_service_category_id_foreign` (`service_category_id`),
  KEY `blog_banners_placement_is_active_sort_order_index` (`placement`,`is_active`,`sort_order`),
  KEY `blog_banners_placement_index` (`placement`),
  KEY `blog_banners_is_active_index` (`is_active`),
  CONSTRAINT `blog_banners_service_category_id_foreign` FOREIGN KEY (`service_category_id`) REFERENCES `service_categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `blog_banners` DISABLE KEYS */;
INSERT INTO `blog_banners` VALUES
(1,'cibil-detailed-report','Check your CIBIL Detailed report at ₹149/-','No OTP required','Get a detailed CIBIL report from a SetuServe partner centre. No OTP, no hidden charges and instant assistance.','Limited offer','Check your report','/services#credit-services','index_hero',1,'orange',1,1,NULL,NULL,0,0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(2,'become-a-partner','Become a Partner','Start earning from day one','Join thousands of CSC centres, banking points and digital seva kendras already delivering services on SetuServe.','Partner programme','Become a Partner','/become-a-partner','index_hero',NULL,'navy',2,1,NULL,NULL,0,0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(3,'post-category-service-ads','Post category type service ads','Reach the right customers','Publish service ads by category and reach customers actively looking for that service near them.','Advertising','Post your ad','/services','index_hero',NULL,'blue',3,1,NULL,NULL,0,0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(4,'loan-in-a-minute','Get a Loan in a minute up to ₹40L','Fast assistance, faster processing','Submit a personal or business loan application in minutes and get partner assistance at your nearest centre.','Loan services','Apply now','/services#loan-services','index_hero',2,'brand',4,1,NULL,NULL,0,0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(5,'cibil-inline','Check your CIBIL Detailed report at ₹149/-','No OTP required','Available at every SetuServe partner centre across India.','Limited offer','Check your report','/services#credit-services','index_inline',1,'orange',1,1,NULL,NULL,0,0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(6,'partner-inline','Become a Partner','Grow with the SetuServe network','Registration, KYC and activation support for new service centres.','Partner programme','Become a Partner','/become-a-partner','index_inline',NULL,'navy',2,1,NULL,NULL,0,0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(7,'post-top','Post category type service ads','Promote your services to the right audience','Choose a service category and publish an ad that reaches customers searching for it.','Advertising','Post your ad','/services','post_top',NULL,'blue',1,1,NULL,NULL,0,0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(8,'post-bottom-loan','Get a Loan in a minute up to ₹40L','Personal, business and home loan assistance','Visit a SetuServe partner centre and get help with your loan application end to end.','Loan services','Apply now','/services#loan-services','post_bottom',2,'brand',1,1,NULL,NULL,0,0,'2026-12-11 11:12:50','2026-12-11 11:12:50');
/*!40000 ALTER TABLE `blog_banners` ENABLE KEYS */;
DROP TABLE IF EXISTS `blog_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `blog_categories` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `blog_categories_slug_unique` (`slug`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `blog_categories` DISABLE KEYS */;
INSERT INTO `blog_categories` VALUES
(1,'Guides','guides','Practical how-to guides for partners, agents and customers.',0,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(2,'Credit & Loans','credit-loans','Credit score, loan and documentation awareness content.',0,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(3,'Partner News','partner-news','Platform updates, network news and success stories.',0,1,'2026-12-11 11:12:50','2026-12-11 11:12:50');
/*!40000 ALTER TABLE `blog_categories` ENABLE KEYS */;
DROP TABLE IF EXISTS `blog_media`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `blog_media` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `blog_post_id` bigint(20) unsigned DEFAULT NULL,
  `file_path` varchar(255) NOT NULL,
  `original_name` varchar(255) DEFAULT NULL,
  `mime_type` varchar(120) DEFAULT NULL,
  `size_bytes` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `blog_media_blog_post_id_foreign` (`blog_post_id`),
  CONSTRAINT `blog_media_blog_post_id_foreign` FOREIGN KEY (`blog_post_id`) REFERENCES `blog_posts` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `blog_media` DISABLE KEYS */;
/*!40000 ALTER TABLE `blog_media` ENABLE KEYS */;
DROP TABLE IF EXISTS `blog_posts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `blog_posts` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `blog_category_id` bigint(20) unsigned DEFAULT NULL,
  `author_id` bigint(20) unsigned DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `excerpt` text DEFAULT NULL,
  `content` longtext DEFAULT NULL,
  `featured_image_path` varchar(255) DEFAULT NULL,
  `status` enum('draft','scheduled','published','unpublished') NOT NULL DEFAULT 'draft',
  `published_at` timestamp NULL DEFAULT NULL,
  `scheduled_for` timestamp NULL DEFAULT NULL,
  `seo_title` varchar(255) DEFAULT NULL,
  `seo_description` varchar(512) DEFAULT NULL,
  `focus_keyword` varchar(120) DEFAULT NULL,
  `canonical_url` varchar(255) DEFAULT NULL,
  `open_graph` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`open_graph`)),
  `local_seo` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`local_seo`)),
  `global_seo` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`global_seo`)),
  `views` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `blog_posts_slug_unique` (`slug`),
  KEY `blog_posts_blog_category_id_foreign` (`blog_category_id`),
  KEY `blog_posts_author_id_foreign` (`author_id`),
  KEY `blog_posts_status_index` (`status`),
  CONSTRAINT `blog_posts_author_id_foreign` FOREIGN KEY (`author_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `blog_posts_blog_category_id_foreign` FOREIGN KEY (`blog_category_id`) REFERENCES `blog_categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `blog_posts` DISABLE KEYS */;
INSERT INTO `blog_posts` VALUES
(1,2,NULL,'How to check your CIBIL score the right way','how-to-check-your-cibil-score-the-right-way','A practical guide to reading your credit report, understanding the score bands and fixing common errors before you apply for a loan.','A credit report is a financial snapshot that lenders use to decide whether to approve a loan application. Understanding what sits inside your report is the fastest way to improve your chances.\n\nStart by checking the four bureau reports once a year. Look at the repayment history first, because every missed EMI stays on your record for up to 24 months. Next, verify that the loan accounts listed actually belong to you — a wrong address or a duplicate account pulls the score down.\n\nIf you spot an error, raise a dispute with the bureau and keep the acknowledgement. Most disputes are resolved within 30 days.\n\nFinally, keep your credit utilisation below 30 per cent of the sanctioned limit. Revolving a small amount every month is far safer than maxing out one card.',NULL,'published','2026-11-18 11:12:50',NULL,'How to check your CIBIL score the right way | SetuServe','A practical guide to reading your credit report, understanding the score bands and fixing common errors before you apply for a loan.','CIBIL score',NULL,NULL,'{\"meta_title\":\"How to check your CIBIL score the right way | SetuServe in Nagpur\",\"meta_description\":\"A practical guide to reading your credit report, understanding the score bands and fixing common errors before you apply for a loan. Available in Maharashtra,\",\"keywords\":[\"CIBIL score\",\"CIBIL score Nagpur\",\"CIBIL score Maharashtra\",\"cibil score consultation\"],\"city\":\"Nagpur\",\"state\":\"Maharashtra\",\"service_slug\":\"cibil-score-consultation\"}','{\"meta_title\":\"How to check your CIBIL score the right way | SetuServe\",\"meta_description\":\"A practical guide to reading your credit report, understanding the score bands and fixing common errors before you apply for a loan.\",\"keywords\":[\"CIBIL score\",\"SetuServe\",\"online service partner India\",\"digital service centre India\"],\"canonical_url\":\"\",\"og_title\":\"How to check your CIBIL score the right way | SetuServe\",\"og_description\":\"A practical guide to reading your credit report, understanding the score bands and fixing common errors before you apply for a loan.\",\"og_type\":\"article\",\"twitter_card\":\"summary_large_image\",\"robots\":\"index, follow\"}',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(2,2,NULL,'What documents do you need for a personal loan?','documents-needed-for-a-personal-loan','PAN, Aadhaar, income proof and bank statements — the exact list, and how to keep each one acceptable.','Lenders usually ask for four things: identity, address, income and bank statements.\n\nKeep your PAN card and Aadhaar ready, with the name and date of birth matching each other exactly. For salaried applicants, the last three months of salary slips plus the latest bank statement cover income proof. Self-employed applicants need filed ITRs and the same bank statements for the same period.\n\nScanned documents should be legible, full page and unedited. Photograph the original rather than a photocopy so the text stays sharp on screen.\n\nA SetuServe partner can collect and verify these documents for you at your centre, so you do not need to visit a branch.',NULL,'published','2026-12-02 11:12:50',NULL,'What documents do you need for a personal loan? | SetuServe','PAN, Aadhaar, income proof and bank statements — the exact list, and how to keep each one acceptable.','personal loan documents',NULL,NULL,'{\"meta_title\":\"What documents do you need for a personal loan? | SetuServe in Pune\",\"meta_description\":\"PAN, Aadhaar, income proof and bank statements \\u2014 the exact list, and how to keep each one acceptable. Available in Maharashtra, Pune.\",\"keywords\":[\"personal loan documents\",\"personal loan documents Pune\",\"personal loan documents Maharashtra\",\"personal loan\"],\"city\":\"Pune\",\"state\":\"Maharashtra\",\"service_slug\":\"personal-loan\"}','{\"meta_title\":\"What documents do you need for a personal loan? | SetuServe\",\"meta_description\":\"PAN, Aadhaar, income proof and bank statements \\u2014 the exact list, and how to keep each one acceptable.\",\"keywords\":[\"personal loan documents\",\"SetuServe\",\"online service partner India\",\"digital service centre India\"],\"canonical_url\":\"\",\"og_title\":\"What documents do you need for a personal loan? | SetuServe\",\"og_description\":\"PAN, Aadhaar, income proof and bank statements \\u2014 the exact list, and how to keep each one acceptable.\",\"og_type\":\"article\",\"twitter_card\":\"summary_large_image\",\"robots\":\"index, follow\"}',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(3,1,NULL,'Starting a service centre: the first 30 days','starting-a-service-centre-first-30-days','How new SetuServe partners set up their centre, onboard their first customers and start earning commission.','The first month decides how profitable a centre becomes. Register on SetuServe, complete your KYC and get your Partner ID active before you accept walk-ins.\n\nNext, learn the four highest-margin services on the platform and keep their document checklist printed near your counter. When a customer arrives, run the application on the tablet or a laptop and submit it while they wait.\n\nTrack every application in the dashboard. Applications that sit in document verification for more than 48 hours cost you commission, so chase the customer the same day.\n\nBy day 30, aim for five completed applications. That is enough to understand your footfall and to plan whether you need a second counter.',NULL,'published','2026-11-29 11:12:50',NULL,'Starting a service centre: the first 30 days | SetuServe','How new SetuServe partners set up their centre, onboard their first customers and start earning commission.','service centre business',NULL,NULL,'{\"meta_title\":\"Starting a service centre: the first 30 days | SetuServe in Indore\",\"meta_description\":\"How new SetuServe partners set up their centre, onboard their first customers and start earning commission. Available in Madhya Pradesh, Indore.\",\"keywords\":[\"service centre business\",\"service centre business Indore\",\"service centre business Madhya Pradesh\",\"business loan\"],\"city\":\"Indore\",\"state\":\"Madhya Pradesh\",\"service_slug\":\"business-loan\"}','{\"meta_title\":\"Starting a service centre: the first 30 days | SetuServe\",\"meta_description\":\"How new SetuServe partners set up their centre, onboard their first customers and start earning commission.\",\"keywords\":[\"service centre business\",\"SetuServe\",\"online service partner India\",\"digital service centre India\"],\"canonical_url\":\"\",\"og_title\":\"Starting a service centre: the first 30 days | SetuServe\",\"og_description\":\"How new SetuServe partners set up their centre, onboard their first customers and start earning commission.\",\"og_type\":\"article\",\"twitter_card\":\"summary_large_image\",\"robots\":\"index, follow\"}',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(4,3,NULL,'How SetuServe commission is calculated','how-setuserve-commission-is-calculated','Loan commission is earned on verified disbursement, other commission on the service charge you actually paid.','SetuServe pays two kinds of commission.\n\nLoan commission is calculated on the amount a lender actually disbursed, and only after the disbursement has been verified. This means the commission on a loan that is sanctioned but not disbursed is not counted.\n\nFor every other service, commission is calculated on the partner service charge you paid, and it is credited once the application reaches the completed state.\n\nYour wallet balance, commission ledger and payout statements are all available in the partner dashboard, with a full history of every credit and debit.',NULL,'published','2026-11-24 11:12:50',NULL,'How SetuServe commission is calculated | SetuServe','Loan commission is earned on verified disbursement, other commission on the service charge you actually paid.','partner commission',NULL,NULL,'{\"meta_title\":\"How SetuServe commission is calculated | SetuServe in Jaipur\",\"meta_description\":\"Loan commission is earned on verified disbursement, other commission on the service charge you actually paid. Available in Rajasthan, Jaipur.\",\"keywords\":[\"partner commission\",\"partner commission Jaipur\",\"partner commission Rajasthan\"],\"city\":\"Jaipur\",\"state\":\"Rajasthan\",\"service_slug\":\"\"}','{\"meta_title\":\"How SetuServe commission is calculated | SetuServe\",\"meta_description\":\"Loan commission is earned on verified disbursement, other commission on the service charge you actually paid.\",\"keywords\":[\"partner commission\",\"SetuServe\",\"online service partner India\",\"digital service centre India\"],\"canonical_url\":\"\",\"og_title\":\"How SetuServe commission is calculated | SetuServe\",\"og_description\":\"Loan commission is earned on verified disbursement, other commission on the service charge you actually paid.\",\"og_type\":\"article\",\"twitter_card\":\"summary_large_image\",\"robots\":\"index, follow\"}',0,'2026-12-11 11:12:50','2026-12-11 11:12:50');
/*!40000 ALTER TABLE `blog_posts` ENABLE KEYS */;
DROP TABLE IF EXISTS `cache`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `cache` (
  `key` varchar(255) NOT NULL,
  `value` mediumtext NOT NULL,
  `expiration` int(11) NOT NULL,
  PRIMARY KEY (`key`),
  KEY `cache_expiration_index` (`expiration`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `cache` DISABLE KEYS */;
/*!40000 ALTER TABLE `cache` ENABLE KEYS */;
DROP TABLE IF EXISTS `cache_locks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `cache_locks` (
  `key` varchar(255) NOT NULL,
  `owner` varchar(255) NOT NULL,
  `expiration` int(11) NOT NULL,
  PRIMARY KEY (`key`),
  KEY `cache_locks_expiration_index` (`expiration`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `cache_locks` DISABLE KEYS */;
/*!40000 ALTER TABLE `cache_locks` ENABLE KEYS */;
DROP TABLE IF EXISTS `centre_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `centre_categories` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(120) NOT NULL,
  `slug` varchar(120) NOT NULL,
  `description` text DEFAULT NULL,
  `icon` varchar(60) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `created_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `centre_categories_name_unique` (`name`),
  UNIQUE KEY `centre_categories_slug_unique` (`slug`),
  KEY `centre_categories_created_by_foreign` (`created_by`),
  KEY `centre_categories_is_active_index` (`is_active`),
  CONSTRAINT `centre_categories_created_by_foreign` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `centre_categories` DISABLE KEYS */;
INSERT INTO `centre_categories` VALUES
(1,'CSC / Common Service Centre','csc-common-service-centre','Common service centre offering assisted government and banking services.','building-2',1,10,NULL,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(2,'Retail Service Centre','retail-service-centre','Neighbourhood retail service centre.','store',1,20,NULL,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(3,'Banking Correspondent','banking-correspondent','Banking correspondent outlet.','landmark',1,30,NULL,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(4,'Micro ATM / AePS Agent','micro-atm-aeps-agent','Micro ATM and AePS banking correspondent.','credit-card',1,40,NULL,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(5,'Insurance Agent','insurance-agent','Insurance point of sale.','shield-check',1,50,NULL,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(6,'Loan / Credit Point','loan-credit-point','Loan disbursement and credit point.','hand-coins',1,60,NULL,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(7,'Telecom / Recharge Point','telecom-recharge-point','Telecom and bill payment point.','smartphone',1,70,NULL,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(8,'e-Governance / Aadhaar Centre','e-governance-aadhaar-centre','Aadhaar and e-Governance service centre.','fingerprint',1,80,NULL,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(9,'Payment / BBPS Point','payment-bbps-point','Bill payment and BBPS collection point.','qr-code',1,90,NULL,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(10,'Other Centre','other-centre','Any other retail centre approved by the platform.','more-horizontal',1,99,NULL,'2026-12-11 11:12:50','2026-12-11 11:12:50');
/*!40000 ALTER TABLE `centre_categories` ENABLE KEYS */;
DROP TABLE IF EXISTS `centre_registration_documents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `centre_registration_documents` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `centre_registration_id` bigint(20) unsigned NOT NULL,
  `doc_type` varchar(60) NOT NULL,
  `file_path` varchar(255) NOT NULL,
  `original_name` varchar(255) DEFAULT NULL,
  `mime_type` varchar(120) DEFAULT NULL,
  `size_bytes` bigint(20) unsigned DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'pending',
  `remarks` text DEFAULT NULL,
  `verified_by` bigint(20) unsigned DEFAULT NULL,
  `verified_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `centre_registration_documents_centre_registration_id_foreign` (`centre_registration_id`),
  KEY `centre_registration_documents_verified_by_foreign` (`verified_by`),
  KEY `centre_registration_documents_doc_type_index` (`doc_type`),
  KEY `centre_registration_documents_status_index` (`status`),
  CONSTRAINT `centre_registration_documents_centre_registration_id_foreign` FOREIGN KEY (`centre_registration_id`) REFERENCES `centre_registrations` (`id`) ON DELETE CASCADE,
  CONSTRAINT `centre_registration_documents_verified_by_foreign` FOREIGN KEY (`verified_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `centre_registration_documents` DISABLE KEYS */;
/*!40000 ALTER TABLE `centre_registration_documents` ENABLE KEYS */;
DROP TABLE IF EXISTS `centre_registration_refunds`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `centre_registration_refunds` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `refund_id` varchar(40) NOT NULL,
  `centre_registration_id` bigint(20) unsigned NOT NULL,
  `payment_order_id` bigint(20) unsigned DEFAULT NULL,
  `amount` decimal(16,2) NOT NULL,
  `method` varchar(40) NOT NULL DEFAULT 'original_payment_method',
  `gateway_refund_id` varchar(120) DEFAULT NULL,
  `status` enum('pending','processing','refunded','failed') NOT NULL DEFAULT 'pending',
  `reason` text DEFAULT NULL,
  `requested_by` bigint(20) unsigned DEFAULT NULL,
  `processed_by` bigint(20) unsigned DEFAULT NULL,
  `requested_at` timestamp NULL DEFAULT NULL,
  `processed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `centre_registration_refunds_refund_id_unique` (`refund_id`),
  KEY `centre_registration_refunds_centre_registration_id_foreign` (`centre_registration_id`),
  KEY `centre_registration_refunds_requested_by_foreign` (`requested_by`),
  KEY `centre_registration_refunds_processed_by_foreign` (`processed_by`),
  KEY `centre_registration_refunds_gateway_refund_id_index` (`gateway_refund_id`),
  KEY `centre_registration_refunds_status_index` (`status`),
  CONSTRAINT `centre_registration_refunds_centre_registration_id_foreign` FOREIGN KEY (`centre_registration_id`) REFERENCES `centre_registrations` (`id`) ON DELETE CASCADE,
  CONSTRAINT `centre_registration_refunds_processed_by_foreign` FOREIGN KEY (`processed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `centre_registration_refunds_requested_by_foreign` FOREIGN KEY (`requested_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `centre_registration_refunds` DISABLE KEYS */;
/*!40000 ALTER TABLE `centre_registration_refunds` ENABLE KEYS */;
DROP TABLE IF EXISTS `centre_registration_sequences`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `centre_registration_sequences` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `state_code` varchar(10) NOT NULL,
  `last_number` bigint(20) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `centre_registration_sequences_state_code_unique` (`state_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `centre_registration_sequences` DISABLE KEYS */;
/*!40000 ALTER TABLE `centre_registration_sequences` ENABLE KEYS */;
DROP TABLE IF EXISTS `centre_registration_services`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `centre_registration_services` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `centre_registration_id` bigint(20) unsigned NOT NULL,
  `service_id` bigint(20) unsigned NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `centre_registration_service_unique` (`centre_registration_id`,`service_id`),
  KEY `centre_registration_services_service_id_foreign` (`service_id`),
  CONSTRAINT `centre_registration_services_centre_registration_id_foreign` FOREIGN KEY (`centre_registration_id`) REFERENCES `centre_registrations` (`id`) ON DELETE CASCADE,
  CONSTRAINT `centre_registration_services_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `centre_registration_services` DISABLE KEYS */;
/*!40000 ALTER TABLE `centre_registration_services` ENABLE KEYS */;
DROP TABLE IF EXISTS `centre_registrations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `centre_registrations` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `registration_id` varchar(40) NOT NULL,
  `field_agent_id` bigint(20) unsigned DEFAULT NULL,
  `centre_category_id` bigint(20) unsigned DEFAULT NULL,
  `centre_name` varchar(180) NOT NULL,
  `owner_name` varchar(180) NOT NULL,
  `owner_mobile` varchar(20) NOT NULL,
  `alternate_mobile` varchar(20) DEFAULT NULL,
  `email` varchar(180) DEFAULT NULL,
  `owner_dob` date DEFAULT NULL,
  `gender` varchar(20) DEFAULT NULL,
  `state` varchar(80) NOT NULL,
  `district` varchar(80) NOT NULL,
  `subdivision` varchar(120) DEFAULT NULL,
  `village_town` varchar(120) DEFAULT NULL,
  `address` text DEFAULT NULL,
  `pincode` varchar(10) DEFAULT NULL,
  `business_type` varchar(80) DEFAULT NULL,
  `services_offered` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`services_offered`)),
  `pan_number` varchar(20) DEFAULT NULL,
  `aadhaar_last4` varchar(4) DEFAULT NULL,
  `bank_name` varchar(160) DEFAULT NULL,
  `bank_account_number` varchar(40) DEFAULT NULL,
  `bank_account_name` varchar(180) DEFAULT NULL,
  `bank_ifsc` varchar(20) DEFAULT NULL,
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `location_captured_at` timestamp NULL DEFAULT NULL,
  `location_consent_given` tinyint(1) NOT NULL DEFAULT 0,
  `status` enum('DRAFT','PAYMENT_PENDING','PAYMENT_SUCCESS','UNDER_REVIEW','APPROVED','REJECTED') NOT NULL DEFAULT 'DRAFT',
  `payment_status` enum('PENDING','SUCCESS','FAILED','REFUND_PENDING','REFUNDED') NOT NULL DEFAULT 'PENDING',
  `application_fee` decimal(16,2) NOT NULL DEFAULT 2000.00,
  `payment_order_id` bigint(20) unsigned DEFAULT NULL,
  `payment_transaction_id` bigint(20) unsigned DEFAULT NULL,
  `payment_reference` varchar(120) DEFAULT NULL,
  `payment_verified_at` timestamp NULL DEFAULT NULL,
  `partner_id` bigint(20) unsigned DEFAULT NULL,
  `partner_code` varchar(40) DEFAULT NULL,
  `wallet_credit_status` enum('NOT_ELIGIBLE','PENDING','CREDITED','FAILED') NOT NULL DEFAULT 'NOT_ELIGIBLE',
  `wallet_transaction_id` bigint(20) unsigned DEFAULT NULL,
  `wallet_credited_at` timestamp NULL DEFAULT NULL,
  `wallet_credit_error` text DEFAULT NULL,
  `kyc_status` varchar(40) NOT NULL DEFAULT 'pending',
  `additional_info_requested` text DEFAULT NULL,
  `additional_info_requested_at` timestamp NULL DEFAULT NULL,
  `submitted_at` timestamp NULL DEFAULT NULL,
  `approved_at` timestamp NULL DEFAULT NULL,
  `approved_by` bigint(20) unsigned DEFAULT NULL,
  `rejected_at` timestamp NULL DEFAULT NULL,
  `rejected_by` bigint(20) unsigned DEFAULT NULL,
  `rejection_reason` text DEFAULT NULL,
  `admin_notes` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `centre_registrations_registration_id_unique` (`registration_id`),
  KEY `centre_registrations_centre_category_id_foreign` (`centre_category_id`),
  KEY `centre_registrations_partner_id_foreign` (`partner_id`),
  KEY `centre_registrations_wallet_transaction_id_foreign` (`wallet_transaction_id`),
  KEY `centre_registrations_approved_by_foreign` (`approved_by`),
  KEY `centre_registrations_rejected_by_foreign` (`rejected_by`),
  KEY `centre_registrations_field_agent_id_status_index` (`field_agent_id`,`status`),
  KEY `centre_registrations_state_district_index` (`state`,`district`),
  KEY `centre_registrations_owner_mobile_index` (`owner_mobile`),
  KEY `centre_registrations_state_index` (`state`),
  KEY `centre_registrations_district_index` (`district`),
  KEY `centre_registrations_status_index` (`status`),
  KEY `centre_registrations_payment_status_index` (`payment_status`),
  KEY `centre_registrations_payment_reference_index` (`payment_reference`),
  KEY `centre_registrations_partner_code_index` (`partner_code`),
  KEY `centre_registrations_wallet_credit_status_index` (`wallet_credit_status`),
  KEY `centre_registrations_kyc_status_index` (`kyc_status`),
  CONSTRAINT `centre_registrations_approved_by_foreign` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `centre_registrations_centre_category_id_foreign` FOREIGN KEY (`centre_category_id`) REFERENCES `centre_categories` (`id`) ON DELETE SET NULL,
  CONSTRAINT `centre_registrations_field_agent_id_foreign` FOREIGN KEY (`field_agent_id`) REFERENCES `field_agents` (`id`) ON DELETE SET NULL,
  CONSTRAINT `centre_registrations_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE SET NULL,
  CONSTRAINT `centre_registrations_rejected_by_foreign` FOREIGN KEY (`rejected_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `centre_registrations_wallet_transaction_id_foreign` FOREIGN KEY (`wallet_transaction_id`) REFERENCES `wallet_transactions` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `centre_registrations` DISABLE KEYS */;
/*!40000 ALTER TABLE `centre_registrations` ENABLE KEYS */;
DROP TABLE IF EXISTS `centres`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `centres` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `partner_id` bigint(20) unsigned NOT NULL,
  `name` varchar(255) NOT NULL,
  `type` varchar(60) NOT NULL,
  `state` varchar(80) NOT NULL,
  `district` varchar(80) NOT NULL,
  `address` text DEFAULT NULL,
  `pincode` varchar(10) DEFAULT NULL,
  `geo_lat` varchar(30) DEFAULT NULL,
  `geo_long` varchar(30) DEFAULT NULL,
  `seats` tinyint(3) unsigned NOT NULL DEFAULT 1,
  `is_primary` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `centres_partner_id_foreign` (`partner_id`),
  KEY `centres_state_index` (`state`),
  KEY `centres_district_index` (`district`),
  CONSTRAINT `centres_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `centres` DISABLE KEYS */;
/*!40000 ALTER TABLE `centres` ENABLE KEYS */;
DROP TABLE IF EXISTS `commission_approvals`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `commission_approvals` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `commission_transaction_id` bigint(20) unsigned NOT NULL,
  `action` varchar(40) NOT NULL,
  `approved_by` bigint(20) unsigned DEFAULT NULL,
  `remarks` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `commission_approvals_commission_transaction_id_foreign` (`commission_transaction_id`),
  KEY `commission_approvals_approved_by_foreign` (`approved_by`),
  CONSTRAINT `commission_approvals_approved_by_foreign` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `commission_approvals_commission_transaction_id_foreign` FOREIGN KEY (`commission_transaction_id`) REFERENCES `commission_transactions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `commission_approvals` DISABLE KEYS */;
/*!40000 ALTER TABLE `commission_approvals` ENABLE KEYS */;
DROP TABLE IF EXISTS `commission_beneficiaries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `commission_beneficiaries` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `commission_configuration_id` bigint(20) unsigned NOT NULL,
  `beneficiary_type` enum('partner','field_agent','distributor','master_distributor') NOT NULL,
  `share_percent` decimal(8,3) NOT NULL DEFAULT 0.000,
  `tier` int(10) unsigned NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `commission_beneficiaries_commission_configuration_id_foreign` (`commission_configuration_id`),
  KEY `commission_beneficiaries_beneficiary_type_index` (`beneficiary_type`),
  CONSTRAINT `commission_beneficiaries_commission_configuration_id_foreign` FOREIGN KEY (`commission_configuration_id`) REFERENCES `commission_configurations` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=71 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `commission_beneficiaries` DISABLE KEYS */;
INSERT INTO `commission_beneficiaries` VALUES
(1,1,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(2,1,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(3,2,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(4,2,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(5,3,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(6,3,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(7,4,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(8,4,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(9,5,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(10,5,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(11,6,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(12,6,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(13,7,'partner',70.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(14,7,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(15,7,'distributor',10.000,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(16,8,'partner',70.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(17,8,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(18,8,'distributor',10.000,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(19,9,'partner',70.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(20,9,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(21,9,'distributor',10.000,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(22,10,'partner',70.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(23,10,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(24,10,'distributor',10.000,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(25,11,'partner',70.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(26,11,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(27,11,'distributor',10.000,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(28,12,'partner',70.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(29,12,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(30,12,'distributor',10.000,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(31,13,'partner',70.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(32,13,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(33,13,'distributor',10.000,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(34,14,'partner',70.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(35,14,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(36,14,'distributor',10.000,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(37,15,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(38,15,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(39,16,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(40,16,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(41,17,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(42,17,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(43,18,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(44,18,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(45,19,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(46,19,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(47,20,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(48,20,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(49,21,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(50,21,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(51,22,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(52,22,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(53,23,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(54,23,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(55,24,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(56,24,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(57,25,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(58,25,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(59,26,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(60,26,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(61,27,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(62,27,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(63,28,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(64,28,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(65,29,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(66,29,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(67,30,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(68,30,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(69,31,'partner',80.000,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(70,31,'field_agent',20.000,2,'2026-12-11 11:12:49','2026-12-11 11:12:49');
/*!40000 ALTER TABLE `commission_beneficiaries` ENABLE KEYS */;
DROP TABLE IF EXISTS `commission_configurations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `commission_configurations` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `service_id` bigint(20) unsigned DEFAULT NULL,
  `product_id` bigint(20) unsigned DEFAULT NULL,
  `basis` enum('fixed','percentage','loan_disbursement') NOT NULL DEFAULT 'percentage',
  `amount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `rate` decimal(8,3) NOT NULL DEFAULT 0.000,
  `cap_amount` decimal(14,2) DEFAULT NULL,
  `requires_approval` tinyint(1) NOT NULL DEFAULT 1,
  `effective_from` date DEFAULT NULL,
  `effective_to` date DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `commission_type` varchar(60) NOT NULL DEFAULT 'per_application',
  `partner_level` varchar(60) DEFAULT NULL,
  `service_provider_id` bigint(20) unsigned DEFAULT NULL,
  `calculation_basis` text DEFAULT NULL,
  `minimum_eligible_amount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `maximum_eligible_amount` decimal(14,2) DEFAULT NULL,
  `service_category_id` bigint(20) unsigned DEFAULT NULL,
  `partner_id` bigint(20) unsigned DEFAULT NULL,
  `commission_trigger` varchar(60) DEFAULT NULL,
  `commission_description` text DEFAULT NULL,
  `eligible_amount_basis` varchar(60) NOT NULL DEFAULT 'customer_charge',
  PRIMARY KEY (`id`),
  KEY `commission_configurations_service_id_foreign` (`service_id`),
  KEY `commission_configurations_product_id_foreign` (`product_id`),
  KEY `commission_configurations_is_active_index` (`is_active`),
  KEY `commission_configurations_service_provider_id_foreign` (`service_provider_id`),
  KEY `commission_configurations_commission_type_index` (`commission_type`),
  KEY `commission_configurations_partner_level_index` (`partner_level`),
  KEY `commission_configurations_service_category_id_foreign` (`service_category_id`),
  KEY `commission_configurations_partner_id_foreign` (`partner_id`),
  CONSTRAINT `commission_configurations_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE SET NULL,
  CONSTRAINT `commission_configurations_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `commission_configurations_service_category_id_foreign` FOREIGN KEY (`service_category_id`) REFERENCES `service_categories` (`id`) ON DELETE SET NULL,
  CONSTRAINT `commission_configurations_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE,
  CONSTRAINT `commission_configurations_service_provider_id_foreign` FOREIGN KEY (`service_provider_id`) REFERENCES `service_providers` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=32 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `commission_configurations` DISABLE KEYS */;
INSERT INTO `commission_configurations` VALUES
(1,'Credit Report Assistance Commission',1,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(2,'CIBIL Score Consultation Commission',2,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(3,'Credit Profile Correction Guidance Commission',3,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(4,'DPD Rectification Guidance Commission',4,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(5,'Dispute Assistance Commission',5,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(6,'Written-Off Account Assistance Commission',6,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(7,'Personal Loan Commission',7,NULL,'loan_disbursement',0.00,2.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','per_disbursed_loan_amount',NULL,NULL,'On verified actual disbursed amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(8,'Business Loan Commission',8,NULL,'loan_disbursement',0.00,2.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','per_disbursed_loan_amount',NULL,NULL,'On verified actual disbursed amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(9,'Home Loan Commission',9,NULL,'loan_disbursement',0.00,2.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','per_disbursed_loan_amount',NULL,NULL,'On verified actual disbursed amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(10,'Car Loan Commission',10,NULL,'loan_disbursement',0.00,2.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','per_disbursed_loan_amount',NULL,NULL,'On verified actual disbursed amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(11,'Used Car Loan Commission',11,NULL,'loan_disbursement',0.00,2.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','per_disbursed_loan_amount',NULL,NULL,'On verified actual disbursed amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(12,'Agriculture Loan Commission',12,NULL,'loan_disbursement',0.00,2.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','per_disbursed_loan_amount',NULL,NULL,'On verified actual disbursed amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(13,'PMEGP Loan Commission',13,NULL,'loan_disbursement',0.00,2.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','per_disbursed_loan_amount',NULL,NULL,'On verified actual disbursed amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(14,'Other Loan Products Commission',14,NULL,'loan_disbursement',0.00,2.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','per_disbursed_loan_amount',NULL,NULL,'On verified actual disbursed amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(15,'ITR Filing Commission',15,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(16,'Tax Consultation Commission',16,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(17,'GST Registration Commission',17,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(18,'GST Returns Commission',18,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(19,'GST Amendment Commission',19,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(20,'GST Cancellation Commission',20,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(21,'Private Limited Company Commission',21,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(22,'OPC Registration Commission',22,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(23,'LLP Registration Commission',23,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(24,'Partnership Firm Registration Commission',24,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(25,'Proprietorship Registration Commission',25,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(26,'MSME / Udyam Registration Commission',26,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(27,'Project Report Commission',27,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(28,'Detailed Project Report (DPR) Commission',28,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(29,'Business Plan Commission',29,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(30,'Loan Documentation Commission',30,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge'),
(31,'CMA Reports Commission',31,NULL,'percentage',0.00,15.000,NULL,1,'2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49','percentage',NULL,NULL,'On eligible service amount',0.00,NULL,NULL,NULL,NULL,NULL,'customer_charge');
/*!40000 ALTER TABLE `commission_configurations` ENABLE KEYS */;
DROP TABLE IF EXISTS `commission_distributions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `commission_distributions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `commission_transaction_id` bigint(20) unsigned NOT NULL,
  `beneficiary_type` varchar(40) NOT NULL,
  `beneficiary_id` bigint(20) unsigned NOT NULL,
  `share_percent` decimal(8,3) NOT NULL,
  `amount` decimal(16,2) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `commission_distributions_commission_transaction_id_foreign` (`commission_transaction_id`),
  KEY `commission_distributions_beneficiary_id_index` (`beneficiary_id`),
  CONSTRAINT `commission_distributions_commission_transaction_id_foreign` FOREIGN KEY (`commission_transaction_id`) REFERENCES `commission_transactions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `commission_distributions` DISABLE KEYS */;
/*!40000 ALTER TABLE `commission_distributions` ENABLE KEYS */;
DROP TABLE IF EXISTS `commission_payouts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `commission_payouts` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `payout_no` varchar(255) NOT NULL,
  `beneficiary_type` varchar(40) NOT NULL,
  `beneficiary_id` bigint(20) unsigned NOT NULL,
  `wallet_id` bigint(20) unsigned NOT NULL,
  `amount` decimal(16,2) NOT NULL,
  `bank_name` varchar(255) DEFAULT NULL,
  `bank_account_number` varchar(40) DEFAULT NULL,
  `bank_ifsc` varchar(20) DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'requested',
  `payment_reference` varchar(120) DEFAULT NULL,
  `remarks` text DEFAULT NULL,
  `approved_by` bigint(20) unsigned DEFAULT NULL,
  `approved_at` timestamp NULL DEFAULT NULL,
  `paid_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `commission_payouts_payout_no_unique` (`payout_no`),
  KEY `commission_payouts_wallet_id_foreign` (`wallet_id`),
  KEY `commission_payouts_approved_by_foreign` (`approved_by`),
  KEY `commission_payouts_beneficiary_type_index` (`beneficiary_type`),
  KEY `commission_payouts_beneficiary_id_index` (`beneficiary_id`),
  KEY `commission_payouts_status_index` (`status`),
  CONSTRAINT `commission_payouts_approved_by_foreign` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `commission_payouts_wallet_id_foreign` FOREIGN KEY (`wallet_id`) REFERENCES `wallets` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `commission_payouts` DISABLE KEYS */;
/*!40000 ALTER TABLE `commission_payouts` ENABLE KEYS */;
DROP TABLE IF EXISTS `commission_reversals`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `commission_reversals` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `commission_transaction_id` bigint(20) unsigned NOT NULL,
  `amount` decimal(16,2) NOT NULL,
  `reason` text NOT NULL,
  `reversed_by` bigint(20) unsigned DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'pending',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `commission_reversals_commission_transaction_id_foreign` (`commission_transaction_id`),
  KEY `commission_reversals_reversed_by_foreign` (`reversed_by`),
  KEY `commission_reversals_status_index` (`status`),
  CONSTRAINT `commission_reversals_commission_transaction_id_foreign` FOREIGN KEY (`commission_transaction_id`) REFERENCES `commission_transactions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `commission_reversals_reversed_by_foreign` FOREIGN KEY (`reversed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `commission_reversals` DISABLE KEYS */;
/*!40000 ALTER TABLE `commission_reversals` ENABLE KEYS */;
DROP TABLE IF EXISTS `commission_rule_versions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `commission_rule_versions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `commission_configuration_id` bigint(20) unsigned NOT NULL,
  `version` int(10) unsigned NOT NULL DEFAULT 1,
  `snapshot` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`snapshot`)),
  `is_active` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `commission_rule_versions_commission_configuration_id_foreign` (`commission_configuration_id`),
  CONSTRAINT `commission_rule_versions_commission_configuration_id_foreign` FOREIGN KEY (`commission_configuration_id`) REFERENCES `commission_configurations` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `commission_rule_versions` DISABLE KEYS */;
/*!40000 ALTER TABLE `commission_rule_versions` ENABLE KEYS */;
DROP TABLE IF EXISTS `commission_transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `commission_transactions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `commission_no` varchar(255) NOT NULL,
  `application_id` bigint(20) unsigned NOT NULL,
  `commission_configuration_id` bigint(20) unsigned DEFAULT NULL,
  `loan_disbursement_id` bigint(20) unsigned DEFAULT NULL,
  `beneficiary_type` varchar(40) NOT NULL,
  `beneficiary_id` bigint(20) unsigned NOT NULL,
  `base_amount` decimal(16,2) NOT NULL DEFAULT 0.00,
  `rate` decimal(8,3) NOT NULL DEFAULT 0.000,
  `amount` decimal(16,2) NOT NULL DEFAULT 0.00,
  `basis` varchar(40) NOT NULL DEFAULT 'percentage',
  `status` varchar(40) NOT NULL DEFAULT 'ELIGIBLE',
  `credited_wallet_transaction_id` bigint(20) unsigned DEFAULT NULL,
  `credited_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `commission_transactions_commission_no_unique` (`commission_no`),
  UNIQUE KEY `commission_disbursement_unique` (`loan_disbursement_id`,`beneficiary_type`,`beneficiary_id`),
  KEY `commission_transactions_application_id_foreign` (`application_id`),
  KEY `commission_transactions_commission_configuration_id_foreign` (`commission_configuration_id`),
  KEY `commission_transactions_beneficiary_id_index` (`beneficiary_id`),
  KEY `commission_transactions_basis_index` (`basis`),
  KEY `commission_transactions_status_index` (`status`),
  CONSTRAINT `commission_transactions_application_id_foreign` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE,
  CONSTRAINT `commission_transactions_commission_configuration_id_foreign` FOREIGN KEY (`commission_configuration_id`) REFERENCES `commission_configurations` (`id`) ON DELETE SET NULL,
  CONSTRAINT `commission_transactions_loan_disbursement_id_foreign` FOREIGN KEY (`loan_disbursement_id`) REFERENCES `loan_disbursements` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `commission_transactions` DISABLE KEYS */;
/*!40000 ALTER TABLE `commission_transactions` ENABLE KEYS */;
DROP TABLE IF EXISTS `customer_consents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `customer_consents` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `customer_id` bigint(20) unsigned NOT NULL,
  `consent_type` varchar(80) NOT NULL,
  `purpose` text DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `granted_at` timestamp NULL DEFAULT NULL,
  `revoked_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `customer_consents_customer_id_foreign` (`customer_id`),
  CONSTRAINT `customer_consents_customer_id_foreign` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `customer_consents` DISABLE KEYS */;
/*!40000 ALTER TABLE `customer_consents` ENABLE KEYS */;
DROP TABLE IF EXISTS `customer_contacts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `customer_contacts` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `customer_id` bigint(20) unsigned NOT NULL,
  `channel` varchar(40) NOT NULL,
  `destination` varchar(120) NOT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'pending',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `customer_contacts_customer_id_foreign` (`customer_id`),
  KEY `customer_contacts_channel_index` (`channel`),
  KEY `customer_contacts_status_index` (`status`),
  CONSTRAINT `customer_contacts_customer_id_foreign` FOREIGN KEY (`customer_id`) REFERENCES `customers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `customer_contacts` DISABLE KEYS */;
/*!40000 ALTER TABLE `customer_contacts` ENABLE KEYS */;
DROP TABLE IF EXISTS `customers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `customers` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `customer_code` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `mobile` varchar(20) NOT NULL,
  `alternate_mobile` varchar(20) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `state` varchar(80) DEFAULT NULL,
  `district` varchar(80) DEFAULT NULL,
  `pincode` varchar(10) DEFAULT NULL,
  `address` text DEFAULT NULL,
  `pan_number` varchar(20) DEFAULT NULL,
  `aadhaar_last4` varchar(4) DEFAULT NULL,
  `partner_id` bigint(20) unsigned DEFAULT NULL,
  `status` enum('active','inactive') NOT NULL DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `customers_customer_code_unique` (`customer_code`),
  KEY `customers_partner_id_foreign` (`partner_id`),
  KEY `customers_mobile_index` (`mobile`),
  KEY `customers_state_index` (`state`),
  KEY `customers_district_index` (`district`),
  KEY `customers_status_index` (`status`),
  CONSTRAINT `customers_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `customers` DISABLE KEYS */;
/*!40000 ALTER TABLE `customers` ENABLE KEYS */;
DROP TABLE IF EXISTS `distributor_service_margins`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `distributor_service_margins` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `master_distributor_id` bigint(20) unsigned NOT NULL,
  `distributor_id` bigint(20) unsigned NOT NULL,
  `service_id` bigint(20) unsigned NOT NULL,
  `customer_charge` decimal(14,2) NOT NULL DEFAULT 0.00,
  `distributor_margin` decimal(14,2) NOT NULL DEFAULT 0.00,
  `retailer_allocation` decimal(14,2) NOT NULL DEFAULT 0.00,
  `effective_from` date DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `distributor_service_margin_unique` (`master_distributor_id`,`distributor_id`,`service_id`),
  KEY `distributor_service_margins_distributor_id_foreign` (`distributor_id`),
  KEY `distributor_service_margins_service_id_foreign` (`service_id`),
  KEY `distributor_service_margins_status_index` (`status`),
  CONSTRAINT `distributor_service_margins_distributor_id_foreign` FOREIGN KEY (`distributor_id`) REFERENCES `distributors` (`id`) ON DELETE CASCADE,
  CONSTRAINT `distributor_service_margins_master_distributor_id_foreign` FOREIGN KEY (`master_distributor_id`) REFERENCES `master_distributors` (`id`) ON DELETE CASCADE,
  CONSTRAINT `distributor_service_margins_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `distributor_service_margins` DISABLE KEYS */;
/*!40000 ALTER TABLE `distributor_service_margins` ENABLE KEYS */;
DROP TABLE IF EXISTS `distributors`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `distributors` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `master_distributor_id` bigint(20) unsigned DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `mobile` varchar(20) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `state` varchar(80) DEFAULT NULL,
  `district` varchar(80) DEFAULT NULL,
  `bank_name` varchar(255) DEFAULT NULL,
  `bank_account_number` varchar(40) DEFAULT NULL,
  `bank_ifsc` varchar(20) DEFAULT NULL,
  `status` enum('pending','approved','rejected','suspended') NOT NULL DEFAULT 'pending',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `distributor_code` varchar(64) NOT NULL,
  `business_name` varchar(190) DEFAULT NULL,
  `owner_name` varchar(150) DEFAULT NULL,
  `pincode` varchar(10) DEFAULT NULL,
  `address` text DEFAULT NULL,
  `business_type` varchar(80) DEFAULT NULL,
  `pan_number` varchar(20) DEFAULT NULL,
  `bank_account_name` varchar(120) DEFAULT NULL,
  `kyc_status` varchar(40) NOT NULL DEFAULT 'pending',
  `bank_status` varchar(40) NOT NULL DEFAULT 'pending',
  `registration_source` varchar(60) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `distributors_distributor_code_unique` (`distributor_code`),
  KEY `distributors_user_id_foreign` (`user_id`),
  KEY `distributors_master_distributor_id_foreign` (`master_distributor_id`),
  KEY `distributors_mobile_index` (`mobile`),
  KEY `distributors_state_index` (`state`),
  KEY `distributors_district_index` (`district`),
  KEY `distributors_status_index` (`status`),
  KEY `distributors_kyc_status_index` (`kyc_status`),
  KEY `distributors_bank_status_index` (`bank_status`),
  KEY `distributors_registration_source_index` (`registration_source`),
  CONSTRAINT `distributors_master_distributor_id_foreign` FOREIGN KEY (`master_distributor_id`) REFERENCES `master_distributors` (`id`) ON DELETE SET NULL,
  CONSTRAINT `distributors_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `distributors` DISABLE KEYS */;
/*!40000 ALTER TABLE `distributors` ENABLE KEYS */;
DROP TABLE IF EXISTS `document_rules`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `document_rules` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `service_id` bigint(20) unsigned NOT NULL,
  `product_id` bigint(20) unsigned DEFAULT NULL,
  `doc_type` varchar(80) NOT NULL,
  `label` varchar(255) NOT NULL,
  `is_mandatory` tinyint(1) NOT NULL DEFAULT 1,
  `allowed_mime_types` varchar(255) DEFAULT NULL,
  `max_size_kb` bigint(20) unsigned NOT NULL DEFAULT 5120,
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `document_rules_service_id_foreign` (`service_id`),
  KEY `document_rules_product_id_foreign` (`product_id`),
  CONSTRAINT `document_rules_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `document_rules_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=156 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `document_rules` DISABLE KEYS */;
INSERT INTO `document_rules` VALUES
(1,1,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(2,1,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(3,1,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(4,1,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(5,1,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(6,2,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(7,2,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(8,2,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(9,2,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(10,2,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(11,3,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(12,3,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(13,3,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(14,3,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(15,3,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(16,4,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(17,4,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(18,4,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(19,4,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(20,4,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(21,5,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(22,5,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(23,5,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(24,5,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(25,5,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(26,6,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(27,6,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(28,6,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(29,6,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(30,6,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(31,7,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(32,7,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(33,7,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(34,7,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(35,7,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(36,8,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(37,8,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(38,8,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(39,8,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(40,8,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(41,9,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(42,9,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(43,9,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(44,9,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(45,9,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(46,10,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(47,10,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(48,10,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(49,10,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(50,10,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(51,11,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(52,11,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(53,11,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(54,11,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(55,11,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(56,12,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(57,12,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(58,12,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(59,12,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(60,12,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(61,13,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(62,13,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(63,13,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(64,13,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(65,13,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(66,14,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(67,14,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(68,14,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(69,14,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(70,14,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(71,15,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(72,15,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(73,15,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(74,15,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(75,15,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(76,16,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(77,16,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(78,16,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(79,16,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(80,16,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(81,17,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(82,17,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(83,17,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(84,17,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(85,17,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(86,18,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(87,18,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(88,18,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(89,18,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(90,18,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(91,19,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(92,19,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(93,19,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(94,19,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(95,19,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(96,20,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(97,20,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(98,20,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(99,20,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(100,20,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(101,21,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(102,21,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(103,21,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(104,21,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(105,21,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(106,22,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(107,22,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(108,22,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(109,22,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(110,22,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(111,23,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(112,23,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(113,23,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(114,23,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(115,23,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(116,24,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(117,24,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(118,24,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(119,24,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(120,24,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(121,25,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(122,25,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(123,25,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(124,25,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(125,25,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(126,26,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(127,26,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(128,26,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(129,26,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(130,26,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(131,27,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(132,27,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(133,27,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(134,27,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(135,27,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(136,28,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(137,28,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(138,28,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(139,28,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(140,28,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(141,29,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(142,29,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(143,29,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(144,29,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(145,29,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(146,30,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(147,30,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(148,30,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(149,30,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(150,30,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(151,31,NULL,'pan_card','PAN Card',1,NULL,5120,0,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(152,31,NULL,'aadhaar','Aadhaar Document',1,NULL,5120,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(153,31,NULL,'address_proof','Address Proof',0,NULL,5120,2,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(154,31,NULL,'bank_statement','Bank Statement',0,NULL,5120,3,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(155,31,NULL,'income_proof','Income Proof',0,NULL,5120,4,'2026-12-11 11:12:49','2026-12-11 11:12:49');
/*!40000 ALTER TABLE `document_rules` ENABLE KEYS */;
DROP TABLE IF EXISTS `document_verifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `document_verifications` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `application_document_id` bigint(20) unsigned NOT NULL,
  `result` enum('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  `remarks` text DEFAULT NULL,
  `verified_by` bigint(20) unsigned DEFAULT NULL,
  `verified_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `document_verifications_application_document_id_foreign` (`application_document_id`),
  KEY `document_verifications_verified_by_foreign` (`verified_by`),
  KEY `document_verifications_result_index` (`result`),
  CONSTRAINT `document_verifications_application_document_id_foreign` FOREIGN KEY (`application_document_id`) REFERENCES `application_documents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `document_verifications_verified_by_foreign` FOREIGN KEY (`verified_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `document_verifications` DISABLE KEYS */;
/*!40000 ALTER TABLE `document_verifications` ENABLE KEYS */;
DROP TABLE IF EXISTS `employees`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `employees` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned NOT NULL,
  `employee_code` varchar(255) NOT NULL,
  `department` varchar(255) DEFAULT NULL,
  `designation` varchar(255) DEFAULT NULL,
  `state` varchar(80) DEFAULT NULL,
  `district` varchar(80) DEFAULT NULL,
  `reporting_manager_id` bigint(20) unsigned DEFAULT NULL,
  `joining_date` date DEFAULT NULL,
  `salary` decimal(14,2) DEFAULT NULL,
  `status` enum('active','inactive','suspended') NOT NULL DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `employees_employee_code_unique` (`employee_code`),
  KEY `employees_user_id_foreign` (`user_id`),
  KEY `employees_reporting_manager_id_foreign` (`reporting_manager_id`),
  KEY `employees_department_index` (`department`),
  KEY `employees_state_index` (`state`),
  KEY `employees_district_index` (`district`),
  KEY `employees_status_index` (`status`),
  CONSTRAINT `employees_reporting_manager_id_foreign` FOREIGN KEY (`reporting_manager_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL,
  CONSTRAINT `employees_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `employees` DISABLE KEYS */;
/*!40000 ALTER TABLE `employees` ENABLE KEYS */;
DROP TABLE IF EXISTS `failed_jobs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `failed_jobs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `uuid` varchar(255) NOT NULL,
  `connection` text NOT NULL,
  `queue` text NOT NULL,
  `payload` longtext NOT NULL,
  `exception` longtext NOT NULL,
  `failed_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `failed_jobs_uuid_unique` (`uuid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `failed_jobs` DISABLE KEYS */;
/*!40000 ALTER TABLE `failed_jobs` ENABLE KEYS */;
DROP TABLE IF EXISTS `field_agent_checkins`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `field_agent_checkins` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `field_agent_id` bigint(20) unsigned NOT NULL,
  `check_in_at` timestamp NULL DEFAULT NULL,
  `check_out_at` timestamp NULL DEFAULT NULL,
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `consent_given` tinyint(1) NOT NULL DEFAULT 0,
  `status` varchar(30) NOT NULL DEFAULT 'open',
  `notes` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `field_agent_checkins_field_agent_id_check_in_at_index` (`field_agent_id`,`check_in_at`),
  KEY `field_agent_checkins_status_index` (`status`),
  CONSTRAINT `field_agent_checkins_field_agent_id_foreign` FOREIGN KEY (`field_agent_id`) REFERENCES `field_agents` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `field_agent_checkins` DISABLE KEYS */;
/*!40000 ALTER TABLE `field_agent_checkins` ENABLE KEYS */;
DROP TABLE IF EXISTS `field_agent_followups`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `field_agent_followups` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `field_agent_id` bigint(20) unsigned NOT NULL,
  `centre_registration_id` bigint(20) unsigned DEFAULT NULL,
  `partner_id` bigint(20) unsigned DEFAULT NULL,
  `centre_name` varchar(180) NOT NULL,
  `contact_person` varchar(180) DEFAULT NULL,
  `mobile` varchar(20) DEFAULT NULL,
  `purpose` varchar(180) NOT NULL,
  `follow_up_date` date NOT NULL,
  `priority` varchar(20) NOT NULL DEFAULT 'normal',
  `notes` text DEFAULT NULL,
  `status` enum('pending','completed','cancelled') NOT NULL DEFAULT 'pending',
  `completed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `field_agent_followups_centre_registration_id_foreign` (`centre_registration_id`),
  KEY `field_agent_followups_partner_id_foreign` (`partner_id`),
  KEY `field_agent_followups_field_agent_id_follow_up_date_index` (`field_agent_id`,`follow_up_date`),
  KEY `field_agent_followups_follow_up_date_index` (`follow_up_date`),
  KEY `field_agent_followups_priority_index` (`priority`),
  KEY `field_agent_followups_status_index` (`status`),
  CONSTRAINT `field_agent_followups_centre_registration_id_foreign` FOREIGN KEY (`centre_registration_id`) REFERENCES `centre_registrations` (`id`) ON DELETE SET NULL,
  CONSTRAINT `field_agent_followups_field_agent_id_foreign` FOREIGN KEY (`field_agent_id`) REFERENCES `field_agents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `field_agent_followups_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `field_agent_followups` DISABLE KEYS */;
/*!40000 ALTER TABLE `field_agent_followups` ENABLE KEYS */;
DROP TABLE IF EXISTS `field_agent_incentive_configs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `field_agent_incentive_configs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `incentive_type` varchar(80) NOT NULL,
  `label` varchar(160) NOT NULL,
  `amount` decimal(16,2) NOT NULL DEFAULT 0.00,
  `state` varchar(80) DEFAULT NULL,
  `district` varchar(80) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `field_agent_incentive_configs_incentive_type_index` (`incentive_type`),
  KEY `field_agent_incentive_configs_state_index` (`state`),
  KEY `field_agent_incentive_configs_district_index` (`district`),
  KEY `field_agent_incentive_configs_is_active_index` (`is_active`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `field_agent_incentive_configs` DISABLE KEYS */;
INSERT INTO `field_agent_incentive_configs` VALUES
(1,'ONBOARDING_BONUS','Centre onboarding bonus (per approved centre)',250.00,NULL,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(2,'ONBOARDING_BONUS_TIER_2','Higher onboarding bonus for tier 2 states',350.00,'Bihar',NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50');
/*!40000 ALTER TABLE `field_agent_incentive_configs` ENABLE KEYS */;
DROP TABLE IF EXISTS `field_agent_incentives`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `field_agent_incentives` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `incentive_id` varchar(40) NOT NULL,
  `field_agent_id` bigint(20) unsigned NOT NULL,
  `centre_registration_id` bigint(20) unsigned DEFAULT NULL,
  `incentive_config_id` bigint(20) unsigned DEFAULT NULL,
  `incentive_type` varchar(80) NOT NULL,
  `amount` decimal(16,2) NOT NULL DEFAULT 0.00,
  `eligibility_status` enum('eligible','ineligible') NOT NULL DEFAULT 'eligible',
  `approval_status` enum('pending','approved','rejected','reversed','paid') NOT NULL DEFAULT 'pending',
  `reason` text DEFAULT NULL,
  `approved_by` bigint(20) unsigned DEFAULT NULL,
  `approved_at` timestamp NULL DEFAULT NULL,
  `transaction_date` timestamp NULL DEFAULT NULL,
  `payment_date` timestamp NULL DEFAULT NULL,
  `payout_id` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `field_agent_incentives_incentive_id_unique` (`incentive_id`),
  KEY `field_agent_incentives_centre_registration_id_foreign` (`centre_registration_id`),
  KEY `field_agent_incentives_incentive_config_id_foreign` (`incentive_config_id`),
  KEY `field_agent_incentives_approved_by_foreign` (`approved_by`),
  KEY `field_agent_incentives_field_agent_id_approval_status_index` (`field_agent_id`,`approval_status`),
  KEY `field_agent_incentives_incentive_type_index` (`incentive_type`),
  KEY `field_agent_incentives_eligibility_status_index` (`eligibility_status`),
  KEY `field_agent_incentives_approval_status_index` (`approval_status`),
  KEY `field_agent_incentives_payout_id_foreign` (`payout_id`),
  CONSTRAINT `field_agent_incentives_approved_by_foreign` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `field_agent_incentives_centre_registration_id_foreign` FOREIGN KEY (`centre_registration_id`) REFERENCES `centre_registrations` (`id`) ON DELETE SET NULL,
  CONSTRAINT `field_agent_incentives_field_agent_id_foreign` FOREIGN KEY (`field_agent_id`) REFERENCES `field_agents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `field_agent_incentives_incentive_config_id_foreign` FOREIGN KEY (`incentive_config_id`) REFERENCES `field_agent_incentive_configs` (`id`) ON DELETE SET NULL,
  CONSTRAINT `field_agent_incentives_payout_id_foreign` FOREIGN KEY (`payout_id`) REFERENCES `field_agent_payouts` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `field_agent_incentives` DISABLE KEYS */;
/*!40000 ALTER TABLE `field_agent_incentives` ENABLE KEYS */;
DROP TABLE IF EXISTS `field_agent_leads`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `field_agent_leads` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `lead_id` varchar(40) NOT NULL,
  `field_agent_id` bigint(20) unsigned NOT NULL,
  `centre_registration_id` bigint(20) unsigned DEFAULT NULL,
  `partner_id` bigint(20) unsigned DEFAULT NULL,
  `customer_name` varchar(180) NOT NULL,
  `mobile` varchar(20) NOT NULL,
  `service_category` varchar(120) DEFAULT NULL,
  `service_name` varchar(180) DEFAULT NULL,
  `application_status` varchar(60) NOT NULL DEFAULT 'new',
  `follow_up_date` date DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `field_agent_leads_lead_id_unique` (`lead_id`),
  KEY `field_agent_leads_centre_registration_id_foreign` (`centre_registration_id`),
  KEY `field_agent_leads_partner_id_foreign` (`partner_id`),
  KEY `field_agent_leads_field_agent_id_application_status_index` (`field_agent_id`,`application_status`),
  KEY `field_agent_leads_mobile_index` (`mobile`),
  KEY `field_agent_leads_application_status_index` (`application_status`),
  CONSTRAINT `field_agent_leads_centre_registration_id_foreign` FOREIGN KEY (`centre_registration_id`) REFERENCES `centre_registrations` (`id`) ON DELETE SET NULL,
  CONSTRAINT `field_agent_leads_field_agent_id_foreign` FOREIGN KEY (`field_agent_id`) REFERENCES `field_agents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `field_agent_leads_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `field_agent_leads` DISABLE KEYS */;
/*!40000 ALTER TABLE `field_agent_leads` ENABLE KEYS */;
DROP TABLE IF EXISTS `field_agent_payouts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `field_agent_payouts` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `payout_id` varchar(40) NOT NULL,
  `field_agent_id` bigint(20) unsigned NOT NULL,
  `amount` decimal(16,2) NOT NULL,
  `payment_mode` varchar(40) NOT NULL DEFAULT 'bank_transfer',
  `transaction_reference` varchar(120) DEFAULT NULL,
  `status` enum('pending','approved','paid','rejected') NOT NULL DEFAULT 'pending',
  `payment_date` date DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `approved_by` bigint(20) unsigned DEFAULT NULL,
  `approved_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `field_agent_payouts_payout_id_unique` (`payout_id`),
  KEY `field_agent_payouts_approved_by_foreign` (`approved_by`),
  KEY `field_agent_payouts_field_agent_id_status_index` (`field_agent_id`,`status`),
  KEY `field_agent_payouts_transaction_reference_index` (`transaction_reference`),
  KEY `field_agent_payouts_status_index` (`status`),
  CONSTRAINT `field_agent_payouts_approved_by_foreign` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `field_agent_payouts_field_agent_id_foreign` FOREIGN KEY (`field_agent_id`) REFERENCES `field_agents` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `field_agent_payouts` DISABLE KEYS */;
/*!40000 ALTER TABLE `field_agent_payouts` ENABLE KEYS */;
DROP TABLE IF EXISTS `field_agent_visits`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `field_agent_visits` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `field_agent_id` bigint(20) unsigned NOT NULL,
  `partner_id` bigint(20) unsigned DEFAULT NULL,
  `check_in_at` timestamp NULL DEFAULT NULL,
  `check_out_at` timestamp NULL DEFAULT NULL,
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `consent_given` tinyint(1) NOT NULL DEFAULT 0,
  `report` text DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'submitted',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `field_agent_visits_field_agent_id_foreign` (`field_agent_id`),
  KEY `field_agent_visits_partner_id_foreign` (`partner_id`),
  KEY `field_agent_visits_status_index` (`status`),
  CONSTRAINT `field_agent_visits_field_agent_id_foreign` FOREIGN KEY (`field_agent_id`) REFERENCES `field_agents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `field_agent_visits_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `field_agent_visits` DISABLE KEYS */;
/*!40000 ALTER TABLE `field_agent_visits` ENABLE KEYS */;
DROP TABLE IF EXISTS `field_agents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `field_agents` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned NOT NULL,
  `agent_code` varchar(255) NOT NULL,
  `assigned_area` varchar(255) DEFAULT NULL,
  `state` varchar(80) DEFAULT NULL,
  `district` varchar(80) DEFAULT NULL,
  `master_distributor_id` bigint(20) unsigned DEFAULT NULL,
  `distributor_id` bigint(20) unsigned DEFAULT NULL,
  `incentive_earned` decimal(14,2) NOT NULL DEFAULT 0.00,
  `status` enum('active','inactive','suspended') NOT NULL DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `reporting_manager_id` bigint(20) unsigned DEFAULT NULL,
  `joining_date` date DEFAULT NULL,
  `kyc_status` varchar(40) NOT NULL DEFAULT 'pending',
  `profile_photo_path` varchar(255) DEFAULT NULL,
  `email` varchar(180) DEFAULT NULL,
  `mobile` varchar(20) DEFAULT NULL,
  `address` text DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `field_agents_agent_code_unique` (`agent_code`),
  KEY `field_agents_user_id_foreign` (`user_id`),
  KEY `field_agents_state_index` (`state`),
  KEY `field_agents_district_index` (`district`),
  KEY `field_agents_status_index` (`status`),
  KEY `field_agents_reporting_manager_id_foreign` (`reporting_manager_id`),
  KEY `field_agents_kyc_status_index` (`kyc_status`),
  KEY `field_agents_mobile_index` (`mobile`),
  CONSTRAINT `field_agents_reporting_manager_id_foreign` FOREIGN KEY (`reporting_manager_id`) REFERENCES `employees` (`id`) ON DELETE SET NULL,
  CONSTRAINT `field_agents_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `field_agents` DISABLE KEYS */;
/*!40000 ALTER TABLE `field_agents` ENABLE KEYS */;
DROP TABLE IF EXISTS `field_conditions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `field_conditions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `form_field_id` bigint(20) unsigned NOT NULL,
  `source_field_id` bigint(20) unsigned DEFAULT NULL,
  `operator` varchar(40) NOT NULL DEFAULT 'equals',
  `value` text DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `field_conditions_form_field_id_foreign` (`form_field_id`),
  KEY `field_conditions_source_field_id_foreign` (`source_field_id`),
  CONSTRAINT `field_conditions_form_field_id_foreign` FOREIGN KEY (`form_field_id`) REFERENCES `form_fields` (`id`) ON DELETE CASCADE,
  CONSTRAINT `field_conditions_source_field_id_foreign` FOREIGN KEY (`source_field_id`) REFERENCES `form_fields` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `field_conditions` DISABLE KEYS */;
/*!40000 ALTER TABLE `field_conditions` ENABLE KEYS */;
DROP TABLE IF EXISTS `file_access_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `file_access_logs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `file_path` varchar(255) NOT NULL,
  `action` varchar(40) NOT NULL DEFAULT 'view',
  `ip_address` varchar(45) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `file_access_logs_user_id_foreign` (`user_id`),
  KEY `file_access_logs_file_path_index` (`file_path`),
  CONSTRAINT `file_access_logs_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `file_access_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `file_access_logs` ENABLE KEYS */;
DROP TABLE IF EXISTS `form_fields`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `form_fields` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `form_section_id` bigint(20) unsigned NOT NULL,
  `label` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `field_type` varchar(40) NOT NULL,
  `options` text DEFAULT NULL,
  `help_text` text DEFAULT NULL,
  `placeholder` varchar(255) DEFAULT NULL,
  `is_required` tinyint(1) NOT NULL DEFAULT 0,
  `is_document_upload` tinyint(1) NOT NULL DEFAULT 0,
  `is_declaration` tinyint(1) NOT NULL DEFAULT 0,
  `is_signature` tinyint(1) NOT NULL DEFAULT 0,
  `min_length` int(10) unsigned DEFAULT NULL,
  `max_length` int(10) unsigned DEFAULT NULL,
  `min_value` decimal(14,2) DEFAULT NULL,
  `max_value` decimal(14,2) DEFAULT NULL,
  `pattern` varchar(255) DEFAULT NULL,
  `validation` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`validation`)),
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `form_fields_form_section_id_foreign` (`form_section_id`),
  KEY `form_fields_name_index` (`name`),
  KEY `form_fields_field_type_index` (`field_type`),
  CONSTRAINT `form_fields_form_section_id_foreign` FOREIGN KEY (`form_section_id`) REFERENCES `form_sections` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=24 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `form_fields` DISABLE KEYS */;
INSERT INTO `form_fields` VALUES
(1,1,'Applicant Name','applicant_name','short_text',NULL,'As printed on your PAN card',NULL,1,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(2,1,'Mobile Number','mobile','mobile',NULL,'10 digit mobile number',NULL,1,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(3,1,'Email Address','email','email',NULL,NULL,NULL,0,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,2,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(4,1,'Date of Birth','date_of_birth','date',NULL,NULL,NULL,1,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,3,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(5,1,'PAN Number','pan_number','pan',NULL,'Format: ABCDE1234F',NULL,1,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,4,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(6,2,'Occupation','occupation','dropdown',NULL,NULL,NULL,1,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(7,2,'Monthly Income','monthly_income','number',NULL,NULL,NULL,1,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(8,2,'Employer or Business Name','employer_name','short_text',NULL,NULL,NULL,0,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,2,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(9,3,'Address Line 1','address_line_1','short_text',NULL,NULL,NULL,1,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(10,3,'City','city','short_text',NULL,NULL,NULL,1,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(11,3,'State','state','dropdown',NULL,NULL,NULL,1,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,2,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(12,3,'District','district','dropdown',NULL,NULL,NULL,1,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,3,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(13,3,'Pincode','pincode','pincode',NULL,'6 digit pincode',NULL,1,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,4,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(14,4,'Bank Name','bank_name','short_text',NULL,NULL,NULL,1,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(15,4,'Account Number','bank_account_number','bank_details',NULL,NULL,NULL,1,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(16,4,'Account Holder Name','bank_account_name','short_text',NULL,NULL,NULL,1,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,2,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(17,4,'IFSC Code','bank_ifsc','short_text',NULL,NULL,NULL,1,0,0,0,NULL,NULL,NULL,NULL,NULL,NULL,3,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(18,5,'PAN Card','pan_document','file_upload',NULL,NULL,NULL,1,1,0,0,NULL,NULL,NULL,NULL,NULL,NULL,0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(19,5,'Aadhaar Document','aadhaar_document','file_upload',NULL,NULL,NULL,1,1,0,0,NULL,NULL,NULL,NULL,NULL,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(20,5,'Income Proof','income_proof_document','file_upload',NULL,NULL,NULL,0,1,0,0,NULL,NULL,NULL,NULL,NULL,NULL,2,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(21,5,'Address Proof','address_proof_document','file_upload',NULL,NULL,NULL,0,1,0,0,NULL,NULL,NULL,NULL,NULL,NULL,3,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(22,6,'I declare that the information provided is true and I authorise SetuServe to verify the uploaded documents.','declaration','declaration',NULL,NULL,NULL,1,0,1,0,NULL,NULL,NULL,NULL,NULL,NULL,0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(23,6,'Signature','signature','signature',NULL,NULL,NULL,1,0,1,0,NULL,NULL,NULL,NULL,NULL,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50');
/*!40000 ALTER TABLE `form_fields` ENABLE KEYS */;
DROP TABLE IF EXISTS `form_sections`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `form_sections` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `form_version_id` bigint(20) unsigned NOT NULL,
  `title` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `form_sections_form_version_id_foreign` (`form_version_id`),
  CONSTRAINT `form_sections_form_version_id_foreign` FOREIGN KEY (`form_version_id`) REFERENCES `form_versions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `form_sections` DISABLE KEYS */;
INSERT INTO `form_sections` VALUES
(1,1,'Applicant Details','Basic identity and contact information.',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(2,1,'Employment and Income','Your occupation and income details.',1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(3,1,'Address','Your current residential address.',2,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(4,1,'Bank Details','Account used for disbursement and repayment.',3,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(5,1,'Documents','Upload clear, legible copies.',4,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(6,1,'Declaration','Applicant declaration and consent.',5,'2026-12-11 11:12:50','2026-12-11 11:12:50');
/*!40000 ALTER TABLE `form_sections` ENABLE KEYS */;
DROP TABLE IF EXISTS `form_versions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `form_versions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `application_form_id` bigint(20) unsigned NOT NULL,
  `version` int(10) unsigned NOT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'draft',
  `notes` text DEFAULT NULL,
  `created_by` bigint(20) unsigned DEFAULT NULL,
  `published_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `form_versions_application_form_id_version_unique` (`application_form_id`,`version`),
  KEY `form_versions_created_by_foreign` (`created_by`),
  KEY `form_versions_status_index` (`status`),
  CONSTRAINT `form_versions_application_form_id_foreign` FOREIGN KEY (`application_form_id`) REFERENCES `application_forms` (`id`) ON DELETE CASCADE,
  CONSTRAINT `form_versions_created_by_foreign` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `form_versions` DISABLE KEYS */;
INSERT INTO `form_versions` VALUES
(1,1,1,'published',NULL,NULL,'2026-12-11 11:12:50','2026-12-11 11:12:50','2026-12-11 11:12:50');
/*!40000 ALTER TABLE `form_versions` ENABLE KEYS */;
DROP TABLE IF EXISTS `job_batches`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `job_batches` (
  `id` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `total_jobs` int(11) NOT NULL,
  `pending_jobs` int(11) NOT NULL,
  `failed_jobs` int(11) NOT NULL,
  `failed_job_ids` longtext NOT NULL,
  `options` mediumtext DEFAULT NULL,
  `cancelled_at` int(11) DEFAULT NULL,
  `created_at` int(11) NOT NULL,
  `finished_at` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `job_batches` DISABLE KEYS */;
/*!40000 ALTER TABLE `job_batches` ENABLE KEYS */;
DROP TABLE IF EXISTS `jobs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `jobs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `queue` varchar(255) NOT NULL,
  `payload` longtext NOT NULL,
  `attempts` tinyint(3) unsigned NOT NULL,
  `reserved_at` int(10) unsigned DEFAULT NULL,
  `available_at` int(10) unsigned NOT NULL,
  `created_at` int(10) unsigned NOT NULL,
  PRIMARY KEY (`id`),
  KEY `jobs_queue_index` (`queue`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `jobs` DISABLE KEYS */;
/*!40000 ALTER TABLE `jobs` ENABLE KEYS */;
DROP TABLE IF EXISTS `loan_disbursements`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `loan_disbursements` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint(20) unsigned NOT NULL,
  `partner_id` bigint(20) unsigned DEFAULT NULL,
  `requested_amount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `sanctioned_amount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `actual_disbursed_amount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `disbursement_date` date DEFAULT NULL,
  `bank_lender` varchar(120) DEFAULT NULL,
  `transaction_reference` varchar(120) DEFAULT NULL,
  `proof_path` varchar(255) DEFAULT NULL,
  `remarks` text DEFAULT NULL,
  `verification_status` varchar(40) NOT NULL DEFAULT 'pending',
  `verified_by` bigint(20) unsigned DEFAULT NULL,
  `verified_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `loan_disbursements_ref_unique` (`application_id`,`transaction_reference`),
  KEY `loan_disbursements_partner_id_foreign` (`partner_id`),
  KEY `loan_disbursements_verified_by_foreign` (`verified_by`),
  KEY `loan_disbursements_transaction_reference_index` (`transaction_reference`),
  KEY `loan_disbursements_verification_status_index` (`verification_status`),
  CONSTRAINT `loan_disbursements_application_id_foreign` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE,
  CONSTRAINT `loan_disbursements_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE SET NULL,
  CONSTRAINT `loan_disbursements_verified_by_foreign` FOREIGN KEY (`verified_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `loan_disbursements` DISABLE KEYS */;
/*!40000 ALTER TABLE `loan_disbursements` ENABLE KEYS */;
DROP TABLE IF EXISTS `login_histories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `login_histories` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `identifier` varchar(190) DEFAULT NULL,
  `ip_address` varchar(60) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `device` varchar(60) DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'success',
  `remarks` text DEFAULT NULL,
  `logged_in_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `login_histories_user_id_foreign` (`user_id`),
  KEY `login_histories_identifier_index` (`identifier`),
  KEY `login_histories_status_index` (`status`),
  CONSTRAINT `login_histories_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `login_histories` DISABLE KEYS */;
/*!40000 ALTER TABLE `login_histories` ENABLE KEYS */;
DROP TABLE IF EXISTS `marketplace_section_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `marketplace_section_items` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `marketplace_section_id` bigint(20) unsigned NOT NULL,
  `service_id` bigint(20) unsigned NOT NULL,
  `product_id` bigint(20) unsigned DEFAULT NULL,
  `display_order` int(10) unsigned NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `marketplace_section_item_unique` (`marketplace_section_id`,`service_id`,`product_id`),
  KEY `marketplace_section_items_service_id_foreign` (`service_id`),
  KEY `marketplace_section_items_product_id_foreign` (`product_id`),
  CONSTRAINT `marketplace_section_items_marketplace_section_id_foreign` FOREIGN KEY (`marketplace_section_id`) REFERENCES `marketplace_sections` (`id`) ON DELETE CASCADE,
  CONSTRAINT `marketplace_section_items_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `marketplace_section_items_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=82 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `marketplace_section_items` DISABLE KEYS */;
INSERT INTO `marketplace_section_items` VALUES
(1,1,31,NULL,0,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(2,1,30,NULL,1,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(3,1,29,NULL,2,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(4,1,28,NULL,3,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(5,1,27,NULL,4,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(6,1,26,NULL,5,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(7,1,25,NULL,6,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(8,1,24,NULL,7,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(9,1,23,NULL,8,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(10,1,22,NULL,9,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(11,1,21,NULL,10,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(12,1,20,NULL,11,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(13,2,31,NULL,0,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(14,2,30,NULL,1,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(15,2,29,NULL,2,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(16,2,28,NULL,3,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(17,2,27,NULL,4,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(18,2,26,NULL,5,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(19,2,25,NULL,6,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(20,2,24,NULL,7,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(21,2,23,NULL,8,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(22,2,22,NULL,9,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(23,2,21,NULL,10,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(24,2,20,NULL,11,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(25,3,9,NULL,0,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(26,3,10,NULL,1,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(27,3,11,NULL,2,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(28,3,8,NULL,3,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(29,3,13,NULL,4,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(30,3,7,NULL,5,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(31,3,12,NULL,6,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(32,3,14,NULL,7,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(33,4,1,NULL,0,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(34,4,2,NULL,1,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(35,4,3,NULL,2,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(36,4,4,NULL,3,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(37,4,5,NULL,4,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(38,4,6,NULL,5,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(39,4,7,NULL,6,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(40,4,8,NULL,7,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(41,4,9,NULL,8,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(42,4,10,NULL,9,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(43,4,11,NULL,10,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(44,4,12,NULL,11,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(45,5,1,NULL,0,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(46,5,2,NULL,1,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(47,5,3,NULL,2,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(48,5,4,NULL,3,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(49,5,5,NULL,4,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(50,5,6,NULL,5,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(51,5,7,NULL,6,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(52,5,8,NULL,7,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(53,5,9,NULL,8,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(54,5,10,NULL,9,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(55,5,11,NULL,10,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(56,5,12,NULL,11,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(57,6,7,NULL,0,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(58,6,8,NULL,1,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(59,6,15,NULL,2,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(60,6,17,NULL,3,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(61,6,27,NULL,4,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(62,8,7,NULL,0,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(63,8,8,NULL,1,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(64,8,9,NULL,2,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(65,8,10,NULL,3,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(66,8,11,NULL,4,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(67,8,12,NULL,5,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(68,8,13,NULL,6,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(69,8,14,NULL,7,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(70,10,31,NULL,0,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(71,10,30,NULL,1,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(72,10,29,NULL,2,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(73,10,28,NULL,3,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(74,10,27,NULL,4,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(75,10,26,NULL,5,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(76,10,25,NULL,6,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(77,10,24,NULL,7,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(78,10,23,NULL,8,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(79,10,22,NULL,9,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(80,10,21,NULL,10,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(81,10,20,NULL,11,1,'2026-12-11 11:12:49','2026-12-11 11:12:49');
/*!40000 ALTER TABLE `marketplace_section_items` ENABLE KEYS */;
DROP TABLE IF EXISTS `marketplace_sections`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `marketplace_sections` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `title` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `section_key` varchar(60) NOT NULL,
  `description` text DEFAULT NULL,
  `display_style` varchar(40) NOT NULL DEFAULT 'grid',
  `display_order` int(10) unsigned NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `marketplace_sections_slug_unique` (`slug`),
  UNIQUE KEY `marketplace_sections_section_key_unique` (`section_key`),
  KEY `marketplace_sections_display_order_index` (`display_order`),
  KEY `marketplace_sections_is_active_index` (`is_active`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `marketplace_sections` DISABLE KEYS */;
INSERT INTO `marketplace_sections` VALUES
(1,'Featured Services','featured-services','featured','Hand picked services promoted by the SetuServe team.','carousel',10,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(2,'Newly Added','newly-added','new','The most recently published services.','grid',20,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(3,'High Commission','high-commission','high_commission','Services where the partner commission is highest.','grid',30,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(4,'Popular','popular','popular','The services partners use the most.','grid',40,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(5,'Trending','trending','trending','Services trending across the network right now.','grid',50,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(6,'Best Sellers','best-sellers','best_sellers','Our best performing services this quarter.','grid',60,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(7,'Free Services','free-services','free_services','Services the partner can deliver at no cost.','grid',70,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(8,'Special Offers','special-offers','special_offers','Time bound promotional offers.','grid',80,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(9,'Referral Services','referral-services','referral_services','External services shared through tracked referral links.','grid',90,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(10,'Recently Added','recently-added','recently_added','Everything added to the catalogue most recently.','grid',100,1,'2026-12-11 11:12:49','2026-12-11 11:12:49');
/*!40000 ALTER TABLE `marketplace_sections` ENABLE KEYS */;
DROP TABLE IF EXISTS `marketplace_tag_assignments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `marketplace_tag_assignments` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `marketplace_tag_id` bigint(20) unsigned NOT NULL,
  `taggable_type` varchar(60) NOT NULL,
  `taggable_id` bigint(20) unsigned NOT NULL,
  `is_manual` tinyint(1) NOT NULL DEFAULT 1,
  `assigned_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `marketplace_tag_assignment_unique` (`marketplace_tag_id`,`taggable_type`,`taggable_id`),
  KEY `marketplace_tag_assignments_assigned_by_foreign` (`assigned_by`),
  KEY `marketplace_tag_assignments_taggable_type_index` (`taggable_type`),
  KEY `marketplace_tag_assignments_taggable_id_index` (`taggable_id`),
  CONSTRAINT `marketplace_tag_assignments_assigned_by_foreign` FOREIGN KEY (`assigned_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `marketplace_tag_assignments_marketplace_tag_id_foreign` FOREIGN KEY (`marketplace_tag_id`) REFERENCES `marketplace_tags` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `marketplace_tag_assignments` DISABLE KEYS */;
/*!40000 ALTER TABLE `marketplace_tag_assignments` ENABLE KEYS */;
DROP TABLE IF EXISTS `marketplace_tags`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `marketplace_tags` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `code` varchar(60) NOT NULL,
  `description` text DEFAULT NULL,
  `icon` varchar(60) DEFAULT NULL,
  `tag_colour` varchar(40) DEFAULT NULL,
  `background_colour` varchar(40) DEFAULT NULL,
  `text_colour` varchar(40) DEFAULT NULL,
  `border_colour` varchar(40) DEFAULT NULL,
  `display_style` varchar(40) NOT NULL DEFAULT 'small_badge',
  `display_priority` int(10) unsigned NOT NULL DEFAULT 100,
  `start_date` date DEFAULT NULL,
  `expiry_date` date DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `show_on_cards` tinyint(1) NOT NULL DEFAULT 1,
  `show_on_details` tinyint(1) NOT NULL DEFAULT 1,
  `show_on_dashboard` tinyint(1) NOT NULL DEFAULT 0,
  `show_in_search` tinyint(1) NOT NULL DEFAULT 1,
  `show_on_mobile` tinyint(1) NOT NULL DEFAULT 1,
  `show_in_featured` tinyint(1) NOT NULL DEFAULT 1,
  `auto_new_days` int(10) unsigned DEFAULT NULL,
  `manual_override` tinyint(1) NOT NULL DEFAULT 0,
  `manual_enabled` tinyint(1) NOT NULL DEFAULT 0,
  `created_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `commission_threshold_percent` decimal(8,3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `marketplace_tags_code_unique` (`code`),
  KEY `marketplace_tags_created_by_foreign` (`created_by`),
  KEY `marketplace_tags_display_style_index` (`display_style`),
  KEY `marketplace_tags_display_priority_index` (`display_priority`),
  KEY `marketplace_tags_expiry_date_index` (`expiry_date`),
  KEY `marketplace_tags_is_active_index` (`is_active`),
  CONSTRAINT `marketplace_tags_created_by_foreign` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=17 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `marketplace_tags` DISABLE KEYS */;
INSERT INTO `marketplace_tags` VALUES
(1,'NEW','NEW','Automatically applied to newly published services for the configured number of days.','sparkles','#FFFFFF','#10B981','#FFFFFF','#059669','small_badge',10,NULL,NULL,1,1,1,1,1,1,1,30,0,0,NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL),
(2,'HIGH COMMISSION','HIGH_COMMISSION','Applied automatically only when the resolved partner commission meets the configured threshold.','trending-up','#FFFFFF','#7C3AED','#FFFFFF','#6D28D9','ribbon',20,NULL,NULL,1,1,1,1,1,1,1,NULL,0,0,NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49',20.000),
(3,'POPULAR','POPULAR','Marked by an admin for services with the highest partner demand.','flame','#FFFFFF','#EF4444','#FFFFFF','#DC2626','small_badge',30,NULL,NULL,1,1,1,0,1,1,1,NULL,0,0,NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL),
(4,'BEST SELLER','BEST_SELLER','Marked by an admin for the best performing services.','award','#FFFFFF','#F59E0B','#FFFFFF','#D97706','corner_label',40,NULL,NULL,1,1,1,0,1,1,1,NULL,0,0,NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL),
(5,'TRENDING','TRENDING','Marked by an admin for services trending right now.','activity','#FFFFFF','#0EA5E9','#FFFFFF','#0284C7','small_badge',50,NULL,NULL,1,1,1,0,1,1,1,NULL,0,0,NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL),
(6,'LIMITED OFFER','LIMITED_OFFER','Marked by an admin for time bound promotional offers.','clock','#FFFFFF','#EA580C','#FFFFFF','#C2410C','banner',60,NULL,NULL,1,1,1,0,1,1,1,NULL,0,0,NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL),
(7,'ZERO CHARGE','ZERO_CHARGE','Applied to services where the partner pays nothing.','gift','#FFFFFF','#16A34A','#FFFFFF','#15803D','promo_card',70,NULL,NULL,1,1,1,0,1,1,1,NULL,0,0,NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL),
(8,'FREE SERVICE','FREE_SERVICE','Applied to services where the customer pays nothing.','badge-check','#FFFFFF','#0891B2','#FFFFFF','#0E7490','promo_card',80,NULL,NULL,1,1,1,0,1,1,1,NULL,0,0,NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL),
(9,'HIGH DEMAND','HIGH_DEMAND','Marked by an admin for services in exceptionally high demand.','users','#FFFFFF','#BE185D','#FFFFFF','#BE185D','small_badge',90,NULL,NULL,1,1,1,0,1,1,1,NULL,0,0,NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL),
(10,'FAST PROCESSING','FAST_PROCESSING','Marked by an admin for services with a short turnaround.','zap','#FFFFFF','#CA8A04','#FFFFFF','#A16207','text_label',100,NULL,NULL,1,1,1,0,1,1,1,NULL,0,0,NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL),
(11,'TOP EARNING','TOP_EARNING','Marked by an admin for services with the highest partner earnings.','indian-rupee','#FFFFFF','#047857','#FFFFFF','#065F46','ribbon',110,NULL,NULL,1,1,1,0,1,1,1,NULL,0,0,NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL),
(12,'EXCLUSIVE','EXCLUSIVE','Marked by an admin for services offered exclusively on SetuServe.','crown','#FFFFFF','#7E22CE','#FFFFFF','#6B21A8','corner_label',120,NULL,NULL,1,1,1,0,1,1,1,NULL,0,0,NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL),
(13,'RECOMMENDED','RECOMMENDED','Marked by an admin for the services SetuServe recommends.','thumbs-up','#FFFFFF','#2563EB','#FFFFFF','#1D4ED8','small_badge',130,NULL,NULL,1,1,1,0,1,1,1,NULL,0,0,NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL),
(14,'JUST LAUNCHED','JUST_LAUNCHED','Marked by an admin for a brand new launch.','rocket','#FFFFFF','#9333EA','#FFFFFF','#7E22CE','ribbon',140,NULL,NULL,1,1,1,0,1,1,1,NULL,0,0,NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL),
(15,'SPECIAL OFFER','SPECIAL_OFFER','Marked by an admin for a special promotional offer.','percent','#FFFFFF','#DC2626','#FFFFFF','#B91C1C','banner',150,NULL,NULL,1,1,1,0,1,1,1,NULL,0,0,NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL),
(16,'PREMIUM SERVICE','PREMIUM_SERVICE','Marked by an admin for premium tier services.','gem','#FFFFFF','#334155','#FFFFFF','#1E293B','promo_card',160,NULL,NULL,1,1,1,0,1,1,1,NULL,0,0,NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL);
/*!40000 ALTER TABLE `marketplace_tags` ENABLE KEYS */;
DROP TABLE IF EXISTS `master_distributor_service_pricing`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `master_distributor_service_pricing` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `master_distributor_id` bigint(20) unsigned NOT NULL,
  `service_id` bigint(20) unsigned NOT NULL,
  `customer_charge` decimal(14,2) NOT NULL DEFAULT 0.00,
  `effective_from` date DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `master_distributor_service_pricing_unique` (`master_distributor_id`,`service_id`),
  KEY `master_distributor_service_pricing_service_id_foreign` (`service_id`),
  KEY `master_distributor_service_pricing_status_index` (`status`),
  CONSTRAINT `master_distributor_service_pricing_master_distributor_id_foreign` FOREIGN KEY (`master_distributor_id`) REFERENCES `master_distributors` (`id`) ON DELETE CASCADE,
  CONSTRAINT `master_distributor_service_pricing_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `master_distributor_service_pricing` DISABLE KEYS */;
/*!40000 ALTER TABLE `master_distributor_service_pricing` ENABLE KEYS */;
DROP TABLE IF EXISTS `master_distributors`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `master_distributors` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `mobile` varchar(20) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `state` varchar(80) DEFAULT NULL,
  `district` varchar(80) DEFAULT NULL,
  `bank_name` varchar(255) DEFAULT NULL,
  `bank_account_number` varchar(40) DEFAULT NULL,
  `bank_ifsc` varchar(20) DEFAULT NULL,
  `status` enum('pending','approved','rejected','suspended') NOT NULL DEFAULT 'pending',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `master_distributor_code` varchar(64) NOT NULL,
  `business_name` varchar(190) DEFAULT NULL,
  `owner_name` varchar(150) DEFAULT NULL,
  `pincode` varchar(10) DEFAULT NULL,
  `address` text DEFAULT NULL,
  `business_type` varchar(80) DEFAULT NULL,
  `pan_number` varchar(20) DEFAULT NULL,
  `bank_account_name` varchar(120) DEFAULT NULL,
  `kyc_status` varchar(40) NOT NULL DEFAULT 'pending',
  `bank_status` varchar(40) NOT NULL DEFAULT 'pending',
  PRIMARY KEY (`id`),
  UNIQUE KEY `master_distributors_master_distributor_code_unique` (`master_distributor_code`),
  KEY `master_distributors_user_id_foreign` (`user_id`),
  KEY `master_distributors_mobile_index` (`mobile`),
  KEY `master_distributors_state_index` (`state`),
  KEY `master_distributors_district_index` (`district`),
  KEY `master_distributors_status_index` (`status`),
  KEY `master_distributors_kyc_status_index` (`kyc_status`),
  KEY `master_distributors_bank_status_index` (`bank_status`),
  CONSTRAINT `master_distributors_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `master_distributors` DISABLE KEYS */;
/*!40000 ALTER TABLE `master_distributors` ENABLE KEYS */;
DROP TABLE IF EXISTS `migrations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `migrations` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `migration` varchar(255) NOT NULL,
  `batch` int(11) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=38 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `migrations` DISABLE KEYS */;
INSERT INTO `migrations` VALUES
(1,'0001_01_01_000000_create_roles_table',1),
(2,'0001_01_01_000000_create_users_table',1),
(3,'0001_01_01_000001_create_cache_table',1),
(4,'0001_01_01_000002_create_jobs_table',1),
(5,'2026_01_01_000100_create_partner_network_tables',1),
(6,'2026_01_01_000200_create_customer_tables',1),
(7,'2026_01_01_000300_create_service_tables',1),
(8,'2026_01_01_000400_create_form_tables',1),
(9,'2026_01_01_000500_create_application_tables',1),
(10,'2026_01_01_000600_create_wallet_tables',1),
(11,'2026_01_01_000700_create_commission_tables',1),
(12,'2026_01_01_000800_create_content_support_tables',1),
(13,'2026_01_01_000900_create_governance_tables',1),
(14,'2026_01_01_001000_add_transaction_no_to_payment_transactions',1),
(15,'2026_01_01_001100_create_blog_banners_and_add_seo_scopes',1),
(16,'2026_01_01_001200_create_upi_qr_payment_tables',1),
(17,'2026_12_06_103745_create_personal_access_tokens_table',1),
(18,'2026_12_06_170000_add_access_token_to_payment_orders',1),
(19,'2026_12_07_090000_add_communication_to_applications_table',1),
(20,'2026_12_08_000100_create_field_agent_onboarding_tables',1),
(21,'2026_12_08_000200_create_centre_registration_sequences_table',1),
(22,'2026_12_08_000300_add_address_to_field_agents_table',1),
(23,'2026_12_09_000100_create_marketplace_merchandising_tables',1),
(24,'2026_12_09_000200_create_referral_tables',1),
(25,'2026_12_09_000300_add_marketplace_configuration_to_services',1),
(26,'2026_12_09_000400_add_publishing_and_commission_threshold',1),
(27,'2026_12_09_000500_add_category_and_partner_scope_to_commission_rules',1),
(28,'2026_12_09_000600_create_application_drafts_table',1),
(29,'2026_12_09_000700_create_agreement_versions_table',1),
(30,'2026_12_09_000800_add_assigned_rm_to_partners',1),
(31,'2026_12_09_000900_create_service_composer_tables',1),
(32,'2026_12_09_001000_create_application_action_policies_table',1),
(33,'2026_12_10_000100_create_seo_core_tables',1),
(34,'2026_12_10_000200_create_seo_content_tables',1),
(35,'2026_12_11_000100_create_master_distributor_pricing_tables',1),
(36,'2026_12_11_000200_add_network_shape_columns',1),
(37,'2026_12_11_000300_backfill_network_codes',1);
/*!40000 ALTER TABLE `migrations` ENABLE KEYS */;
DROP TABLE IF EXISTS `network_assignments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `network_assignments` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `member_type` varchar(40) NOT NULL,
  `member_id` bigint(20) unsigned NOT NULL,
  `parent_type` varchar(40) NOT NULL,
  `parent_id` bigint(20) unsigned NOT NULL,
  `assigned_at` timestamp NOT NULL,
  `assigned_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `network_assignments_unique` (`member_type`,`member_id`,`parent_type`,`parent_id`),
  KEY `network_assignments_assigned_by_foreign` (`assigned_by`),
  KEY `network_assignments_member_type_index` (`member_type`),
  KEY `network_assignments_member_id_index` (`member_id`),
  KEY `network_assignments_parent_type_index` (`parent_type`),
  KEY `network_assignments_parent_id_index` (`parent_id`),
  CONSTRAINT `network_assignments_assigned_by_foreign` FOREIGN KEY (`assigned_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `network_assignments` DISABLE KEYS */;
/*!40000 ALTER TABLE `network_assignments` ENABLE KEYS */;
DROP TABLE IF EXISTS `notification_templates`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `notification_templates` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `key` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `channel` varchar(40) NOT NULL,
  `subject` varchar(255) DEFAULT NULL,
  `body` text NOT NULL,
  `variables` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`variables`)),
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `notification_templates_key_unique` (`key`),
  KEY `notification_templates_channel_index` (`channel`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `notification_templates` DISABLE KEYS */;
/*!40000 ALTER TABLE `notification_templates` ENABLE KEYS */;
DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `template_key` varchar(80) NOT NULL,
  `channel` varchar(40) NOT NULL,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `notifiable_type` varchar(80) DEFAULT NULL,
  `notifiable_id` bigint(20) unsigned DEFAULT NULL,
  `subject` varchar(255) DEFAULT NULL,
  `body` text NOT NULL,
  `data` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`data`)),
  `status` varchar(40) NOT NULL DEFAULT 'queued',
  `attempts` tinyint(3) unsigned NOT NULL DEFAULT 0,
  `sent_at` timestamp NULL DEFAULT NULL,
  `error` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `notifications_user_id_foreign` (`user_id`),
  KEY `notifications_template_key_index` (`template_key`),
  KEY `notifications_channel_index` (`channel`),
  KEY `notifications_status_index` (`status`),
  CONSTRAINT `notifications_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
DROP TABLE IF EXISTS `onboarding_applications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `onboarding_applications` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `reference_no` varchar(255) NOT NULL,
  `applicant_type` varchar(40) NOT NULL,
  `master_distributor_id` bigint(20) unsigned DEFAULT NULL,
  `distributor_id` bigint(20) unsigned DEFAULT NULL,
  `name` varchar(150) NOT NULL,
  `business_name` varchar(190) DEFAULT NULL,
  `owner_name` varchar(150) DEFAULT NULL,
  `mobile` varchar(20) NOT NULL,
  `email` varchar(190) DEFAULT NULL,
  `state` varchar(80) DEFAULT NULL,
  `district` varchar(80) DEFAULT NULL,
  `pincode` varchar(10) DEFAULT NULL,
  `address` text DEFAULT NULL,
  `business_type` varchar(80) DEFAULT NULL,
  `pan_number` varchar(20) DEFAULT NULL,
  `bank_name` varchar(120) DEFAULT NULL,
  `bank_account_number` varchar(40) DEFAULT NULL,
  `bank_account_name` varchar(120) DEFAULT NULL,
  `bank_ifsc` varchar(20) DEFAULT NULL,
  `kyc_status` varchar(40) NOT NULL DEFAULT 'pending',
  `status` varchar(40) NOT NULL DEFAULT 'pending',
  `approval_status` varchar(40) NOT NULL DEFAULT 'pending',
  `rejection_reason` text DEFAULT NULL,
  `approved_by` bigint(20) unsigned DEFAULT NULL,
  `approved_at` timestamp NULL DEFAULT NULL,
  `submitted_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `onboarding_applications_reference_no_unique` (`reference_no`),
  KEY `onboarding_applications_master_distributor_id_foreign` (`master_distributor_id`),
  KEY `onboarding_applications_distributor_id_foreign` (`distributor_id`),
  KEY `onboarding_applications_approved_by_foreign` (`approved_by`),
  KEY `onboarding_applications_submitted_by_foreign` (`submitted_by`),
  KEY `onboarding_applications_applicant_type_index` (`applicant_type`),
  KEY `onboarding_applications_mobile_index` (`mobile`),
  KEY `onboarding_applications_state_index` (`state`),
  KEY `onboarding_applications_district_index` (`district`),
  KEY `onboarding_applications_kyc_status_index` (`kyc_status`),
  KEY `onboarding_applications_status_index` (`status`),
  KEY `onboarding_applications_approval_status_index` (`approval_status`),
  CONSTRAINT `onboarding_applications_approved_by_foreign` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `onboarding_applications_distributor_id_foreign` FOREIGN KEY (`distributor_id`) REFERENCES `distributors` (`id`) ON DELETE SET NULL,
  CONSTRAINT `onboarding_applications_master_distributor_id_foreign` FOREIGN KEY (`master_distributor_id`) REFERENCES `master_distributors` (`id`) ON DELETE SET NULL,
  CONSTRAINT `onboarding_applications_submitted_by_foreign` FOREIGN KEY (`submitted_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `onboarding_applications` DISABLE KEYS */;
/*!40000 ALTER TABLE `onboarding_applications` ENABLE KEYS */;
DROP TABLE IF EXISTS `onboarding_documents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `onboarding_documents` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `onboarding_application_id` bigint(20) unsigned NOT NULL,
  `doc_type` varchar(60) NOT NULL,
  `file_path` varchar(255) NOT NULL,
  `original_name` varchar(255) DEFAULT NULL,
  `mime_type` varchar(120) DEFAULT NULL,
  `size_bytes` bigint(20) unsigned DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'pending',
  `remarks` text DEFAULT NULL,
  `verified_by` bigint(20) unsigned DEFAULT NULL,
  `verified_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `onboarding_documents_onboarding_application_id_foreign` (`onboarding_application_id`),
  KEY `onboarding_documents_verified_by_foreign` (`verified_by`),
  KEY `onboarding_documents_doc_type_index` (`doc_type`),
  KEY `onboarding_documents_status_index` (`status`),
  CONSTRAINT `onboarding_documents_onboarding_application_id_foreign` FOREIGN KEY (`onboarding_application_id`) REFERENCES `onboarding_applications` (`id`) ON DELETE CASCADE,
  CONSTRAINT `onboarding_documents_verified_by_foreign` FOREIGN KEY (`verified_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `onboarding_documents` DISABLE KEYS */;
/*!40000 ALTER TABLE `onboarding_documents` ENABLE KEYS */;
DROP TABLE IF EXISTS `partner_agreements`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `partner_agreements` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `partner_id` bigint(20) unsigned NOT NULL,
  `agreement_version_id` bigint(20) unsigned DEFAULT NULL,
  `version` varchar(40) NOT NULL,
  `content` text DEFAULT NULL,
  `file_path` varchar(255) DEFAULT NULL,
  `accepted_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `partner_agreements_partner_id_foreign` (`partner_id`),
  KEY `partner_agreements_agreement_version_id_foreign` (`agreement_version_id`),
  CONSTRAINT `partner_agreements_agreement_version_id_foreign` FOREIGN KEY (`agreement_version_id`) REFERENCES `agreement_versions` (`id`) ON DELETE SET NULL,
  CONSTRAINT `partner_agreements_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `partner_agreements` DISABLE KEYS */;
/*!40000 ALTER TABLE `partner_agreements` ENABLE KEYS */;
DROP TABLE IF EXISTS `partner_documents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `partner_documents` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `partner_id` bigint(20) unsigned NOT NULL,
  `doc_type` varchar(60) NOT NULL,
  `file_path` varchar(255) NOT NULL,
  `original_name` varchar(255) DEFAULT NULL,
  `mime_type` varchar(120) DEFAULT NULL,
  `size_bytes` bigint(20) unsigned DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'pending',
  `remarks` text DEFAULT NULL,
  `verified_by` bigint(20) unsigned DEFAULT NULL,
  `verified_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `partner_documents_partner_id_foreign` (`partner_id`),
  KEY `partner_documents_verified_by_foreign` (`verified_by`),
  KEY `partner_documents_doc_type_index` (`doc_type`),
  KEY `partner_documents_status_index` (`status`),
  CONSTRAINT `partner_documents_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE CASCADE,
  CONSTRAINT `partner_documents_verified_by_foreign` FOREIGN KEY (`verified_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `partner_documents` DISABLE KEYS */;
/*!40000 ALTER TABLE `partner_documents` ENABLE KEYS */;
DROP TABLE IF EXISTS `partner_referral_codes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `partner_referral_codes` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `partner_id` bigint(20) unsigned NOT NULL,
  `service_referral_setting_id` bigint(20) unsigned NOT NULL,
  `code` varchar(120) NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `partner_referral_code_unique` (`partner_id`,`service_referral_setting_id`),
  KEY `partner_referral_codes_service_referral_setting_id_foreign` (`service_referral_setting_id`),
  CONSTRAINT `partner_referral_codes_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE CASCADE,
  CONSTRAINT `partner_referral_codes_service_referral_setting_id_foreign` FOREIGN KEY (`service_referral_setting_id`) REFERENCES `service_referral_settings` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `partner_referral_codes` DISABLE KEYS */;
/*!40000 ALTER TABLE `partner_referral_codes` ENABLE KEYS */;
DROP TABLE IF EXISTS `partner_referral_links`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `partner_referral_links` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `partner_id` bigint(20) unsigned NOT NULL,
  `service_id` bigint(20) unsigned NOT NULL,
  `service_referral_setting_id` bigint(20) unsigned NOT NULL,
  `partner_referral_code_id` bigint(20) unsigned DEFAULT NULL,
  `url` varchar(1024) NOT NULL,
  `link_type` varchar(40) NOT NULL DEFAULT 'common_url',
  `status` varchar(40) NOT NULL DEFAULT 'GENERATED',
  `clicks_count` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `partner_referral_links_partner_id_foreign` (`partner_id`),
  KEY `partner_referral_links_service_id_foreign` (`service_id`),
  KEY `partner_referral_links_service_referral_setting_id_foreign` (`service_referral_setting_id`),
  KEY `partner_referral_links_partner_referral_code_id_foreign` (`partner_referral_code_id`),
  KEY `partner_referral_links_status_index` (`status`),
  CONSTRAINT `partner_referral_links_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE CASCADE,
  CONSTRAINT `partner_referral_links_partner_referral_code_id_foreign` FOREIGN KEY (`partner_referral_code_id`) REFERENCES `partner_referral_codes` (`id`) ON DELETE SET NULL,
  CONSTRAINT `partner_referral_links_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE,
  CONSTRAINT `partner_referral_links_service_referral_setting_id_foreign` FOREIGN KEY (`service_referral_setting_id`) REFERENCES `service_referral_settings` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `partner_referral_links` DISABLE KEYS */;
/*!40000 ALTER TABLE `partner_referral_links` ENABLE KEYS */;
DROP TABLE IF EXISTS `partners`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `partners` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `partner_code` varchar(255) NOT NULL,
  `centre_code` varchar(255) DEFAULT NULL,
  `business_name` varchar(255) NOT NULL,
  `owner_name` varchar(255) NOT NULL,
  `mobile` varchar(20) NOT NULL,
  `alternate_mobile` varchar(20) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `centre_type` varchar(60) NOT NULL,
  `state` varchar(80) NOT NULL,
  `district` varchar(80) NOT NULL,
  `pincode` varchar(10) DEFAULT NULL,
  `address` text DEFAULT NULL,
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `bank_name` varchar(255) DEFAULT NULL,
  `bank_account_number` varchar(40) DEFAULT NULL,
  `bank_account_name` varchar(255) DEFAULT NULL,
  `bank_ifsc` varchar(20) DEFAULT NULL,
  `pan_number` varchar(20) DEFAULT NULL,
  `aadhaar_last4` varchar(4) DEFAULT NULL,
  `field_agent_id` bigint(20) unsigned DEFAULT NULL,
  `assigned_rm_id` bigint(20) unsigned DEFAULT NULL,
  `distributor_id` bigint(20) unsigned DEFAULT NULL,
  `master_distributor_id` bigint(20) unsigned DEFAULT NULL,
  `kyc_status` varchar(40) NOT NULL DEFAULT 'pending',
  `bank_status` varchar(40) NOT NULL DEFAULT 'pending',
  `status` enum('pending','approved','rejected','suspended','inactive') NOT NULL DEFAULT 'pending',
  `rejection_reason` text DEFAULT NULL,
  `approved_by` bigint(20) unsigned DEFAULT NULL,
  `approved_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `partner_type` varchar(40) NOT NULL DEFAULT 'DISTRIBUTOR_ASSIGNED',
  `registration_source` varchar(60) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `partners_partner_code_unique` (`partner_code`),
  KEY `partners_user_id_foreign` (`user_id`),
  KEY `partners_field_agent_id_foreign` (`field_agent_id`),
  KEY `partners_distributor_id_foreign` (`distributor_id`),
  KEY `partners_master_distributor_id_foreign` (`master_distributor_id`),
  KEY `partners_approved_by_foreign` (`approved_by`),
  KEY `partners_centre_code_index` (`centre_code`),
  KEY `partners_mobile_index` (`mobile`),
  KEY `partners_centre_type_index` (`centre_type`),
  KEY `partners_state_index` (`state`),
  KEY `partners_district_index` (`district`),
  KEY `partners_kyc_status_index` (`kyc_status`),
  KEY `partners_bank_status_index` (`bank_status`),
  KEY `partners_status_index` (`status`),
  KEY `partners_assigned_rm_id_foreign` (`assigned_rm_id`),
  KEY `partners_partner_type_index` (`partner_type`),
  KEY `partners_registration_source_index` (`registration_source`),
  CONSTRAINT `partners_approved_by_foreign` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `partners_assigned_rm_id_foreign` FOREIGN KEY (`assigned_rm_id`) REFERENCES `relationship_managers` (`id`) ON DELETE SET NULL,
  CONSTRAINT `partners_distributor_id_foreign` FOREIGN KEY (`distributor_id`) REFERENCES `distributors` (`id`) ON DELETE SET NULL,
  CONSTRAINT `partners_field_agent_id_foreign` FOREIGN KEY (`field_agent_id`) REFERENCES `field_agents` (`id`) ON DELETE SET NULL,
  CONSTRAINT `partners_master_distributor_id_foreign` FOREIGN KEY (`master_distributor_id`) REFERENCES `master_distributors` (`id`) ON DELETE SET NULL,
  CONSTRAINT `partners_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `partners` DISABLE KEYS */;
/*!40000 ALTER TABLE `partners` ENABLE KEYS */;
DROP TABLE IF EXISTS `password_reset_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `password_reset_tokens` (
  `email` varchar(255) NOT NULL,
  `token` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `password_reset_tokens` DISABLE KEYS */;
/*!40000 ALTER TABLE `password_reset_tokens` ENABLE KEYS */;
DROP TABLE IF EXISTS `payment_audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_audit_logs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `action` varchar(80) NOT NULL,
  `subject_type` varchar(80) NOT NULL,
  `subject_id` bigint(20) unsigned DEFAULT NULL,
  `description` varchar(255) DEFAULT NULL,
  `old_values` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`old_values`)),
  `new_values` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`new_values`)),
  `ip_address` varchar(60) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `payment_audit_logs_user_id_index` (`user_id`),
  KEY `payment_audit_logs_action_index` (`action`),
  KEY `payment_audit_logs_subject_id_index` (`subject_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `payment_audit_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `payment_audit_logs` ENABLE KEYS */;
DROP TABLE IF EXISTS `payment_orders`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_orders` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `order_no` varchar(255) NOT NULL,
  `wallet_id` bigint(20) unsigned DEFAULT NULL,
  `amount` decimal(14,2) NOT NULL,
  `currency` char(3) NOT NULL DEFAULT 'INR',
  `gateway` varchar(40) NOT NULL DEFAULT 'razorpay',
  `gateway_order_id` varchar(80) DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'created',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `payment_method` varchar(40) NOT NULL DEFAULT 'gateway',
  `purpose` varchar(60) NOT NULL DEFAULT 'other',
  `upi_vpa` varchar(120) DEFAULT NULL,
  `upi_reference_no` varchar(60) DEFAULT NULL,
  `customer_name` varchar(160) DEFAULT NULL,
  `customer_mobile` varchar(20) DEFAULT NULL,
  `customer_id` bigint(20) unsigned DEFAULT NULL,
  `partner_id` bigint(20) unsigned DEFAULT NULL,
  `description` text DEFAULT NULL,
  `expires_at` timestamp NULL DEFAULT NULL,
  `paid_at` timestamp NULL DEFAULT NULL,
  `verified_at` timestamp NULL DEFAULT NULL,
  `utr` varchar(80) DEFAULT NULL,
  `receipt_no` varchar(60) DEFAULT NULL,
  `access_token` varchar(64) DEFAULT NULL,
  `centre_registration_id` bigint(20) unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `payment_orders_order_no_unique` (`order_no`),
  UNIQUE KEY `payment_orders_receipt_no_unique` (`receipt_no`),
  UNIQUE KEY `payment_orders_access_token_unique` (`access_token`),
  KEY `payment_orders_wallet_id_foreign` (`wallet_id`),
  KEY `payment_orders_gateway_order_id_index` (`gateway_order_id`),
  KEY `payment_orders_status_index` (`status`),
  KEY `payment_orders_payment_method_index` (`payment_method`),
  KEY `payment_orders_purpose_index` (`purpose`),
  KEY `payment_orders_upi_reference_no_index` (`upi_reference_no`),
  KEY `payment_orders_customer_mobile_index` (`customer_mobile`),
  KEY `payment_orders_customer_id_index` (`customer_id`),
  KEY `payment_orders_partner_id_index` (`partner_id`),
  KEY `payment_orders_expires_at_index` (`expires_at`),
  KEY `payment_orders_utr_index` (`utr`),
  KEY `payment_orders_centre_registration_id_foreign` (`centre_registration_id`),
  CONSTRAINT `payment_orders_centre_registration_id_foreign` FOREIGN KEY (`centre_registration_id`) REFERENCES `centre_registrations` (`id`) ON DELETE SET NULL,
  CONSTRAINT `payment_orders_wallet_id_foreign` FOREIGN KEY (`wallet_id`) REFERENCES `wallets` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `payment_orders` DISABLE KEYS */;
/*!40000 ALTER TABLE `payment_orders` ENABLE KEYS */;
DROP TABLE IF EXISTS `payment_qr_codes`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_qr_codes` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `payment_order_id` bigint(20) unsigned DEFAULT NULL,
  `reference_no` varchar(60) NOT NULL,
  `qr_type` varchar(40) NOT NULL DEFAULT 'upi_dynamic',
  `payload` text NOT NULL,
  `svg_content` longtext DEFAULT NULL,
  `image_path` varchar(255) DEFAULT NULL,
  `amount` decimal(14,2) NOT NULL,
  `merchant_name` varchar(160) NOT NULL,
  `upi_vpa` varchar(120) NOT NULL,
  `expires_at` timestamp NULL DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `generated_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `payment_qr_codes_payment_order_id_foreign` (`payment_order_id`),
  KEY `payment_qr_codes_reference_no_index` (`reference_no`),
  KEY `payment_qr_codes_qr_type_index` (`qr_type`),
  KEY `payment_qr_codes_is_active_index` (`is_active`),
  CONSTRAINT `payment_qr_codes_payment_order_id_foreign` FOREIGN KEY (`payment_order_id`) REFERENCES `payment_orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `payment_qr_codes` DISABLE KEYS */;
/*!40000 ALTER TABLE `payment_qr_codes` ENABLE KEYS */;
DROP TABLE IF EXISTS `payment_reconciliation_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_reconciliation_logs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `payment_order_id` bigint(20) unsigned DEFAULT NULL,
  `bank_statement_transaction_id` bigint(20) unsigned DEFAULT NULL,
  `payment_transaction_id` bigint(20) unsigned DEFAULT NULL,
  `action` varchar(60) NOT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'success',
  `message` text DEFAULT NULL,
  `meta` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`meta`)),
  `actor_type` varchar(40) NOT NULL DEFAULT 'system',
  `actor_id` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `payment_reconciliation_logs_payment_order_id_action_index` (`payment_order_id`,`action`),
  KEY `payment_reconciliation_logs_payment_order_id_index` (`payment_order_id`),
  KEY `payment_reconciliation_logs_bank_statement_transaction_id_index` (`bank_statement_transaction_id`),
  KEY `payment_reconciliation_logs_payment_transaction_id_index` (`payment_transaction_id`),
  KEY `payment_reconciliation_logs_action_index` (`action`),
  KEY `payment_reconciliation_logs_status_index` (`status`),
  KEY `payment_reconciliation_logs_actor_type_index` (`actor_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `payment_reconciliation_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `payment_reconciliation_logs` ENABLE KEYS */;
DROP TABLE IF EXISTS `payment_references`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_references` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `reference_no` varchar(60) NOT NULL,
  `payment_order_id` bigint(20) unsigned DEFAULT NULL,
  `reference_type` varchar(40) NOT NULL DEFAULT 'upi_qr',
  `sequence` int(10) unsigned NOT NULL DEFAULT 0,
  `amount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `status` varchar(40) NOT NULL DEFAULT 'issued',
  `expires_at` timestamp NULL DEFAULT NULL,
  `metadata` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`metadata`)),
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `payment_references_reference_no_unique` (`reference_no`),
  KEY `payment_references_reference_type_status_index` (`reference_type`,`status`),
  KEY `payment_references_payment_order_id_index` (`payment_order_id`),
  KEY `payment_references_reference_type_index` (`reference_type`),
  KEY `payment_references_status_index` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `payment_references` DISABLE KEYS */;
/*!40000 ALTER TABLE `payment_references` ENABLE KEYS */;
DROP TABLE IF EXISTS `payment_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_settings` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `key` varchar(120) NOT NULL,
  `group` varchar(60) NOT NULL DEFAULT 'upi',
  `label` varchar(160) NOT NULL,
  `value` text DEFAULT NULL,
  `type` varchar(30) NOT NULL DEFAULT 'string',
  `is_secret` tinyint(1) NOT NULL DEFAULT 0,
  `is_public` tinyint(1) NOT NULL DEFAULT 0,
  `sort_order` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `payment_settings_key_unique` (`key`),
  KEY `payment_settings_group_index` (`group`)
) ENGINE=InnoDB AUTO_INCREMENT=15 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `payment_settings` DISABLE KEYS */;
INSERT INTO `payment_settings` VALUES
(1,'upi.merchant_vpa','upi','Registered UPI ID (VPA)','','string',0,1,10,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(2,'upi.merchant_name','upi','Merchant / business name','SetuServe','string',0,1,20,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(3,'upi.merchant_qr_path','upi','Existing merchant QR code','','string',0,0,30,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(4,'upi.merchant_qr_name','upi','Uploaded merchant QR file name','','string',0,0,31,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(5,'upi.description','upi','Payment description','SetuServe Payment','string',0,1,40,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(6,'upi.minimum_amount','upi','Minimum payment amount','10.00','decimal',0,1,50,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(7,'upi.maximum_amount','upi','Maximum payment amount','500000.00','decimal',0,1,60,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(8,'upi.expiry_minutes','upi','Payment expiry (minutes)','30','integer',0,1,70,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(9,'upi.is_enabled','upi','Enable UPI QR payments','','boolean',0,1,80,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(10,'upi.instructions','upi','Payment instructions for customers','1. Open any UPI app (Google Pay, PhonePe, Paytm, BHIM).\n2. Scan the QR code shown on this page.\n3. Verify the amount and merchant name before paying.\n4. Submit the UTR / transaction reference below after paying.','text',0,1,90,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(11,'upi.reconciliation_window_days','upi','Reconciliation matching window (days)','7','integer',0,0,100,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(12,'upi.notification_feed_token','upi','Authorized transaction notification feed token','','string',1,0,110,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(13,'upi.notification_feed_secret','upi','Authorized notification feed signing secret','','string',1,0,120,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(14,'upi.allow_customer_utr','upi','Allow customers to submit their UTR reference','1','boolean',0,1,130,'2026-12-11 11:12:50','2026-12-11 11:12:50');
/*!40000 ALTER TABLE `payment_settings` ENABLE KEYS */;
DROP TABLE IF EXISTS `payment_transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_transactions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `payment_order_id` bigint(20) unsigned NOT NULL,
  `gateway_payment_id` varchar(100) DEFAULT NULL,
  `transaction_no` varchar(120) DEFAULT NULL,
  `gateway_signature` varchar(255) DEFAULT NULL,
  `amount` decimal(14,2) NOT NULL,
  `method` varchar(40) DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'created',
  `is_idempotent_processed` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `payment_method` varchar(40) NOT NULL DEFAULT 'gateway',
  `bank_statement_transaction_id` varchar(80) DEFAULT NULL,
  `utr` varchar(80) DEFAULT NULL,
  `verified_source` varchar(60) DEFAULT NULL,
  `receipt_no` varchar(60) DEFAULT NULL,
  `verified_at` timestamp NULL DEFAULT NULL,
  `reconciliation_status` varchar(40) NOT NULL DEFAULT 'pending',
  `failure_reason` text DEFAULT NULL,
  `centre_registration_id` bigint(20) unsigned DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `payment_transactions_receipt_no_unique` (`receipt_no`),
  KEY `payment_transactions_payment_order_id_foreign` (`payment_order_id`),
  KEY `payment_transactions_gateway_payment_id_index` (`gateway_payment_id`),
  KEY `payment_transactions_status_index` (`status`),
  KEY `payment_transactions_transaction_no_index` (`transaction_no`),
  KEY `payment_transactions_payment_method_index` (`payment_method`),
  KEY `payment_transactions_bank_statement_transaction_id_index` (`bank_statement_transaction_id`),
  KEY `payment_transactions_utr_index` (`utr`),
  KEY `payment_transactions_verified_source_index` (`verified_source`),
  KEY `payment_transactions_reconciliation_status_index` (`reconciliation_status`),
  KEY `payment_transactions_centre_registration_id_foreign` (`centre_registration_id`),
  CONSTRAINT `payment_transactions_centre_registration_id_foreign` FOREIGN KEY (`centre_registration_id`) REFERENCES `centre_registrations` (`id`) ON DELETE SET NULL,
  CONSTRAINT `payment_transactions_payment_order_id_foreign` FOREIGN KEY (`payment_order_id`) REFERENCES `payment_orders` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `payment_transactions` DISABLE KEYS */;
/*!40000 ALTER TABLE `payment_transactions` ENABLE KEYS */;
DROP TABLE IF EXISTS `payment_webhook_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_webhook_logs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `provider` varchar(60) NOT NULL DEFAULT 'unknown',
  `event_id` varchar(160) NOT NULL,
  `event_type` varchar(80) DEFAULT NULL,
  `signature` varchar(255) DEFAULT NULL,
  `signature_verified` tinyint(1) NOT NULL DEFAULT 0,
  `payload` longtext DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'received',
  `error_message` text DEFAULT NULL,
  `processed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `payment_webhook_logs_event_id_unique` (`event_id`),
  KEY `payment_webhook_logs_provider_index` (`provider`),
  KEY `payment_webhook_logs_status_index` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `payment_webhook_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `payment_webhook_logs` ENABLE KEYS */;
DROP TABLE IF EXISTS `payment_webhooks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `payment_webhooks` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `event_id` varchar(255) NOT NULL,
  `event_type` varchar(80) DEFAULT NULL,
  `gateway` varchar(40) NOT NULL DEFAULT 'razorpay',
  `payload` text DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'received',
  `processed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `payment_webhooks_event_id_unique` (`event_id`),
  KEY `payment_webhooks_status_index` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `payment_webhooks` DISABLE KEYS */;
/*!40000 ALTER TABLE `payment_webhooks` ENABLE KEYS */;
DROP TABLE IF EXISTS `payout_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `payout_items` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `commission_payout_id` bigint(20) unsigned NOT NULL,
  `commission_transaction_id` bigint(20) unsigned NOT NULL,
  `amount` decimal(16,2) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `payout_items_commission_payout_id_foreign` (`commission_payout_id`),
  KEY `payout_items_commission_transaction_id_foreign` (`commission_transaction_id`),
  CONSTRAINT `payout_items_commission_payout_id_foreign` FOREIGN KEY (`commission_payout_id`) REFERENCES `commission_payouts` (`id`) ON DELETE CASCADE,
  CONSTRAINT `payout_items_commission_transaction_id_foreign` FOREIGN KEY (`commission_transaction_id`) REFERENCES `commission_transactions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `payout_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `payout_items` ENABLE KEYS */;
DROP TABLE IF EXISTS `permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `permissions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `group` varchar(255) NOT NULL DEFAULT 'general',
  `label` varchar(255) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `permissions_name_unique` (`name`),
  KEY `permissions_group_index` (`group`)
) ENGINE=InnoDB AUTO_INCREMENT=142 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `permissions` DISABLE KEYS */;
INSERT INTO `permissions` VALUES
(1,'partners.view','Partners','View partners',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(2,'partners.create','Partners','Register partners',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(3,'partners.edit','Partners','Edit partner details',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(4,'partners.delete','Partners','Delete partners',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(5,'partners.approve','Partners','Approve or reject partners',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(6,'partners.suspend','Partners','Suspend or reactivate partners',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(7,'partners.assign','Partners','Assign field agents',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(8,'partners.download','Partners','Download partner documents',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(9,'partners.export','Partners','Export partner records',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(10,'employees.view','Employees & RMs','View employees',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(11,'employees.create','Employees & RMs','Create employees',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(12,'employees.edit','Employees & RMs','Edit employees',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(13,'employees.delete','Employees & RMs','Delete employees',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(14,'employees.approve','Employees & RMs','Approve employee requests',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(15,'rms.view','Employees & RMs','View relationship managers',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(16,'rms.create','Employees & RMs','Create relationship managers',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(17,'rms.edit','Employees & RMs','Edit relationship managers',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(18,'rms.assign','Employees & RMs','Assign applications to RMs',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(19,'services.view','Services & Products','View services',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(20,'services.create','Services & Products','Create services and products',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(21,'services.edit','Services & Products','Edit services and products',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(22,'services.delete','Services & Products','Delete services and products',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(23,'services.publish','Services & Products','Publish service catalogue',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(24,'forms.view','Services & Products','View form builder',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(25,'forms.create','Services & Products','Create application forms',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(26,'forms.edit','Services & Products','Edit application forms',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(27,'forms.publish','Services & Products','Publish application forms',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(28,'forms.delete','Services & Products','Delete application forms',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(29,'applications.view','Applications','View applications',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(30,'applications.review','Applications','Review full application details',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(31,'applications.communicate','Applications','Send application details to partner or customer',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(32,'applications.create','Applications','Create applications',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(33,'applications.edit','Applications','Edit applications',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(34,'applications.approve','Applications','Approve applications',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(35,'applications.reject','Applications','Reject applications',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(36,'applications.assign','Applications','Assign applications',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(37,'applications.verify_documents','Applications','Verify documents',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(38,'applications.disbursement','Applications','Record and verify disbursement',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(39,'applications.download','Applications','Download application documents',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(40,'applications.export','Applications','Export applications',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(41,'applications.partner_actions','Applications','Take partner actions on own applications',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(42,'customers.view','Customers','View customers',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(43,'customers.create','Customers','Register customers',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(44,'customers.edit','Customers','Edit customers',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(45,'customers.delete','Customers','Delete customers',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(46,'customers.export','Customers','Export customers',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(47,'wallet.view','Financial','View wallet balances',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(48,'wallet.recharge','Financial','Recharge wallets',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(49,'wallet.adjust','Financial','Adjust wallet balances',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(50,'wallet.refund','Financial','Process refunds',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(51,'commission.view','Financial','View commission records',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(52,'commission.configure','Financial','Configure commission rules',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(53,'commission.approve','Financial','Approve commission',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(54,'commission.reverse','Financial','Reverse commission',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(55,'payouts.view','Financial','View payouts',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(56,'payouts.request','Financial','Request commission payouts',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(57,'payouts.approve','Financial','Approve commission payouts',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(58,'upi.view','Financial','View UPI payment manager',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(59,'upi.configure','Financial','Configure UPI collection settings',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(60,'upi.create','Financial','Create UPI collection orders',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(61,'upi.import','Financial','Import bank statements',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(62,'upi.reconcile','Financial','Run payment reconciliation',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(63,'upi.refund','Financial','Refund verified UPI payments',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(64,'upi.audit','Financial','View UPI audit logs',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(65,'reports.view','Financial','View reports',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(66,'reports.export','Financial','Export reports',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(67,'reports.download','Financial','Download PDF statements',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(68,'blog.view','Content & Support','View blog',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(69,'blog.create','Content & Support','Create blog posts',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(70,'blog.edit','Content & Support','Edit blog posts',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(71,'blog.publish','Content & Support','Publish blog posts',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(72,'blog.delete','Content & Support','Delete blog posts',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(73,'tickets.view','Content & Support','View support tickets',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(74,'tickets.create','Content & Support','Create support tickets',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(75,'tickets.assign','Content & Support','Assign support tickets',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(76,'tickets.reply','Content & Support','Reply to support tickets',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(77,'notifications.view','Content & Support','View notifications',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(78,'notifications.send','Content & Support','Send notifications',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(79,'settings.view','Content & Support','View system settings',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(80,'settings.edit','Content & Support','Edit system settings',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(81,'audit.view','Content & Support','View audit logs',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(82,'field_agents.view','Field Agents & Centre Onboarding','View field agents',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(83,'field_agents.create','Field Agents & Centre Onboarding','Create field agent accounts',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(84,'field_agents.edit','Field Agents & Centre Onboarding','Edit field agent information',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(85,'field_agents.suspend','Field Agents & Centre Onboarding','Activate, suspend or deactivate field agents',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(86,'field_agents.assign','Field Agents & Centre Onboarding','Assign field agents to geography and managers',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(87,'field_agents.view_visits','Field Agents & Centre Onboarding','View field agent visit reports',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(88,'field_agents.view_centres','Field Agents & Centre Onboarding','View field agent onboarded centres',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(89,'field_agents.view_leads','Field Agents & Centre Onboarding','View field agent lead activity',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(90,'field_agents.self','Field Agents & Centre Onboarding','Access own field agent panel',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(91,'centres.view','Field Agents & Centre Onboarding','View centre registrations',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(92,'centres.create','Field Agents & Centre Onboarding','Register new centres',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(93,'centres.edit','Field Agents & Centre Onboarding','Edit centre registration details',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(94,'centres.review','Field Agents & Centre Onboarding','Review centre KYC and payment details',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(95,'centres.approve','Field Agents & Centre Onboarding','Approve centre registrations',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(96,'centres.reject','Field Agents & Centre Onboarding','Reject centre registrations',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(97,'centres.assign','Field Agents & Centre Onboarding','Reassign centres to another field agent',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(98,'centres.export','Field Agents & Centre Onboarding','Export centre registration records',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(99,'onboarding_payments.view','Field Agents & Centre Onboarding','View field agent / partner onboarding payments',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(100,'onboarding_payments.configure','Field Agents & Centre Onboarding','Configure onboarding payment settings',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(101,'onboarding_payments.refund','Field Agents & Centre Onboarding','Process onboarding payment refunds',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(102,'wallet_credit.view','Field Agents & Centre Onboarding','View wallet credit monitoring report',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(103,'wallet_credit.retry','Field Agents & Centre Onboarding','Retry failed wallet credits',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(104,'incentives.view','Field Agents & Centre Onboarding','View field agent incentives',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(105,'incentives.configure','Field Agents & Centre Onboarding','Configure field agent incentive rates',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(106,'incentives.approve','Field Agents & Centre Onboarding','Approve or reject field agent incentives',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(107,'incentives.pay','Field Agents & Centre Onboarding','Pay approved field agent incentives',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(108,'marketplace.browse','Marketplace & Tags','Browse the partner service marketplace',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(109,'marketplace.tags.view','Marketplace & Tags','View promotional tags',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(110,'marketplace.tags.edit','Marketplace & Tags','Create and edit promotional tags',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(111,'marketplace.sections.view','Marketplace & Tags','View marketplace sections',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(112,'marketplace.sections.edit','Marketplace & Tags','Create and edit marketplace sections',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(113,'marketplace.banners.view','Marketplace & Tags','View promotional banners',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(114,'marketplace.banners.edit','Marketplace & Tags','Create and edit promotional banners',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(115,'marketplace.providers.view','Marketplace & Tags','View service providers',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(116,'marketplace.providers.edit','Marketplace & Tags','Create and edit service providers',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(117,'marketplace.referral.view','Marketplace & Tags','View referral configuration',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(118,'marketplace.referral.edit','Marketplace & Tags','Create and edit referral configuration',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(119,'marketplace.referral.verify','Marketplace & Tags','Verify referral conversions',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(120,'marketplace.referral.approve','Marketplace & Tags','Approve and credit referral commission',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(121,'md.view','Master Distributor','Open the Master Distributor panel',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(122,'md.network.manage','Master Distributor','Manage the distributors and direct retail partners of the network',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(123,'md.onboarding.manage','Master Distributor','Submit and track network onboarding applications',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(124,'md.pricing.view','Master Distributor','View service charges and network margins',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(125,'md.pricing.manage','Master Distributor','Configure service charges and network margins',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(126,'md.applications.view','Master Distributor','View the applications of the network',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(127,'md.transactions.view','Master Distributor','View the transactions of the network',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(128,'md.wallet.view','Master Distributor','View the wallets of the Master Distributor',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(129,'md.payout.request','Master Distributor','Request a commission payout',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(130,'md.reports.view','Master Distributor','View the network reports',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(131,'md.communication.send','Master Distributor','Send announcements to the network',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(132,'md.support.manage','Master Distributor','Manage the support tickets of the network',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(133,'md.field_agents.view','Master Distributor','View the field agents assigned to the network',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(134,'seo.view','SEO','View SEO management',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(135,'seo.edit','SEO','Edit page metadata, keywords and content',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(136,'seo.locations','SEO','Manage location and service area pages',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(137,'seo.faq','SEO','Manage the FAQ library',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(138,'seo.redirects','SEO','Manage redirects',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(139,'seo.business','SEO','Manage business information and local SEO',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(140,'seo.audit','SEO','Run the SEO audit and manage findings',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(141,'seo.analytics','SEO','Manage analytics and Search Console integration',NULL,'2026-12-11 11:12:49','2026-12-11 11:12:49');
/*!40000 ALTER TABLE `permissions` ENABLE KEYS */;
DROP TABLE IF EXISTS `personal_access_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `personal_access_tokens` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `tokenable_type` varchar(255) NOT NULL,
  `tokenable_id` bigint(20) unsigned NOT NULL,
  `name` text NOT NULL,
  `token` varchar(64) NOT NULL,
  `abilities` text DEFAULT NULL,
  `last_used_at` timestamp NULL DEFAULT NULL,
  `expires_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `personal_access_tokens_token_unique` (`token`),
  KEY `personal_access_tokens_tokenable_type_tokenable_id_index` (`tokenable_type`,`tokenable_id`),
  KEY `personal_access_tokens_expires_at_index` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `personal_access_tokens` DISABLE KEYS */;
/*!40000 ALTER TABLE `personal_access_tokens` ENABLE KEYS */;
DROP TABLE IF EXISTS `pricing_configuration_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `pricing_configuration_history` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `level` varchar(40) NOT NULL DEFAULT 'master_distributor',
  `configuration_type` varchar(60) NOT NULL,
  `master_distributor_id` bigint(20) unsigned DEFAULT NULL,
  `distributor_id` bigint(20) unsigned DEFAULT NULL,
  `partner_id` bigint(20) unsigned DEFAULT NULL,
  `service_id` bigint(20) unsigned DEFAULT NULL,
  `customer_charge` decimal(14,2) NOT NULL DEFAULT 0.00,
  `allocation` decimal(14,2) NOT NULL DEFAULT 0.00,
  `remaining_margin` decimal(14,2) NOT NULL DEFAULT 0.00,
  `payload` text DEFAULT NULL,
  `changed_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `pricing_configuration_history_service_id_foreign` (`service_id`),
  KEY `pricing_configuration_history_changed_by_foreign` (`changed_by`),
  KEY `pricing_configuration_history_level_index` (`level`),
  KEY `pricing_configuration_history_configuration_type_index` (`configuration_type`),
  KEY `pricing_configuration_history_master_distributor_id_index` (`master_distributor_id`),
  KEY `pricing_configuration_history_distributor_id_index` (`distributor_id`),
  KEY `pricing_configuration_history_partner_id_index` (`partner_id`),
  CONSTRAINT `pricing_configuration_history_changed_by_foreign` FOREIGN KEY (`changed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `pricing_configuration_history_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `pricing_configuration_history` DISABLE KEYS */;
/*!40000 ALTER TABLE `pricing_configuration_history` ENABLE KEYS */;
DROP TABLE IF EXISTS `products`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `products` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `service_id` bigint(20) unsigned NOT NULL,
  `name` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `customer_price` decimal(14,2) NOT NULL DEFAULT 0.00,
  `partner_service_charge` decimal(14,2) NOT NULL DEFAULT 0.00,
  `application_form_id` bigint(20) unsigned DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `short_description` text DEFAULT NULL,
  `service_icon` varchar(60) DEFAULT NULL,
  `service_image` varchar(255) DEFAULT NULL,
  `is_published` tinyint(1) NOT NULL DEFAULT 0,
  `show_customer_charge` tinyint(1) NOT NULL DEFAULT 1,
  `show_partner_charge` tinyint(1) NOT NULL DEFAULT 1,
  `show_partner_commission` tinyint(1) NOT NULL DEFAULT 1,
  `show_commission_percentage` tinyint(1) NOT NULL DEFAULT 1,
  `show_commission_basis` tinyint(1) NOT NULL DEFAULT 1,
  `show_provider_name` tinyint(1) NOT NULL DEFAULT 1,
  `show_referral_code` tinyint(1) NOT NULL DEFAULT 1,
  `show_promotional_price` tinyint(1) NOT NULL DEFAULT 1,
  `show_service_type` tinyint(1) NOT NULL DEFAULT 1,
  `show_tags` tinyint(1) NOT NULL DEFAULT 1,
  `customer_charge_label` varchar(80) NOT NULL DEFAULT 'Customer Charge',
  `partner_charge_label` varchar(80) NOT NULL DEFAULT 'Partner Charge',
  `partner_commission_label` varchar(80) NOT NULL DEFAULT 'Partner Commission',
  `commission_display_note` varchar(190) DEFAULT NULL,
  `commission_requires_verification` tinyint(1) NOT NULL DEFAULT 1,
  `published_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `products_service_id_slug_unique` (`service_id`,`slug`),
  KEY `products_is_active_index` (`is_active`),
  KEY `products_is_published_index` (`is_published`),
  KEY `products_published_at_index` (`published_at`),
  CONSTRAINT `products_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `products` DISABLE KEYS */;
/*!40000 ALTER TABLE `products` ENABLE KEYS */;
DROP TABLE IF EXISTS `promotional_banners`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `promotional_banners` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `title` varchar(255) NOT NULL,
  `subtitle` varchar(255) DEFAULT NULL,
  `image_path` varchar(255) DEFAULT NULL,
  `link_url` varchar(255) DEFAULT NULL,
  `link_type` varchar(40) NOT NULL DEFAULT 'internal',
  `background_colour` varchar(40) DEFAULT NULL,
  `text_colour` varchar(40) DEFAULT NULL,
  `display_order` int(10) unsigned NOT NULL DEFAULT 0,
  `start_date` date DEFAULT NULL,
  `expiry_date` date DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `promotional_banners_display_order_index` (`display_order`),
  KEY `promotional_banners_expiry_date_index` (`expiry_date`),
  KEY `promotional_banners_is_active_index` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `promotional_banners` DISABLE KEYS */;
/*!40000 ALTER TABLE `promotional_banners` ENABLE KEYS */;
DROP TABLE IF EXISTS `reconciliation_records`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `reconciliation_records` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `period` varchar(40) NOT NULL,
  `gateway_total` decimal(16,2) NOT NULL DEFAULT 0.00,
  `ledger_total` decimal(16,2) NOT NULL DEFAULT 0.00,
  `difference` decimal(16,2) NOT NULL DEFAULT 0.00,
  `status` varchar(40) NOT NULL DEFAULT 'unreconciled',
  `reconciled_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `reconciliation_records_period_index` (`period`),
  KEY `reconciliation_records_status_index` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `reconciliation_records` DISABLE KEYS */;
/*!40000 ALTER TABLE `reconciliation_records` ENABLE KEYS */;
DROP TABLE IF EXISTS `referral_clicks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `referral_clicks` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `partner_referral_link_id` bigint(20) unsigned NOT NULL,
  `partner_id` bigint(20) unsigned NOT NULL,
  `service_id` bigint(20) unsigned NOT NULL,
  `ip_hash` varchar(64) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `referer` varchar(255) DEFAULT NULL,
  `clicked_at` timestamp NULL DEFAULT NULL,
  `redirected_at` timestamp NULL DEFAULT NULL,
  `converted_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `referral_clicks_partner_referral_link_id_foreign` (`partner_referral_link_id`),
  KEY `referral_clicks_partner_id_foreign` (`partner_id`),
  KEY `referral_clicks_service_id_foreign` (`service_id`),
  KEY `referral_clicks_ip_hash_index` (`ip_hash`),
  CONSTRAINT `referral_clicks_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE CASCADE,
  CONSTRAINT `referral_clicks_partner_referral_link_id_foreign` FOREIGN KEY (`partner_referral_link_id`) REFERENCES `partner_referral_links` (`id`) ON DELETE CASCADE,
  CONSTRAINT `referral_clicks_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `referral_clicks` DISABLE KEYS */;
/*!40000 ALTER TABLE `referral_clicks` ENABLE KEYS */;
DROP TABLE IF EXISTS `referral_commission_rules`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `referral_commission_rules` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `service_referral_setting_id` bigint(20) unsigned NOT NULL,
  `name` varchar(255) NOT NULL,
  `commission_type` varchar(60) NOT NULL DEFAULT 'per_verified_referral',
  `amount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `rate` decimal(8,3) NOT NULL DEFAULT 0.000,
  `cap_amount` decimal(14,2) DEFAULT NULL,
  `minimum_eligible_amount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `requires_approval` tinyint(1) NOT NULL DEFAULT 1,
  `effective_from` date DEFAULT NULL,
  `effective_to` date DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `referral_commission_rules_service_referral_setting_id_foreign` (`service_referral_setting_id`),
  KEY `referral_commission_rules_is_active_index` (`is_active`),
  CONSTRAINT `referral_commission_rules_service_referral_setting_id_foreign` FOREIGN KEY (`service_referral_setting_id`) REFERENCES `service_referral_settings` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `referral_commission_rules` DISABLE KEYS */;
/*!40000 ALTER TABLE `referral_commission_rules` ENABLE KEYS */;
DROP TABLE IF EXISTS `referral_commission_transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `referral_commission_transactions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `referral_conversion_id` bigint(20) unsigned NOT NULL,
  `partner_id` bigint(20) unsigned NOT NULL,
  `wallet_transaction_id` bigint(20) unsigned DEFAULT NULL,
  `transaction_no` varchar(255) NOT NULL,
  `amount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `status` varchar(40) NOT NULL DEFAULT 'PENDING',
  `credited_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `referral_commission_transactions_transaction_no_unique` (`transaction_no`),
  KEY `referral_commission_transactions_referral_conversion_id_foreign` (`referral_conversion_id`),
  KEY `referral_commission_transactions_partner_id_foreign` (`partner_id`),
  KEY `referral_commission_transactions_status_index` (`status`),
  CONSTRAINT `referral_commission_transactions_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE CASCADE,
  CONSTRAINT `referral_commission_transactions_referral_conversion_id_foreign` FOREIGN KEY (`referral_conversion_id`) REFERENCES `referral_conversions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `referral_commission_transactions` DISABLE KEYS */;
/*!40000 ALTER TABLE `referral_commission_transactions` ENABLE KEYS */;
DROP TABLE IF EXISTS `referral_conversions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `referral_conversions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `partner_referral_link_id` bigint(20) unsigned DEFAULT NULL,
  `referral_click_id` bigint(20) unsigned DEFAULT NULL,
  `partner_id` bigint(20) unsigned NOT NULL,
  `service_id` bigint(20) unsigned NOT NULL,
  `service_referral_setting_id` bigint(20) unsigned NOT NULL,
  `referral_import_batch_id` bigint(20) unsigned DEFAULT NULL,
  `external_reference` varchar(190) DEFAULT NULL,
  `customer_name` varchar(180) DEFAULT NULL,
  `customer_mobile` varchar(20) DEFAULT NULL,
  `eligible_amount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `commission_amount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `status` varchar(40) NOT NULL DEFAULT 'PENDING',
  `source` varchar(40) NOT NULL DEFAULT 'manual',
  `verified_by` bigint(20) unsigned DEFAULT NULL,
  `verified_at` timestamp NULL DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `referral_conversion_external_unique` (`service_referral_setting_id`,`external_reference`),
  KEY `referral_conversions_partner_referral_link_id_foreign` (`partner_referral_link_id`),
  KEY `referral_conversions_referral_click_id_foreign` (`referral_click_id`),
  KEY `referral_conversions_partner_id_foreign` (`partner_id`),
  KEY `referral_conversions_service_id_foreign` (`service_id`),
  KEY `referral_conversions_verified_by_foreign` (`verified_by`),
  KEY `referral_conversions_status_index` (`status`),
  CONSTRAINT `referral_conversions_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE CASCADE,
  CONSTRAINT `referral_conversions_partner_referral_link_id_foreign` FOREIGN KEY (`partner_referral_link_id`) REFERENCES `partner_referral_links` (`id`) ON DELETE SET NULL,
  CONSTRAINT `referral_conversions_referral_click_id_foreign` FOREIGN KEY (`referral_click_id`) REFERENCES `referral_clicks` (`id`) ON DELETE SET NULL,
  CONSTRAINT `referral_conversions_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE,
  CONSTRAINT `referral_conversions_service_referral_setting_id_foreign` FOREIGN KEY (`service_referral_setting_id`) REFERENCES `service_referral_settings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `referral_conversions_verified_by_foreign` FOREIGN KEY (`verified_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `referral_conversions` DISABLE KEYS */;
/*!40000 ALTER TABLE `referral_conversions` ENABLE KEYS */;
DROP TABLE IF EXISTS `referral_import_batches`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `referral_import_batches` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `service_provider_id` bigint(20) unsigned DEFAULT NULL,
  `service_referral_setting_id` bigint(20) unsigned DEFAULT NULL,
  `file_name` varchar(255) NOT NULL,
  `imported_by` bigint(20) unsigned DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'PENDING',
  `total_rows` int(10) unsigned NOT NULL DEFAULT 0,
  `imported_rows` int(10) unsigned NOT NULL DEFAULT 0,
  `rejected_rows` int(10) unsigned NOT NULL DEFAULT 0,
  `notes` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `referral_import_batches_service_provider_id_foreign` (`service_provider_id`),
  KEY `referral_import_batches_service_referral_setting_id_foreign` (`service_referral_setting_id`),
  KEY `referral_import_batches_imported_by_foreign` (`imported_by`),
  KEY `referral_import_batches_status_index` (`status`),
  CONSTRAINT `referral_import_batches_imported_by_foreign` FOREIGN KEY (`imported_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `referral_import_batches_service_provider_id_foreign` FOREIGN KEY (`service_provider_id`) REFERENCES `service_providers` (`id`) ON DELETE SET NULL,
  CONSTRAINT `referral_import_batches_service_referral_setting_id_foreign` FOREIGN KEY (`service_referral_setting_id`) REFERENCES `service_referral_settings` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `referral_import_batches` DISABLE KEYS */;
/*!40000 ALTER TABLE `referral_import_batches` ENABLE KEYS */;
DROP TABLE IF EXISTS `refunds`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `refunds` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `wallet_transaction_id` bigint(20) unsigned NOT NULL,
  `refund_no` varchar(255) NOT NULL,
  `amount` decimal(14,2) NOT NULL,
  `reason` text DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'pending',
  `approved_by` bigint(20) unsigned DEFAULT NULL,
  `approved_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `refunds_refund_no_unique` (`refund_no`),
  KEY `refunds_wallet_transaction_id_foreign` (`wallet_transaction_id`),
  KEY `refunds_approved_by_foreign` (`approved_by`),
  KEY `refunds_status_index` (`status`),
  CONSTRAINT `refunds_approved_by_foreign` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `refunds_wallet_transaction_id_foreign` FOREIGN KEY (`wallet_transaction_id`) REFERENCES `wallet_transactions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `refunds` DISABLE KEYS */;
/*!40000 ALTER TABLE `refunds` ENABLE KEYS */;
DROP TABLE IF EXISTS `relationship_managers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `relationship_managers` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned NOT NULL,
  `rm_code` varchar(255) NOT NULL,
  `service_category_ids` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`service_category_ids`)),
  `states` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`states`)),
  `districts` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`districts`)),
  `workload_limit` int(10) unsigned NOT NULL DEFAULT 50,
  `status` enum('active','inactive','suspended') NOT NULL DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `relationship_managers_rm_code_unique` (`rm_code`),
  KEY `relationship_managers_user_id_foreign` (`user_id`),
  KEY `relationship_managers_status_index` (`status`),
  CONSTRAINT `relationship_managers_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `relationship_managers` DISABLE KEYS */;
/*!40000 ALTER TABLE `relationship_managers` ENABLE KEYS */;
DROP TABLE IF EXISTS `retailer_service_margins`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `retailer_service_margins` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `master_distributor_id` bigint(20) unsigned NOT NULL,
  `partner_id` bigint(20) unsigned NOT NULL,
  `service_id` bigint(20) unsigned NOT NULL,
  `customer_charge` decimal(14,2) NOT NULL DEFAULT 0.00,
  `retailer_margin` decimal(14,2) NOT NULL DEFAULT 0.00,
  `effective_from` date DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `retailer_service_margin_unique` (`master_distributor_id`,`partner_id`,`service_id`),
  KEY `retailer_service_margins_partner_id_foreign` (`partner_id`),
  KEY `retailer_service_margins_service_id_foreign` (`service_id`),
  KEY `retailer_service_margins_status_index` (`status`),
  CONSTRAINT `retailer_service_margins_master_distributor_id_foreign` FOREIGN KEY (`master_distributor_id`) REFERENCES `master_distributors` (`id`) ON DELETE CASCADE,
  CONSTRAINT `retailer_service_margins_partner_id_foreign` FOREIGN KEY (`partner_id`) REFERENCES `partners` (`id`) ON DELETE CASCADE,
  CONSTRAINT `retailer_service_margins_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `retailer_service_margins` DISABLE KEYS */;
/*!40000 ALTER TABLE `retailer_service_margins` ENABLE KEYS */;
DROP TABLE IF EXISTS `rm_follow_up_tasks`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `rm_follow_up_tasks` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `application_id` bigint(20) unsigned NOT NULL,
  `relationship_manager_id` bigint(20) unsigned NOT NULL,
  `title` varchar(255) NOT NULL,
  `detail` text DEFAULT NULL,
  `due_date` date DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'open',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `rm_follow_up_tasks_application_id_foreign` (`application_id`),
  KEY `rm_follow_up_tasks_relationship_manager_id_foreign` (`relationship_manager_id`),
  KEY `rm_follow_up_tasks_status_index` (`status`),
  CONSTRAINT `rm_follow_up_tasks_application_id_foreign` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE,
  CONSTRAINT `rm_follow_up_tasks_relationship_manager_id_foreign` FOREIGN KEY (`relationship_manager_id`) REFERENCES `relationship_managers` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `rm_follow_up_tasks` DISABLE KEYS */;
/*!40000 ALTER TABLE `rm_follow_up_tasks` ENABLE KEYS */;
DROP TABLE IF EXISTS `role_permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `role_permissions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `role_id` bigint(20) unsigned NOT NULL,
  `permission_id` bigint(20) unsigned NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `role_permissions_role_id_permission_id_unique` (`role_id`,`permission_id`),
  KEY `role_permissions_permission_id_foreign` (`permission_id`),
  CONSTRAINT `role_permissions_permission_id_foreign` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `role_permissions_role_id_foreign` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=311 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `role_permissions` DISABLE KEYS */;
INSERT INTO `role_permissions` VALUES
(99,2,1),
(93,2,2),
(96,2,3),
(94,2,4),
(91,2,5),
(98,2,6),
(92,2,7),
(95,2,8),
(97,2,9),
(41,2,10),
(38,2,11),
(40,2,12),
(39,2,13),
(37,2,14),
(109,2,15),
(107,2,16),
(108,2,17),
(106,2,18),
(122,2,19),
(118,2,20),
(120,2,21),
(119,2,22),
(121,2,23),
(55,2,24),
(51,2,25),
(53,2,26),
(54,2,27),
(52,2,28),
(13,2,29),
(11,2,30),
(3,2,31),
(4,2,32),
(7,2,33),
(1,2,34),
(10,2,35),
(2,2,36),
(12,2,37),
(5,2,38),
(6,2,39),
(8,2,40),
(9,2,41),
(36,2,42),
(32,2,43),
(34,2,44),
(33,2,45),
(35,2,46),
(141,2,47),
(139,2,48),
(138,2,49),
(140,2,50),
(31,2,51),
(29,2,52),
(28,2,53),
(30,2,54),
(102,2,55),
(101,2,56),
(100,2,57),
(135,2,58),
(130,2,59),
(131,2,60),
(132,2,61),
(133,2,62),
(134,2,63),
(129,2,64),
(105,2,65),
(104,2,66),
(103,2,67),
(19,2,68),
(15,2,69),
(17,2,70),
(18,2,71),
(16,2,72),
(128,2,73),
(126,2,74),
(125,2,75),
(127,2,76),
(87,2,77),
(86,2,78),
(124,2,79),
(123,2,80),
(14,2,81),
(47,2,82),
(43,2,83),
(44,2,84),
(46,2,85),
(42,2,86),
(50,2,87),
(48,2,88),
(49,2,89),
(45,2,90),
(27,2,91),
(22,2,92),
(23,2,93),
(26,2,94),
(20,2,95),
(25,2,96),
(21,2,97),
(24,2,98),
(90,2,99),
(88,2,100),
(89,2,101),
(137,2,102),
(136,2,103),
(59,2,104),
(57,2,105),
(56,2,106),
(58,2,107),
(62,2,108),
(72,2,109),
(71,2,110),
(70,2,111),
(69,2,112),
(61,2,113),
(60,2,114),
(64,2,115),
(63,2,116),
(68,2,117),
(66,2,118),
(67,2,119),
(65,2,120),
(84,2,121),
(76,2,122),
(77,2,123),
(80,2,124),
(79,2,125),
(73,2,126),
(83,2,127),
(85,2,128),
(78,2,129),
(81,2,130),
(74,2,131),
(82,2,132),
(75,2,133),
(117,2,134),
(113,2,135),
(115,2,136),
(114,2,137),
(116,2,138),
(112,2,139),
(111,2,140),
(110,2,141),
(158,3,1),
(143,3,29),
(142,3,30),
(177,3,47),
(175,3,48),
(174,3,49),
(176,3,50),
(150,3,51),
(148,3,52),
(147,3,53),
(149,3,54),
(161,3,55),
(160,3,56),
(159,3,57),
(171,3,58),
(166,3,59),
(167,3,60),
(168,3,61),
(169,3,62),
(170,3,63),
(165,3,64),
(164,3,65),
(163,3,66),
(162,3,67),
(144,3,81),
(146,3,91),
(145,3,94),
(157,3,99),
(155,3,100),
(156,3,101),
(173,3,102),
(172,3,103),
(154,3,104),
(152,3,105),
(151,3,106),
(153,3,107),
(203,4,19),
(190,4,29),
(188,4,30),
(180,4,31),
(181,4,32),
(184,4,33),
(178,4,34),
(187,4,35),
(179,4,36),
(189,4,37),
(182,4,38),
(183,4,39),
(185,4,40),
(186,4,41),
(196,4,42),
(192,4,43),
(194,4,44),
(193,4,45),
(195,4,46),
(208,4,47),
(191,4,51),
(202,4,65),
(201,4,66),
(200,4,67),
(207,4,73),
(205,4,74),
(204,4,75),
(206,4,76),
(199,4,77),
(198,4,78),
(197,4,108),
(236,5,19),
(209,5,29),
(241,5,47),
(213,5,51),
(232,5,55),
(231,5,56),
(235,5,65),
(234,5,66),
(233,5,67),
(240,5,73),
(238,5,74),
(237,5,75),
(239,5,76),
(229,5,77),
(228,5,78),
(214,5,108),
(226,5,121),
(218,5,122),
(219,5,123),
(222,5,124),
(221,5,125),
(215,5,126),
(225,5,127),
(227,5,128),
(220,5,129),
(223,5,130),
(216,5,131),
(224,5,132),
(217,5,133),
(247,6,1),
(254,6,19),
(242,6,29),
(259,6,47),
(243,6,51),
(250,6,55),
(249,6,56),
(253,6,65),
(252,6,66),
(251,6,67),
(258,6,73),
(256,6,74),
(255,6,75),
(257,6,76),
(246,6,77),
(245,6,78),
(244,6,108),
(277,7,1),
(276,7,2),
(279,7,19),
(261,7,29),
(260,7,32),
(270,7,42),
(266,7,43),
(268,7,44),
(267,7,45),
(269,7,46),
(284,7,47),
(265,7,51),
(278,7,67),
(283,7,73),
(281,7,74),
(280,7,75),
(282,7,76),
(275,7,77),
(274,7,78),
(271,7,90),
(264,7,91),
(262,7,92),
(263,7,93),
(272,7,104),
(273,7,108),
(304,8,19),
(289,8,29),
(285,8,32),
(286,8,39),
(287,8,40),
(288,8,41),
(295,8,42),
(291,8,43),
(293,8,44),
(292,8,45),
(294,8,46),
(310,8,47),
(309,8,48),
(290,8,51),
(300,8,55),
(299,8,56),
(303,8,65),
(302,8,66),
(301,8,67),
(308,8,73),
(306,8,74),
(305,8,75),
(307,8,76),
(298,8,77),
(297,8,78),
(296,8,108);
/*!40000 ALTER TABLE `role_permissions` ENABLE KEYS */;
DROP TABLE IF EXISTS `roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `roles` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `label` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `default_permissions` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`default_permissions`)),
  `is_system` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `roles_name_unique` (`name`),
  UNIQUE KEY `roles_slug_unique` (`slug`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `roles` DISABLE KEYS */;
INSERT INTO `roles` VALUES
(1,'Super Admin','super_admin','Super Admin','Unrestricted access to every module, configuration and ledger.',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(2,'Admin / Staff','admin_staff','Admin / Staff','Back-office operations staff with configurable permissions.',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(3,'Finance Manager','finance_manager','Finance Manager','Wallets, commission approvals, payouts and financial reporting.',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(4,'Relationship Manager','relationship_manager','Relationship Manager','Application review, document verification and disbursement capture.',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(5,'Master Distributor','master_distributor','Master Distributor','Top of the partner network hierarchy.',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(6,'Distributor','distributor','Distributor','Mid-level network operator.',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(7,'Field Agent','field_agent','Field Agent','Onboards and supports retail partners on the ground.',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(8,'Retail Partner','retail_partner','Retail Partner','CSC centre, banking point or retail service centre owner.',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(9,'Customer','customer','Customer','Public customer with an application and a tracking account.',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49');
/*!40000 ALTER TABLE `roles` ENABLE KEYS */;
DROP TABLE IF EXISTS `seo_audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `seo_audit_logs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `page_type` varchar(40) NOT NULL DEFAULT 'page',
  `entity_id` bigint(20) unsigned DEFAULT NULL,
  `path` varchar(255) DEFAULT NULL,
  `issue` varchar(80) NOT NULL,
  `severity` varchar(20) NOT NULL DEFAULT 'warning',
  `message` text DEFAULT NULL,
  `context` text DEFAULT NULL,
  `is_resolved` tinyint(1) NOT NULL DEFAULT 0,
  `resolved_at` timestamp NULL DEFAULT NULL,
  `resolved_by` bigint(20) unsigned DEFAULT NULL,
  `detected_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `seo_audit_logs_resolved_by_foreign` (`resolved_by`),
  KEY `seo_audit_logs_page_type_index` (`page_type`),
  KEY `seo_audit_logs_entity_id_index` (`entity_id`),
  KEY `seo_audit_logs_path_index` (`path`),
  KEY `seo_audit_logs_issue_index` (`issue`),
  KEY `seo_audit_logs_severity_index` (`severity`),
  KEY `seo_audit_logs_is_resolved_index` (`is_resolved`),
  CONSTRAINT `seo_audit_logs_resolved_by_foreign` FOREIGN KEY (`resolved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `seo_audit_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `seo_audit_logs` ENABLE KEYS */;
DROP TABLE IF EXISTS `seo_business_profiles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `seo_business_profiles` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `official_name` varchar(190) NOT NULL,
  `brand_name` varchar(120) DEFAULT NULL,
  `parent_company` varchar(190) DEFAULT NULL,
  `registered_address` varchar(255) DEFAULT NULL,
  `office_address` varchar(255) DEFAULT NULL,
  `city` varchar(120) DEFAULT NULL,
  `district` varchar(120) DEFAULT NULL,
  `state` varchar(120) DEFAULT NULL,
  `pincode` varchar(20) DEFAULT NULL,
  `country` varchar(80) NOT NULL DEFAULT 'India',
  `phone` varchar(40) DEFAULT NULL,
  `whatsapp` varchar(40) DEFAULT NULL,
  `support_email` varchar(190) DEFAULT NULL,
  `website` varchar(255) DEFAULT NULL,
  `google_business_profile_url` varchar(255) DEFAULT NULL,
  `google_maps_url` varchar(255) DEFAULT NULL,
  `logo_path` varchar(255) DEFAULT NULL,
  `opening_hours` text DEFAULT NULL,
  `business_description` text DEFAULT NULL,
  `latitude` varchar(20) DEFAULT NULL,
  `longitude` varchar(20) DEFAULT NULL,
  `is_primary` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `seo_business_profiles_is_primary_index` (`is_primary`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `seo_business_profiles` DISABLE KEYS */;
/*!40000 ALTER TABLE `seo_business_profiles` ENABLE KEYS */;
DROP TABLE IF EXISTS `seo_content`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `seo_content` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `content_type` varchar(60) NOT NULL DEFAULT 'page',
  `slug` varchar(190) NOT NULL,
  `title` varchar(255) NOT NULL,
  `excerpt` text DEFAULT NULL,
  `body` longtext DEFAULT NULL,
  `path` varchar(255) DEFAULT NULL,
  `meta_title` varchar(255) DEFAULT NULL,
  `meta_description` text DEFAULT NULL,
  `focus_keyword` varchar(160) DEFAULT NULL,
  `canonical_url` varchar(255) DEFAULT NULL,
  `og_image` varchar(255) DEFAULT NULL,
  `schema_type` varchar(60) DEFAULT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'draft',
  `published_at` timestamp NULL DEFAULT NULL,
  `updated_display_at` timestamp NULL DEFAULT NULL,
  `author_id` bigint(20) unsigned DEFAULT NULL,
  `updated_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `seo_content_slug_unique` (`slug`),
  KEY `seo_content_author_id_foreign` (`author_id`),
  KEY `seo_content_updated_by_foreign` (`updated_by`),
  KEY `seo_content_content_type_index` (`content_type`),
  KEY `seo_content_path_index` (`path`),
  KEY `seo_content_status_index` (`status`),
  CONSTRAINT `seo_content_author_id_foreign` FOREIGN KEY (`author_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `seo_content_updated_by_foreign` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `seo_content` DISABLE KEYS */;
/*!40000 ALTER TABLE `seo_content` ENABLE KEYS */;
DROP TABLE IF EXISTS `seo_faqs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `seo_faqs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `question` varchar(255) NOT NULL,
  `answer` text NOT NULL,
  `category` varchar(80) NOT NULL DEFAULT 'general',
  `slug` varchar(190) DEFAULT NULL,
  `service_id` bigint(20) unsigned DEFAULT NULL,
  `service_category_id` bigint(20) unsigned DEFAULT NULL,
  `seo_location_id` bigint(20) unsigned DEFAULT NULL,
  `is_published` tinyint(1) NOT NULL DEFAULT 1,
  `display_order` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `seo_faqs_service_id_foreign` (`service_id`),
  KEY `seo_faqs_service_category_id_foreign` (`service_category_id`),
  KEY `seo_faqs_seo_location_id_foreign` (`seo_location_id`),
  KEY `seo_faqs_category_index` (`category`),
  KEY `seo_faqs_is_published_index` (`is_published`),
  KEY `seo_faqs_display_order_index` (`display_order`),
  CONSTRAINT `seo_faqs_seo_location_id_foreign` FOREIGN KEY (`seo_location_id`) REFERENCES `seo_locations` (`id`) ON DELETE SET NULL,
  CONSTRAINT `seo_faqs_service_category_id_foreign` FOREIGN KEY (`service_category_id`) REFERENCES `service_categories` (`id`) ON DELETE SET NULL,
  CONSTRAINT `seo_faqs_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `seo_faqs` DISABLE KEYS */;
/*!40000 ALTER TABLE `seo_faqs` ENABLE KEYS */;
DROP TABLE IF EXISTS `seo_internal_links`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `seo_internal_links` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `source_path` varchar(255) NOT NULL,
  `target_path` varchar(255) NOT NULL,
  `anchor_text` varchar(190) DEFAULT NULL,
  `placement` varchar(60) NOT NULL DEFAULT 'contextual',
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `seo_internal_link_unique` (`source_path`,`target_path`),
  KEY `seo_internal_links_source_path_index` (`source_path`),
  KEY `seo_internal_links_target_path_index` (`target_path`),
  KEY `seo_internal_links_is_active_index` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `seo_internal_links` DISABLE KEYS */;
/*!40000 ALTER TABLE `seo_internal_links` ENABLE KEYS */;
DROP TABLE IF EXISTS `seo_keyword_mappings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `seo_keyword_mappings` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `seo_keyword_id` bigint(20) unsigned NOT NULL,
  `page_type` varchar(40) NOT NULL DEFAULT 'page',
  `entity_id` bigint(20) unsigned DEFAULT NULL,
  `path` varchar(255) DEFAULT NULL,
  `is_primary` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `seo_keyword_mapping_unique` (`seo_keyword_id`,`page_type`,`entity_id`),
  KEY `seo_keyword_mappings_page_type_index` (`page_type`),
  KEY `seo_keyword_mappings_entity_id_index` (`entity_id`),
  CONSTRAINT `seo_keyword_mappings_seo_keyword_id_foreign` FOREIGN KEY (`seo_keyword_id`) REFERENCES `seo_keywords` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `seo_keyword_mappings` DISABLE KEYS */;
/*!40000 ALTER TABLE `seo_keyword_mappings` ENABLE KEYS */;
DROP TABLE IF EXISTS `seo_keywords`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `seo_keywords` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `category` varchar(40) NOT NULL DEFAULT 'long_tail',
  `keyword` varchar(191) NOT NULL,
  `intent` varchar(40) NOT NULL DEFAULT 'informational',
  `volume_score` tinyint(3) unsigned NOT NULL DEFAULT 0,
  `difficulty_score` tinyint(3) unsigned NOT NULL DEFAULT 0,
  `notes` text DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `seo_keywords_keyword_unique` (`keyword`),
  KEY `seo_keywords_category_index` (`category`),
  KEY `seo_keywords_intent_index` (`intent`),
  KEY `seo_keywords_is_active_index` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `seo_keywords` DISABLE KEYS */;
/*!40000 ALTER TABLE `seo_keywords` ENABLE KEYS */;
DROP TABLE IF EXISTS `seo_locations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `seo_locations` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `kind` varchar(40) NOT NULL DEFAULT 'city',
  `name` varchar(160) NOT NULL,
  `slug` varchar(190) NOT NULL,
  `parent_id` bigint(20) unsigned DEFAULT NULL,
  `state` varchar(120) DEFAULT NULL,
  `district` varchar(120) DEFAULT NULL,
  `path` varchar(255) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `content` longtext DEFAULT NULL,
  `services` text DEFAULT NULL,
  `service_mode` varchar(40) NOT NULL DEFAULT 'partner_network',
  `availability_note` text DEFAULT NULL,
  `contact_note` text DEFAULT NULL,
  `meta_title` varchar(255) DEFAULT NULL,
  `meta_description` text DEFAULT NULL,
  `canonical_url` varchar(255) DEFAULT NULL,
  `og_image` varchar(255) DEFAULT NULL,
  `focus_keyword` varchar(160) DEFAULT NULL,
  `is_physical_office` tinyint(1) NOT NULL DEFAULT 0,
  `latitude` varchar(20) DEFAULT NULL,
  `longitude` varchar(20) DEFAULT NULL,
  `phone` varchar(40) DEFAULT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'draft',
  `published_at` timestamp NULL DEFAULT NULL,
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `seo_locations_slug_unique` (`slug`),
  KEY `seo_locations_parent_id_foreign` (`parent_id`),
  KEY `seo_locations_kind_index` (`kind`),
  KEY `seo_locations_path_index` (`path`),
  KEY `seo_locations_service_mode_index` (`service_mode`),
  KEY `seo_locations_status_index` (`status`),
  KEY `seo_locations_sort_order_index` (`sort_order`),
  CONSTRAINT `seo_locations_parent_id_foreign` FOREIGN KEY (`parent_id`) REFERENCES `seo_locations` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `seo_locations` DISABLE KEYS */;
/*!40000 ALTER TABLE `seo_locations` ENABLE KEYS */;
DROP TABLE IF EXISTS `seo_metadata`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `seo_metadata` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `page_type` varchar(40) NOT NULL DEFAULT 'page',
  `entity_id` bigint(20) unsigned DEFAULT NULL,
  `path` varchar(255) NOT NULL,
  `title` varchar(255) NOT NULL,
  `description` text NOT NULL,
  `focus_keyword` varchar(160) DEFAULT NULL,
  `secondary_keywords` text DEFAULT NULL,
  `slug` varchar(255) DEFAULT NULL,
  `canonical_url` varchar(255) DEFAULT NULL,
  `og_title` varchar(255) DEFAULT NULL,
  `og_description` text DEFAULT NULL,
  `og_image` varchar(255) DEFAULT NULL,
  `twitter_card` varchar(40) NOT NULL DEFAULT 'summary_large_image',
  `robots` varchar(40) NOT NULL DEFAULT 'index',
  `is_follow` tinyint(1) NOT NULL DEFAULT 1,
  `schema_type` varchar(60) DEFAULT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'published',
  `published_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `seo_metadata_entity_unique` (`page_type`,`entity_id`),
  KEY `seo_metadata_page_type_index` (`page_type`),
  KEY `seo_metadata_entity_id_index` (`entity_id`),
  KEY `seo_metadata_path_index` (`path`),
  KEY `seo_metadata_status_index` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `seo_metadata` DISABLE KEYS */;
/*!40000 ALTER TABLE `seo_metadata` ENABLE KEYS */;
DROP TABLE IF EXISTS `seo_redirects`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `seo_redirects` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `from_path` varchar(255) NOT NULL,
  `to_path` varchar(255) NOT NULL,
  `status_code` smallint(5) unsigned NOT NULL DEFAULT 301,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `hit_count` bigint(20) unsigned NOT NULL DEFAULT 0,
  `last_hit_at` timestamp NULL DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `seo_redirects_from_path_unique` (`from_path`),
  KEY `seo_redirects_is_active_index` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `seo_redirects` DISABLE KEYS */;
/*!40000 ALTER TABLE `seo_redirects` ENABLE KEYS */;
DROP TABLE IF EXISTS `seo_schema_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `seo_schema_settings` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `schema_type` varchar(80) NOT NULL,
  `page_type` varchar(40) NOT NULL DEFAULT 'page',
  `entity_id` bigint(20) unsigned DEFAULT NULL,
  `is_enabled` tinyint(1) NOT NULL DEFAULT 1,
  `settings` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `seo_schema_setting_unique` (`schema_type`,`page_type`,`entity_id`),
  KEY `seo_schema_settings_schema_type_index` (`schema_type`),
  KEY `seo_schema_settings_entity_id_index` (`entity_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `seo_schema_settings` DISABLE KEYS */;
/*!40000 ALTER TABLE `seo_schema_settings` ENABLE KEYS */;
DROP TABLE IF EXISTS `seo_service_areas`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `seo_service_areas` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `seo_business_profile_id` bigint(20) unsigned NOT NULL,
  `name` varchar(160) NOT NULL,
  `kind` varchar(40) NOT NULL DEFAULT 'service_area',
  `state` varchar(120) DEFAULT NULL,
  `district` varchar(120) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `seo_service_areas_seo_business_profile_id_foreign` (`seo_business_profile_id`),
  KEY `seo_service_areas_kind_index` (`kind`),
  KEY `seo_service_areas_is_active_index` (`is_active`),
  CONSTRAINT `seo_service_areas_seo_business_profile_id_foreign` FOREIGN KEY (`seo_business_profile_id`) REFERENCES `seo_business_profiles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `seo_service_areas` DISABLE KEYS */;
/*!40000 ALTER TABLE `seo_service_areas` ENABLE KEYS */;
DROP TABLE IF EXISTS `seo_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `seo_settings` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `group` varchar(60) NOT NULL,
  `key` varchar(120) NOT NULL,
  `value` text DEFAULT NULL,
  `type` varchar(40) NOT NULL DEFAULT 'string',
  `description` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `seo_settings_key_unique` (`key`),
  KEY `seo_settings_group_index` (`group`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `seo_settings` DISABLE KEYS */;
/*!40000 ALTER TABLE `seo_settings` ENABLE KEYS */;
DROP TABLE IF EXISTS `seo_social_profiles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `seo_social_profiles` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `network` varchar(60) NOT NULL,
  `url` varchar(255) NOT NULL,
  `label` varchar(120) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `seo_social_profiles_is_active_index` (`is_active`),
  KEY `seo_social_profiles_sort_order_index` (`sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `seo_social_profiles` DISABLE KEYS */;
/*!40000 ALTER TABLE `seo_social_profiles` ENABLE KEYS */;
DROP TABLE IF EXISTS `service_categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `service_categories` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `icon` varchar(60) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `parent_id` bigint(20) unsigned DEFAULT NULL,
  `code` varchar(60) DEFAULT NULL,
  `image_path` varchar(255) DEFAULT NULL,
  `is_published` tinyint(1) NOT NULL DEFAULT 1,
  `is_archived` tinyint(1) NOT NULL DEFAULT 0,
  `seo_title` varchar(190) DEFAULT NULL,
  `seo_description` text DEFAULT NULL,
  `seo_keywords` text DEFAULT NULL,
  `is_visible` tinyint(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `service_categories_slug_unique` (`slug`),
  KEY `service_categories_is_active_index` (`is_active`),
  KEY `service_categories_parent_id_foreign` (`parent_id`),
  KEY `service_categories_code_index` (`code`),
  KEY `service_categories_is_published_index` (`is_published`),
  KEY `service_categories_is_archived_index` (`is_archived`),
  KEY `service_categories_is_visible_index` (`is_visible`),
  CONSTRAINT `service_categories_parent_id_foreign` FOREIGN KEY (`parent_id`) REFERENCES `service_categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `service_categories` DISABLE KEYS */;
INSERT INTO `service_categories` VALUES
(1,'Credit Services','credit-services','shield-check','Credit report, bureau consultation and account rectification guidance.',0,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,NULL,NULL,1,0,NULL,NULL,NULL,1),
(2,'Loan Services','loan-services','landmark','Assistance across personal, business, home, vehicle and agriculture lending.',0,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,NULL,NULL,1,0,NULL,NULL,NULL,1),
(3,'Taxation','taxation','receipt','Income tax return filing and tax consultation services.',0,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,NULL,NULL,1,0,NULL,NULL,NULL,1),
(4,'GST','gst','file-text','GST registration, returns, amendment and cancellation support.',0,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,NULL,NULL,1,0,NULL,NULL,NULL,1),
(5,'Business Registration','business-registration','building-2','Company, partnership and MSME registration services.',0,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,NULL,NULL,1,0,NULL,NULL,NULL,1),
(6,'Documentation','documentation','folder-open','Project reports, business plans and loan documentation.',0,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,NULL,NULL,1,0,NULL,NULL,NULL,1);
/*!40000 ALTER TABLE `service_categories` ENABLE KEYS */;
DROP TABLE IF EXISTS `service_configuration_versions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `service_configuration_versions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `service_id` bigint(20) unsigned NOT NULL,
  `version` int(10) unsigned NOT NULL,
  `snapshot` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`snapshot`)),
  `is_published` tinyint(1) NOT NULL DEFAULT 0,
  `published_at` timestamp NULL DEFAULT NULL,
  `created_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `service_configuration_versions_service_id_version_unique` (`service_id`,`version`),
  KEY `service_configuration_versions_created_by_foreign` (`created_by`),
  CONSTRAINT `service_configuration_versions_created_by_foreign` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `service_configuration_versions_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `service_configuration_versions` DISABLE KEYS */;
/*!40000 ALTER TABLE `service_configuration_versions` ENABLE KEYS */;
DROP TABLE IF EXISTS `service_payout_limits`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `service_payout_limits` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `service_id` bigint(20) unsigned NOT NULL,
  `minimum_customer_charge` decimal(14,2) NOT NULL DEFAULT 0.00,
  `maximum_master_distributor_payout` decimal(14,2) NOT NULL DEFAULT 0.00,
  `service_cost` decimal(14,2) NOT NULL DEFAULT 0.00,
  `commission_calculation_type` varchar(40) NOT NULL DEFAULT 'percentage',
  `commission_base` varchar(40) NOT NULL DEFAULT 'customer_charge',
  `maximum_downstream_allocation` decimal(8,3) NOT NULL DEFAULT 0.000,
  `commission_trigger` varchar(60) NOT NULL DEFAULT 'service_completed',
  `tax_treatment` varchar(40) NOT NULL DEFAULT 'inclusive',
  `effective_from` date DEFAULT NULL,
  `status` varchar(40) NOT NULL DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `service_payout_limit_unique` (`service_id`),
  KEY `service_payout_limits_status_index` (`status`),
  CONSTRAINT `service_payout_limits_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `service_payout_limits` DISABLE KEYS */;
/*!40000 ALTER TABLE `service_payout_limits` ENABLE KEYS */;
DROP TABLE IF EXISTS `service_pricing`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `service_pricing` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `service_id` bigint(20) unsigned NOT NULL,
  `product_id` bigint(20) unsigned DEFAULT NULL,
  `pricing_type` varchar(40) NOT NULL DEFAULT 'fixed',
  `amount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `partner_amount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `currency` char(3) NOT NULL DEFAULT 'INR',
  `effective_from` date DEFAULT NULL,
  `effective_to` date DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `platform_fee` decimal(14,2) NOT NULL DEFAULT 0.00,
  `tax_percentage` decimal(8,3) NOT NULL DEFAULT 0.000,
  `tax_amount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `provider_fee` decimal(14,2) NOT NULL DEFAULT 0.00,
  `promotional_price` decimal(14,2) DEFAULT NULL,
  `minimum_amount` decimal(14,2) DEFAULT NULL,
  `maximum_amount` decimal(14,2) DEFAULT NULL,
  `quote_required` tinyint(1) NOT NULL DEFAULT 0,
  `contact_for_price` tinyint(1) NOT NULL DEFAULT 0,
  `charged_to` varchar(40) NOT NULL DEFAULT 'customer',
  `display_label` varchar(80) DEFAULT NULL,
  `partner_pricing_type` varchar(40) NOT NULL DEFAULT 'fixed',
  `other_charge_amount` decimal(14,2) NOT NULL DEFAULT 0.00,
  `charge_description` varchar(190) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `service_pricing_service_id_foreign` (`service_id`),
  KEY `service_pricing_product_id_foreign` (`product_id`),
  CONSTRAINT `service_pricing_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `service_pricing_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=32 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `service_pricing` DISABLE KEYS */;
INSERT INTO `service_pricing` VALUES
(1,1,NULL,'fixed',500.00,200.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(2,2,NULL,'fixed',300.00,100.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(3,3,NULL,'fixed',1200.00,400.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(4,4,NULL,'fixed',2500.00,900.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(5,5,NULL,'fixed',3000.00,1100.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(6,6,NULL,'fixed',3500.00,1300.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(7,7,NULL,'fixed',1500.00,500.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(8,8,NULL,'fixed',2000.00,700.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(9,9,NULL,'fixed',5000.00,1500.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(10,10,NULL,'fixed',2500.00,800.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(11,11,NULL,'fixed',2500.00,800.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(12,12,NULL,'fixed',1500.00,500.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(13,13,NULL,'fixed',2000.00,700.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(14,14,NULL,'fixed',1000.00,350.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(15,15,NULL,'fixed',800.00,300.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(16,16,NULL,'fixed',1000.00,400.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(17,17,NULL,'fixed',1500.00,500.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(18,18,NULL,'fixed',1200.00,450.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(19,19,NULL,'fixed',800.00,300.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(20,20,NULL,'fixed',800.00,300.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(21,21,NULL,'fixed',8000.00,3000.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(22,22,NULL,'fixed',6000.00,2500.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(23,23,NULL,'fixed',5000.00,2000.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(24,24,NULL,'fixed',2500.00,1000.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(25,25,NULL,'fixed',1200.00,500.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(26,26,NULL,'fixed',800.00,300.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(27,27,NULL,'fixed',3500.00,1400.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(28,28,NULL,'fixed',5000.00,2000.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(29,29,NULL,'fixed',3000.00,1200.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(30,30,NULL,'fixed',2000.00,800.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL),
(31,31,NULL,'fixed',2500.00,1000.00,'INR','2026-12-10',NULL,1,'2026-12-11 11:12:49','2026-12-11 11:12:49',0.00,0.000,0.00,0.00,NULL,NULL,NULL,0,0,'customer',NULL,'fixed',0.00,NULL);
/*!40000 ALTER TABLE `service_pricing` ENABLE KEYS */;
DROP TABLE IF EXISTS `service_providers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `service_providers` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `website` varchar(255) DEFAULT NULL,
  `logo_path` varchar(255) DEFAULT NULL,
  `contact_email` varchar(180) DEFAULT NULL,
  `contact_phone` varchar(20) DEFAULT NULL,
  `terms` text DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `service_providers_slug_unique` (`slug`),
  KEY `service_providers_is_active_index` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `service_providers` DISABLE KEYS */;
/*!40000 ALTER TABLE `service_providers` ENABLE KEYS */;
DROP TABLE IF EXISTS `service_referral_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `service_referral_settings` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `service_id` bigint(20) unsigned NOT NULL,
  `product_id` bigint(20) unsigned DEFAULT NULL,
  `service_provider_id` bigint(20) unsigned DEFAULT NULL,
  `provider_name` varchar(255) NOT NULL,
  `provider_website` varchar(255) DEFAULT NULL,
  `common_url` varchar(1024) DEFAULT NULL,
  `partner_url_template` varchar(1024) DEFAULT NULL,
  `referral_code` varchar(120) DEFAULT NULL,
  `coupon_code` varchar(120) DEFAULT NULL,
  `affiliate_id` varchar(120) DEFAULT NULL,
  `campaign_id` varchar(120) DEFAULT NULL,
  `tracking_id` varchar(120) DEFAULT NULL,
  `link_type` varchar(40) NOT NULL DEFAULT 'common_url',
  `instructions` text DEFAULT NULL,
  `provider_terms` text DEFAULT NULL,
  `expiry_date` date DEFAULT NULL,
  `supports_conversion_api` tinyint(1) NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `service_referral_settings_service_id_foreign` (`service_id`),
  KEY `service_referral_settings_product_id_foreign` (`product_id`),
  KEY `service_referral_settings_service_provider_id_foreign` (`service_provider_id`),
  KEY `service_referral_settings_expiry_date_index` (`expiry_date`),
  KEY `service_referral_settings_is_active_index` (`is_active`),
  CONSTRAINT `service_referral_settings_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `service_referral_settings_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE,
  CONSTRAINT `service_referral_settings_service_provider_id_foreign` FOREIGN KEY (`service_provider_id`) REFERENCES `service_providers` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `service_referral_settings` DISABLE KEYS */;
/*!40000 ALTER TABLE `service_referral_settings` ENABLE KEYS */;
DROP TABLE IF EXISTS `service_types`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `service_types` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(60) NOT NULL,
  `label` varchar(120) NOT NULL,
  `description` text DEFAULT NULL,
  `icon` varchar(60) DEFAULT NULL,
  `supports_application_form` tinyint(1) NOT NULL DEFAULT 1,
  `supports_document_requirements` tinyint(1) NOT NULL DEFAULT 1,
  `supports_referral` tinyint(1) NOT NULL DEFAULT 0,
  `supports_lead_form` tinyint(1) NOT NULL DEFAULT 0,
  `supports_pricing` tinyint(1) NOT NULL DEFAULT 1,
  `supports_commission` tinyint(1) NOT NULL DEFAULT 1,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `is_system` tinyint(1) NOT NULL DEFAULT 0,
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `service_types_code_unique` (`code`),
  KEY `service_types_is_active_index` (`is_active`),
  KEY `service_types_sort_order_index` (`sort_order`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `service_types` DISABLE KEYS */;
INSERT INTO `service_types` VALUES
(1,'internal_application','Assisted Application',NULL,'ClipboardList',1,1,0,0,1,1,1,1,10,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(2,'direct_application','Direct Application',NULL,'FileCheck2',1,1,0,0,1,1,1,1,20,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(3,'external_referral','External Referral',NULL,'Link2',0,0,1,0,1,1,1,1,30,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(4,'free_information','Free Service',NULL,'FileText',0,1,0,0,1,1,1,1,40,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(5,'paid_service','Paid Service',NULL,'WalletCards',1,1,0,0,1,1,1,1,50,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(6,'lead_generation','Lead Generation',NULL,'UsersRound',0,0,0,1,1,1,1,1,60,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(7,'document_download','Document / Download',NULL,'FileStack',0,0,0,0,1,0,1,1,70,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(8,'enquiry_based','Enquiry-Based Service',NULL,'MessageSquare',0,0,0,1,1,1,1,1,80,'2026-12-11 11:12:49','2026-12-11 11:12:49'),
(9,'appointment_service','Consultation',NULL,'CalendarClock',0,0,0,0,1,1,1,1,90,'2026-12-11 11:12:49','2026-12-11 11:12:49');
/*!40000 ALTER TABLE `service_types` ENABLE KEYS */;
DROP TABLE IF EXISTS `service_visibility_rules`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `service_visibility_rules` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `service_id` bigint(20) unsigned NOT NULL,
  `product_id` bigint(20) unsigned DEFAULT NULL,
  `context` varchar(60) NOT NULL,
  `is_visible` tinyint(1) NOT NULL DEFAULT 1,
  `display_order` int(10) unsigned NOT NULL DEFAULT 0,
  `publish_on` date DEFAULT NULL,
  `expire_on` date DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `service_visibility_rule_unique` (`service_id`,`product_id`,`context`),
  KEY `service_visibility_rules_product_id_foreign` (`product_id`),
  KEY `service_visibility_rules_context_index` (`context`),
  CONSTRAINT `service_visibility_rules_product_id_foreign` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`) ON DELETE CASCADE,
  CONSTRAINT `service_visibility_rules_service_id_foreign` FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `service_visibility_rules` DISABLE KEYS */;
/*!40000 ALTER TABLE `service_visibility_rules` ENABLE KEYS */;
DROP TABLE IF EXISTS `services`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `services` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `service_category_id` bigint(20) unsigned NOT NULL,
  `name` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `eligibility` text DEFAULT NULL,
  `instructions` text DEFAULT NULL,
  `customer_price` decimal(14,2) NOT NULL DEFAULT 0.00,
  `partner_service_charge` decimal(14,2) NOT NULL DEFAULT 0.00,
  `default_duration_days` int(10) unsigned DEFAULT NULL,
  `is_loan_service` tinyint(1) NOT NULL DEFAULT 0,
  `is_visible` tinyint(1) NOT NULL DEFAULT 1,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `service_provider_id` bigint(20) unsigned DEFAULT NULL,
  `service_type` varchar(60) NOT NULL DEFAULT 'internal_application',
  `short_description` text DEFAULT NULL,
  `service_icon` varchar(60) DEFAULT NULL,
  `service_image` varchar(255) DEFAULT NULL,
  `terms_conditions` text DEFAULT NULL,
  `is_published` tinyint(1) NOT NULL DEFAULT 0,
  `show_customer_charge` tinyint(1) NOT NULL DEFAULT 1,
  `show_partner_charge` tinyint(1) NOT NULL DEFAULT 1,
  `show_partner_commission` tinyint(1) NOT NULL DEFAULT 1,
  `show_commission_percentage` tinyint(1) NOT NULL DEFAULT 1,
  `show_commission_basis` tinyint(1) NOT NULL DEFAULT 1,
  `show_provider_name` tinyint(1) NOT NULL DEFAULT 1,
  `show_referral_code` tinyint(1) NOT NULL DEFAULT 1,
  `show_promotional_price` tinyint(1) NOT NULL DEFAULT 1,
  `show_service_type` tinyint(1) NOT NULL DEFAULT 1,
  `show_tags` tinyint(1) NOT NULL DEFAULT 1,
  `customer_charge_label` varchar(80) NOT NULL DEFAULT 'Customer Charge',
  `partner_charge_label` varchar(80) NOT NULL DEFAULT 'Partner Charge',
  `partner_commission_label` varchar(80) NOT NULL DEFAULT 'Partner Commission',
  `commission_display_note` varchar(190) DEFAULT NULL,
  `commission_requires_verification` tinyint(1) NOT NULL DEFAULT 1,
  `published_at` timestamp NULL DEFAULT NULL,
  `service_code` varchar(60) DEFAULT NULL,
  `cta_label` varchar(80) DEFAULT NULL,
  `partner_instructions` text DEFAULT NULL,
  `customer_instructions` text DEFAULT NULL,
  `processing_info` text DEFAULT NULL,
  `important_notes` text DEFAULT NULL,
  `refund_policy` text DEFAULT NULL,
  `disclaimer` text DEFAULT NULL,
  `publish_on` date DEFAULT NULL,
  `expire_on` date DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `services_slug_unique` (`slug`),
  KEY `services_service_category_id_foreign` (`service_category_id`),
  KEY `services_is_loan_service_index` (`is_loan_service`),
  KEY `services_is_visible_index` (`is_visible`),
  KEY `services_is_active_index` (`is_active`),
  KEY `services_service_provider_id_foreign` (`service_provider_id`),
  KEY `services_service_type_index` (`service_type`),
  KEY `services_is_published_index` (`is_published`),
  KEY `services_published_at_index` (`published_at`),
  KEY `services_service_code_index` (`service_code`),
  CONSTRAINT `services_service_category_id_foreign` FOREIGN KEY (`service_category_id`) REFERENCES `service_categories` (`id`) ON DELETE CASCADE,
  CONSTRAINT `services_service_provider_id_foreign` FOREIGN KEY (`service_provider_id`) REFERENCES `service_providers` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=32 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `services` DISABLE KEYS */;
INSERT INTO `services` VALUES
(1,1,'Credit Report Assistance','credit-report-assistance','Credit Report Assistance assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',500.00,200.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(2,1,'CIBIL Score Consultation','cibil-score-consultation','CIBIL Score Consultation assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',300.00,100.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(3,1,'Credit Profile Correction Guidance','credit-profile-correction-guidance','Credit Profile Correction Guidance assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',1200.00,400.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(4,1,'DPD Rectification Guidance','dpd-rectification-guidance','DPD Rectification Guidance assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',2500.00,900.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(5,1,'Dispute Assistance','dispute-assistance','Dispute Assistance assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',3000.00,1100.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(6,1,'Written-Off Account Assistance','written-off-account-assistance','Written-Off Account Assistance assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',3500.00,1300.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(7,2,'Personal Loan','personal-loan','Personal Loan assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',1500.00,500.00,NULL,1,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(8,2,'Business Loan','business-loan','Business Loan assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',2000.00,700.00,NULL,1,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(9,2,'Home Loan','home-loan','Home Loan assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',5000.00,1500.00,NULL,1,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(10,2,'Car Loan','car-loan','Car Loan assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',2500.00,800.00,NULL,1,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(11,2,'Used Car Loan','used-car-loan','Used Car Loan assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',2500.00,800.00,NULL,1,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(12,2,'Agriculture Loan','agriculture-loan','Agriculture Loan assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',1500.00,500.00,NULL,1,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(13,2,'PMEGP Loan','pmegp-loan','PMEGP Loan assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',2000.00,700.00,NULL,1,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(14,2,'Other Loan Products','other-loan-products','Other Loan Products assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',1000.00,350.00,NULL,1,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(15,3,'ITR Filing','itr-filing','ITR Filing assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',800.00,300.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(16,3,'Tax Consultation','tax-consultation','Tax Consultation assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',1000.00,400.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(17,4,'GST Registration','gst-registration','GST Registration assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',1500.00,500.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(18,4,'GST Returns','gst-returns','GST Returns assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',1200.00,450.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(19,4,'GST Amendment','gst-amendment','GST Amendment assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',800.00,300.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(20,4,'GST Cancellation','gst-cancellation','GST Cancellation assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',800.00,300.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(21,5,'Private Limited Company','private-limited-company','Private Limited Company assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',8000.00,3000.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(22,5,'OPC Registration','opc-registration','OPC Registration assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',6000.00,2500.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(23,5,'LLP Registration','llp-registration','LLP Registration assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',5000.00,2000.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(24,5,'Partnership Firm Registration','partnership-firm-registration','Partnership Firm Registration assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',2500.00,1000.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(25,5,'Proprietorship Registration','proprietorship-registration','Proprietorship Registration assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',1200.00,500.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(26,5,'MSME / Udyam Registration','msme-udyam-registration','MSME / Udyam Registration assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',800.00,300.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(27,6,'Project Report','project-report','Project Report assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',3500.00,1400.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(28,6,'Detailed Project Report (DPR)','detailed-project-report-dpr','Detailed Project Report (DPR) assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',5000.00,2000.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(29,6,'Business Plan','business-plan','Business Plan assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',3000.00,1200.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(30,6,'Loan Documentation','loan-documentation','Loan Documentation assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',2000.00,800.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),
(31,6,'CMA Reports','cma-reports','CMA Reports assistance delivered through the SetuServe partner network.','Applicant must be 18 years or older with valid identity and address proof.','Submit accurate details and upload legible supporting documents.',2500.00,1000.00,NULL,0,1,1,0,'2026-12-11 11:12:49','2026-12-11 11:12:49',NULL,'internal_application',NULL,NULL,NULL,NULL,1,1,1,1,1,1,1,1,1,1,1,'Customer Charge','Partner Charge','Partner Commission',NULL,1,'2026-12-08 11:12:49',NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL);
/*!40000 ALTER TABLE `services` ENABLE KEYS */;
DROP TABLE IF EXISTS `sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `sessions` (
  `id` varchar(255) NOT NULL,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` text DEFAULT NULL,
  `payload` longtext NOT NULL,
  `last_activity` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `sessions_user_id_index` (`user_id`),
  KEY `sessions_last_activity_index` (`last_activity`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `sessions` DISABLE KEYS */;
/*!40000 ALTER TABLE `sessions` ENABLE KEYS */;
DROP TABLE IF EXISTS `status_transitions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `status_transitions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `from_status_id` bigint(20) unsigned NOT NULL,
  `to_status_id` bigint(20) unsigned NOT NULL,
  `allowed_roles` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`allowed_roles`)),
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `status_transitions_from_status_id_foreign` (`from_status_id`),
  KEY `status_transitions_to_status_id_foreign` (`to_status_id`),
  CONSTRAINT `status_transitions_from_status_id_foreign` FOREIGN KEY (`from_status_id`) REFERENCES `application_statuses` (`id`) ON DELETE CASCADE,
  CONSTRAINT `status_transitions_to_status_id_foreign` FOREIGN KEY (`to_status_id`) REFERENCES `application_statuses` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=30 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `status_transitions` DISABLE KEYS */;
INSERT INTO `status_transitions` VALUES
(1,1,2,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(2,1,3,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(3,1,11,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(4,1,12,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(5,2,3,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(6,2,4,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(7,2,11,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(8,3,4,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(9,3,5,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(10,3,6,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(11,3,10,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(12,3,11,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(13,4,5,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(14,4,12,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(15,5,6,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(16,5,10,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(17,5,4,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(18,6,7,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(19,6,8,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(20,6,11,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(21,7,8,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(22,7,9,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(23,7,11,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(24,8,9,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(25,8,7,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(26,11,3,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(27,11,7,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(28,11,12,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(29,11,10,NULL,1,'2026-12-11 11:12:50','2026-12-11 11:12:50');
/*!40000 ALTER TABLE `status_transitions` ENABLE KEYS */;
DROP TABLE IF EXISTS `support_messages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `support_messages` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `support_ticket_id` bigint(20) unsigned NOT NULL,
  `created_by` bigint(20) unsigned DEFAULT NULL,
  `body` text NOT NULL,
  `attachment_path` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `support_messages_support_ticket_id_foreign` (`support_ticket_id`),
  KEY `support_messages_created_by_foreign` (`created_by`),
  CONSTRAINT `support_messages_created_by_foreign` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `support_messages_support_ticket_id_foreign` FOREIGN KEY (`support_ticket_id`) REFERENCES `support_tickets` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `support_messages` DISABLE KEYS */;
/*!40000 ALTER TABLE `support_messages` ENABLE KEYS */;
DROP TABLE IF EXISTS `support_tickets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `support_tickets` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `ticket_no` varchar(255) NOT NULL,
  `created_by` bigint(20) unsigned DEFAULT NULL,
  `requester_type` varchar(40) NOT NULL DEFAULT 'partner',
  `category` varchar(60) NOT NULL,
  `subject` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `priority` varchar(30) NOT NULL DEFAULT 'normal',
  `status` varchar(40) NOT NULL DEFAULT 'OPEN',
  `assigned_to` bigint(20) unsigned DEFAULT NULL,
  `closed_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `support_tickets_ticket_no_unique` (`ticket_no`),
  KEY `support_tickets_created_by_foreign` (`created_by`),
  KEY `support_tickets_assigned_to_foreign` (`assigned_to`),
  KEY `support_tickets_category_index` (`category`),
  KEY `support_tickets_priority_index` (`priority`),
  KEY `support_tickets_status_index` (`status`),
  CONSTRAINT `support_tickets_assigned_to_foreign` FOREIGN KEY (`assigned_to`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `support_tickets_created_by_foreign` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `support_tickets` DISABLE KEYS */;
/*!40000 ALTER TABLE `support_tickets` ENABLE KEYS */;
DROP TABLE IF EXISTS `system_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `system_settings` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `group` varchar(60) NOT NULL,
  `key` varchar(255) NOT NULL,
  `value` text DEFAULT NULL,
  `type` varchar(30) NOT NULL DEFAULT 'string',
  `is_secret` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `system_settings_key_unique` (`key`),
  KEY `system_settings_group_index` (`group`)
) ENGINE=InnoDB AUTO_INCREMENT=38 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `system_settings` DISABLE KEYS */;
INSERT INTO `system_settings` VALUES
(1,'general','platform_name','SetuServe','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(2,'general','company_name','ScoreCare Solutions OPC Private Limited','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(3,'general','support_email','support@setuserve.in','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(4,'general','support_phone','+91 00000 00000','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(5,'general','support_address','India','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(6,'general','default_currency','INR','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(7,'application','application_id_prefix','SS-APP','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(8,'application','partner_id_prefix','SS-PTR','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(9,'application','customer_id_prefix','SS-CUS','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(10,'application','commission_id_prefix','SS-CMN','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(11,'wallet','minimum_recharge','100','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(12,'wallet','maximum_recharge','500000','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(13,'wallet','minimum_payout','500','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(14,'wallet','currency','INR','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(15,'commission','loan_basis','verified_actual_disbursement','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(16,'commission','service_basis','paid_service_charge','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(17,'commission','default_approval_required','true','boolean',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(18,'payment','gateway','razorpay','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(19,'payment','razorpay_key_id','','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(20,'payment','razorpay_key_secret','','string',1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(21,'payment','webhook_secret','','string',1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(22,'sms','provider','none','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(23,'sms','api_key','','string',1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(24,'sms','sender_id','SETUSRV','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(25,'email','driver','log','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(26,'email','from_address','support@setuserve.in','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(27,'whatsapp','enabled','false','boolean',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(28,'whatsapp','phone_number_id','','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(29,'whatsapp','provider_endpoint','','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(30,'whatsapp','provider_token','','string',1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(31,'whatsapp','sender','','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(32,'ai','ai.enabled','false','boolean',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(33,'ai','ai.openrouter_api_key','','string',1,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(34,'ai','ai.openrouter_model','openai/gpt-4o-mini','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(35,'ai','ai.openrouter_base_url','https://openrouter.ai/api/v1','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(36,'ai','ai.site_url','','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50'),
(37,'ai','ai.app_name','SetuServe','string',0,'2026-12-11 11:12:50','2026-12-11 11:12:50');
/*!40000 ALTER TABLE `system_settings` ENABLE KEYS */;
DROP TABLE IF EXISTS `user_permissions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_permissions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint(20) unsigned NOT NULL,
  `permission_id` bigint(20) unsigned NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `user_permissions_user_id_permission_id_unique` (`user_id`,`permission_id`),
  KEY `user_permissions_permission_id_foreign` (`permission_id`),
  CONSTRAINT `user_permissions_permission_id_foreign` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `user_permissions_user_id_foreign` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `user_permissions` DISABLE KEYS */;
/*!40000 ALTER TABLE `user_permissions` ENABLE KEYS */;
DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `uid` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `mobile` varchar(20) DEFAULT NULL,
  `email_verified_at` timestamp NULL DEFAULT NULL,
  `password` varchar(255) NOT NULL,
  `status` enum('active','inactive','suspended','pending') NOT NULL DEFAULT 'pending',
  `role_id` bigint(20) unsigned DEFAULT NULL,
  `state` varchar(80) DEFAULT NULL,
  `district` varchar(80) DEFAULT NULL,
  `avatar_path` varchar(255) DEFAULT NULL,
  `last_login_at` timestamp NULL DEFAULT NULL,
  `remember_token` varchar(100) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_uid_unique` (`uid`),
  UNIQUE KEY `users_email_unique` (`email`),
  KEY `users_role_id_foreign` (`role_id`),
  KEY `users_mobile_index` (`mobile`),
  KEY `users_status_index` (`status`),
  KEY `users_state_index` (`state`),
  KEY `users_district_index` (`district`),
  CONSTRAINT `users_role_id_foreign` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `users` DISABLE KEYS */;
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
DROP TABLE IF EXISTS `wallet_transactions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `wallet_transactions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `wallet_id` bigint(20) unsigned NOT NULL,
  `transaction_no` varchar(255) NOT NULL,
  `direction` enum('credit','debit') NOT NULL,
  `type` varchar(40) NOT NULL,
  `amount` decimal(16,2) NOT NULL,
  `balance_after` decimal(16,2) NOT NULL,
  `reference_type` varchar(40) DEFAULT NULL,
  `reference_id` bigint(20) unsigned DEFAULT NULL,
  `description` text DEFAULT NULL,
  `status` varchar(30) NOT NULL DEFAULT 'completed',
  `created_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `wallet_transactions_transaction_no_unique` (`transaction_no`),
  KEY `wallet_transactions_wallet_id_foreign` (`wallet_id`),
  KEY `wallet_transactions_created_by_foreign` (`created_by`),
  KEY `wallet_transactions_direction_index` (`direction`),
  KEY `wallet_transactions_type_index` (`type`),
  KEY `wallet_transactions_status_index` (`status`),
  CONSTRAINT `wallet_transactions_created_by_foreign` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `wallet_transactions_wallet_id_foreign` FOREIGN KEY (`wallet_id`) REFERENCES `wallets` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `wallet_transactions` DISABLE KEYS */;
/*!40000 ALTER TABLE `wallet_transactions` ENABLE KEYS */;
DROP TABLE IF EXISTS `wallets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `wallets` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `owner_type` varchar(40) NOT NULL,
  `owner_id` bigint(20) unsigned NOT NULL,
  `wallet_type` varchar(30) NOT NULL DEFAULT 'main',
  `balance` decimal(16,2) NOT NULL DEFAULT 0.00,
  `total_recharged` decimal(16,2) NOT NULL DEFAULT 0.00,
  `total_deducted` decimal(16,2) NOT NULL DEFAULT 0.00,
  `total_credited_commission` decimal(16,2) NOT NULL DEFAULT 0.00,
  `total_paid` decimal(16,2) NOT NULL DEFAULT 0.00,
  `status` varchar(30) NOT NULL DEFAULT 'active',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `wallets_owner_unique` (`owner_type`,`owner_id`,`wallet_type`),
  KEY `wallets_owner_type_index` (`owner_type`),
  KEY `wallets_owner_id_index` (`owner_id`),
  KEY `wallets_wallet_type_index` (`wallet_type`),
  KEY `wallets_status_index` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `wallets` DISABLE KEYS */;
/*!40000 ALTER TABLE `wallets` ENABLE KEYS */;
DROP TABLE IF EXISTS `website_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8mb4 */;
CREATE TABLE `website_settings` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `group` varchar(60) NOT NULL,
  `key` varchar(255) NOT NULL,
  `value` text DEFAULT NULL,
  `type` varchar(30) NOT NULL DEFAULT 'string',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `website_settings_key_unique` (`key`),
  KEY `website_settings_group_index` (`group`)
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

/*!40000 ALTER TABLE `website_settings` DISABLE KEYS */;
INSERT INTO `website_settings` VALUES
(1,'site','site.name','SetuServe','string','2026-12-11 11:12:50','2026-12-11 11:12:50'),
(2,'site','site.tagline','Connecting Services. Empowering Businesses.','string','2026-12-11 11:12:50','2026-12-11 11:12:50'),
(3,'site','site.company','ScoreCare Solutions OPC Private Limited','string','2026-12-11 11:12:50','2026-12-11 11:12:50'),
(4,'contact','contact.email','support@setuserve.in','string','2026-12-11 11:12:50','2026-12-11 11:12:50'),
(5,'contact','contact.phone','+91 00000 00000','string','2026-12-11 11:12:50','2026-12-11 11:12:50'),
(6,'contact','contact.address','India','json','2026-12-11 11:12:50','2026-12-11 11:12:50'),
(7,'hero','hero.headline','One platform for every digital service your customers need','string','2026-12-11 11:12:50','2026-12-11 11:12:50'),
(8,'hero','hero.subheadline','Join a PAN-India partner network and deliver credit, loan, tax, GST and registration services with a full digital workflow.','string','2026-12-11 11:12:50','2026-12-11 11:12:50'),
(9,'faq','faqs','[{\"question\":\"How do I become a SetuServe partner?\",\"answer\":\"Register as a partner, submit your centre details and KYC documents, and our team will review and activate your Partner ID.\"},{\"question\":\"How is my commission calculated?\",\"answer\":\"Loan commission is calculated on the verified amount actually disbursed. For other services it is calculated on the service charge you paid once the application is completed.\"},{\"question\":\"Do I need to keep money in my wallet?\",\"answer\":\"Yes. The partner service charge for each application is deducted from your prepaid Main Wallet. You can recharge by UPI, card or net banking.\"},{\"question\":\"How do customers track their application?\",\"answer\":\"Customers enter their application ID and registered mobile number on the Track Service page to see the current status and pending requirements.\"}]','json','2026-12-11 11:12:50','2026-12-11 11:12:50'),
(10,'testimonials','testimonials','[{\"quote\":\"The application flow is clear and my centre can submit a case in minutes.\",\"name\":\"Partner Operations Lead\",\"designation\":\"Banking Point Owner\",\"city\":\"Nagpur\"}]','json','2026-12-11 11:12:50','2026-12-11 11:12:50');
/*!40000 ALTER TABLE `website_settings` ENABLE KEYS */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

