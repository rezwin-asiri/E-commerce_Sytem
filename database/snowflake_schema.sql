-- Snowflake Schema Data Warehouse: ecommerce_snowflake_dw
-- Grain: One row per completed and paid order item

CREATE DATABASE IF NOT EXISTS `ecommerce_snowflake_dw`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `ecommerce_snowflake_dw`;

CREATE TABLE IF NOT EXISTS `dim_date` (
  `date_key` INT NOT NULL,
  `full_date` DATE NOT NULL,
  `day_of_month` TINYINT UNSIGNED NOT NULL,
  `day_name` VARCHAR(15) NOT NULL,
  `month_number` TINYINT UNSIGNED NOT NULL,
  `month_name` VARCHAR(15) NOT NULL,
  `quarter` TINYINT UNSIGNED NOT NULL,
  `year_number` SMALLINT UNSIGNED NOT NULL,
  `is_weekend` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`date_key`),
  UNIQUE KEY `uq_snow_dim_date_full` (`full_date`),
  KEY `idx_snow_dim_date_ym` (`year_number`, `month_number`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dim_category` (
  `category_key` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category_name` VARCHAR(100) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`category_key`),
  UNIQUE KEY `uq_snow_dim_category_name` (`category_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dim_brand` (
  `brand_key` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `brand_name` VARCHAR(100) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`brand_key`),
  UNIQUE KEY `uq_snow_dim_brand_name` (`brand_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dim_product` (
  `product_key` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `source_product_id` INT UNSIGNED NOT NULL,
  `sku` VARCHAR(64) NOT NULL,
  `product_name` VARCHAR(200) NOT NULL,
  `category_key` INT UNSIGNED NOT NULL,
  `brand_key` INT UNSIGNED NOT NULL,
  `current_price` DECIMAL(12,2) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`product_key`),
  UNIQUE KEY `uq_snow_dim_product_source` (`source_product_id`),
  KEY `idx_snow_dim_product_category` (`category_key`),
  KEY `idx_snow_dim_product_brand` (`brand_key`),
  CONSTRAINT `fk_snow_dim_product_category`
    FOREIGN KEY (`category_key`) REFERENCES `dim_category` (`category_key`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_snow_dim_product_brand`
    FOREIGN KEY (`brand_key`) REFERENCES `dim_brand` (`brand_key`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dim_customer` (
  `customer_key` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `source_user_id` INT UNSIGNED NOT NULL,
  `full_name` VARCHAR(200) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`customer_key`),
  UNIQUE KEY `uq_snow_dim_customer_source` (`source_user_id`),
  KEY `idx_snow_dim_customer_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dim_region` (
  `region_key` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `region_name` VARCHAR(120) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`region_key`),
  UNIQUE KEY `uq_snow_dim_region_name` (`region_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dim_province` (
  `province_key` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `province_name` VARCHAR(120) NOT NULL,
  `region_key` INT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`province_key`),
  UNIQUE KEY `uq_snow_dim_province` (`province_name`, `region_key`),
  KEY `idx_snow_dim_province_region` (`region_key`),
  CONSTRAINT `fk_snow_dim_province_region`
    FOREIGN KEY (`region_key`) REFERENCES `dim_region` (`region_key`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dim_city` (
  `city_key` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `city_name` VARCHAR(120) NOT NULL,
  `province_key` INT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`city_key`),
  UNIQUE KEY `uq_snow_dim_city` (`city_name`, `province_key`),
  KEY `idx_snow_dim_city_province` (`province_key`),
  CONSTRAINT `fk_snow_dim_city_province`
    FOREIGN KEY (`province_key`) REFERENCES `dim_province` (`province_key`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dim_location` (
  `location_key` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `city_key` INT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`location_key`),
  UNIQUE KEY `uq_snow_dim_location_city` (`city_key`),
  CONSTRAINT `fk_snow_dim_location_city`
    FOREIGN KEY (`city_key`) REFERENCES `dim_city` (`city_key`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `dim_payment` (
  `payment_key` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `payment_method` VARCHAR(50) NOT NULL,
  `payment_category` VARCHAR(50) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`payment_key`),
  UNIQUE KEY `uq_snow_dim_payment_method` (`payment_method`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `fact_sales` (
  `sales_key` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `source_order_item_id` INT UNSIGNED NOT NULL,
  `date_key` INT NOT NULL,
  `product_key` INT UNSIGNED NOT NULL,
  `customer_key` INT UNSIGNED NOT NULL,
  `location_key` INT UNSIGNED NOT NULL,
  `payment_key` INT UNSIGNED NOT NULL,
  `quantity` INT UNSIGNED NOT NULL,
  `unit_price` DECIMAL(12,2) NOT NULL,
  `discount_amount` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total_sales` DECIMAL(12,2) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`sales_key`),
  UNIQUE KEY `uq_snow_fact_sales_source_item` (`source_order_item_id`),
  KEY `idx_snow_fact_date` (`date_key`),
  KEY `idx_snow_fact_product` (`product_key`),
  KEY `idx_snow_fact_customer` (`customer_key`),
  KEY `idx_snow_fact_location` (`location_key`),
  KEY `idx_snow_fact_payment` (`payment_key`),
  CONSTRAINT `fk_snow_fact_date`
    FOREIGN KEY (`date_key`) REFERENCES `dim_date` (`date_key`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_snow_fact_product`
    FOREIGN KEY (`product_key`) REFERENCES `dim_product` (`product_key`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_snow_fact_customer`
    FOREIGN KEY (`customer_key`) REFERENCES `dim_customer` (`customer_key`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_snow_fact_location`
    FOREIGN KEY (`location_key`) REFERENCES `dim_location` (`location_key`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_snow_fact_payment`
    FOREIGN KEY (`payment_key`) REFERENCES `dim_payment` (`payment_key`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
