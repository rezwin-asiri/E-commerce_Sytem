# Snowflake Schema Data Warehouse (`ecommerce_snowflake_dw`)

## Architecture & Grain
- **Fact Table Grain**: One row in `fact_sales` represents **one completed and paid order line item** (`source_order_item_id`, enforced `UNIQUE`), identical to `ecommerce_star_dw.fact_sales`.
- **Design Pattern**: **Normalized hierarchical dimensions**. Product attributes branch into `dim_category` and `dim_brand`, while location attributes branch into `dim_city` -> `dim_province` -> `dim_region` to eliminate string duplication.

## Mermaid ER Diagram

```mermaid
erDiagram
    DIM_DATE ||--o{ FACT_SALES : "date_key"
    DIM_PRODUCT ||--o{ FACT_SALES : "product_key"
    DIM_CUSTOMER ||--o{ FACT_SALES : "customer_key"
    DIM_LOCATION ||--o{ FACT_SALES : "location_key"
    DIM_PAYMENT ||--o{ FACT_SALES : "payment_key"

    DIM_CATEGORY ||--o{ DIM_PRODUCT : "category_key"
    DIM_BRAND ||--o{ DIM_PRODUCT : "brand_key"
    DIM_CITY ||--o| DIM_LOCATION : "city_key"
    DIM_PROVINCE ||--o{ DIM_CITY : "province_key"
    DIM_REGION ||--o{ DIM_PROVINCE : "region_key"

    FACT_SALES {
        bigint sales_key PK
        int source_order_item_id UK
        int date_key FK
        int product_key FK
        int customer_key FK
        int location_key FK
        int payment_key FK
        int quantity
        decimal unit_price "DECIMAL(12,2)"
        decimal discount_amount "DECIMAL(12,2)"
        decimal total_sales "DECIMAL(12,2)"
    }

    DIM_DATE {
        int date_key PK "YYYYMMDD"
        date full_date UK
        tinyint day_of_month
        varchar day_name
        tinyint month_number
        varchar month_name
        tinyint quarter
        smallint year_number
        tinyint is_weekend
    }

    DIM_PRODUCT {
        int product_key PK
        int source_product_id UK
        varchar sku
        varchar product_name
        int category_key FK
        int brand_key FK
        decimal current_price "DECIMAL(12,2)"
    }

    DIM_CATEGORY {
        int category_key PK
        varchar category_name UK
    }

    DIM_BRAND {
        int brand_key PK
        varchar brand_name UK
    }

    DIM_CUSTOMER {
        int customer_key PK
        int source_user_id UK
        varchar full_name
        varchar email
    }

    DIM_LOCATION {
        int location_key PK
        int city_key FK UK
    }

    DIM_CITY {
        int city_key PK
        varchar city_name
        int province_key FK
    }

    DIM_PROVINCE {
        int province_key PK
        varchar province_name
        int region_key FK
    }

    DIM_REGION {
        int region_key PK
        varchar region_name UK
    }

    DIM_PAYMENT {
        int payment_key PK
        varchar payment_method UK
        varchar payment_category
    }
```

## Equivalent Analytical SQL Queries (Snowflake Schema)

### 1. Monthly Sales
```sql
SELECT
  dd.year_number,
  dd.month_number,
  dd.month_name,
  SUM(fs.quantity) AS total_quantity,
  CAST(SUM(fs.total_sales) AS DECIMAL(12,2)) AS total_sales
FROM ecommerce_snowflake_dw.fact_sales fs
INNER JOIN ecommerce_snowflake_dw.dim_date dd ON fs.date_key = dd.date_key
GROUP BY dd.year_number, dd.month_number, dd.month_name
ORDER BY dd.year_number ASC, dd.month_number ASC;
```

### 2. Sales by Category
```sql
SELECT
  dc.category_name,
  SUM(fs.quantity) AS total_quantity,
  CAST(SUM(fs.total_sales) AS DECIMAL(12,2)) AS total_sales
FROM ecommerce_snowflake_dw.fact_sales fs
INNER JOIN ecommerce_snowflake_dw.dim_product dp ON fs.product_key = dp.product_key
INNER JOIN ecommerce_snowflake_dw.dim_category dc ON dp.category_key = dc.category_key
GROUP BY dc.category_name
ORDER BY total_sales DESC, dc.category_name ASC;
```

### 3. Sales by Location
```sql
SELECT
  dci.city_name AS city,
  dpr.province_name AS province,
  dr.region_name AS region,
  SUM(fs.quantity) AS total_quantity,
  CAST(SUM(fs.total_sales) AS DECIMAL(12,2)) AS total_sales
FROM ecommerce_snowflake_dw.fact_sales fs
INNER JOIN ecommerce_snowflake_dw.dim_location dl ON fs.location_key = dl.location_key
INNER JOIN ecommerce_snowflake_dw.dim_city dci ON dl.city_key = dci.city_key
INNER JOIN ecommerce_snowflake_dw.dim_province dpr ON dci.province_key = dpr.province_key
INNER JOIN ecommerce_snowflake_dw.dim_region dr ON dpr.region_key = dr.region_key
GROUP BY dci.city_name, dpr.province_name, dr.region_name
ORDER BY total_sales DESC, dci.city_name ASC;
```
