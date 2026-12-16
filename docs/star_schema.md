# Star Schema Data Warehouse (`ecommerce_star_dw`)

## Architecture & Grain
- **Fact Table Grain**: One row in `fact_sales` represents **one completed and paid order line item** (`source_order_item_id`, enforced `UNIQUE` to guarantee ETL idempotency).
- **Design Pattern**: **Denormalized single-tier dimensions**. Every dimension table connects directly to `fact_sales` via foreign keys, minimizing join depth for analytical queries.

## Mermaid ER Diagram

```mermaid
erDiagram
    DIM_DATE ||--o{ FACT_SALES : "date_key"
    DIM_PRODUCT ||--o{ FACT_SALES : "product_key"
    DIM_CUSTOMER ||--o{ FACT_SALES : "customer_key"
    DIM_LOCATION ||--o{ FACT_SALES : "location_key"
    DIM_PAYMENT ||--o{ FACT_SALES : "payment_key"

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
        timestamp created_at
        timestamp updated_at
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
        varchar category_name "Denormalized"
        varchar brand_name "Denormalized"
        decimal current_price "DECIMAL(12,2)"
    }

    DIM_CUSTOMER {
        int customer_key PK
        int source_user_id UK
        varchar full_name
        varchar email
    }

    DIM_LOCATION {
        int location_key PK
        varchar city "Denormalized"
        varchar province "Denormalized"
        varchar region "Denormalized"
    }

    DIM_PAYMENT {
        int payment_key PK
        varchar payment_method UK
        varchar payment_category
    }
```

## Star Schema vs. Snowflake Schema Differences
| Aspect | Star Schema (`ecommerce_star_dw`) | Snowflake Schema (`ecommerce_snowflake_dw`) |
| :--- | :--- | :--- |
| **Dimension Normalization** | Denormalized (`dim_product` embeds category & brand; `dim_location` embeds city, province, region). | Normalized into sub-dimensions (`dim_category`, `dim_brand`, `dim_city`, `dim_province`, `dim_region`). |
| **Query Complexity** | Fewer SQL `JOIN`s (1 hop from `fact_sales`). | Deeper SQL `JOIN` chains (up to 4 hops for location region). |
| **Storage Redundancy** | Repeats category/brand/province/region strings across rows. | Eliminates repeated hierarchy attributes via foreign keys. |
| **ETL Load Order** | Flat dimension upserts can run in any order before `fact_sales`. | Parent dimensions must load strictly before dependent child dimensions. |
| **Analytical Results** | Identical sales totals, quantities, and aggregations. | Identical sales totals, quantities, and aggregations. |

## Equivalent Analytical SQL Queries (Star Schema)

### 1. Monthly Sales
```sql
SELECT
  dd.year_number,
  dd.month_number,
  dd.month_name,
  SUM(fs.quantity) AS total_quantity,
  CAST(SUM(fs.total_sales) AS DECIMAL(12,2)) AS total_sales
FROM ecommerce_star_dw.fact_sales fs
INNER JOIN ecommerce_star_dw.dim_date dd ON fs.date_key = dd.date_key
GROUP BY dd.year_number, dd.month_number, dd.month_name
ORDER BY dd.year_number ASC, dd.month_number ASC;
```

### 2. Sales by Category
```sql
SELECT
  dp.category_name,
  SUM(fs.quantity) AS total_quantity,
  CAST(SUM(fs.total_sales) AS DECIMAL(12,2)) AS total_sales
FROM ecommerce_star_dw.fact_sales fs
INNER JOIN ecommerce_star_dw.dim_product dp ON fs.product_key = dp.product_key
GROUP BY dp.category_name
ORDER BY total_sales DESC, dp.category_name ASC;
```

### 3. Sales by Location
```sql
SELECT
  dl.city,
  dl.province,
  dl.region,
  SUM(fs.quantity) AS total_quantity,
  CAST(SUM(fs.total_sales) AS DECIMAL(12,2)) AS total_sales
FROM ecommerce_star_dw.fact_sales fs
INNER JOIN ecommerce_star_dw.dim_location dl ON fs.location_key = dl.location_key
GROUP BY dl.city, dl.province, dl.region
ORDER BY total_sales DESC, dl.city ASC;
```
