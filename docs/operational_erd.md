# Operational Database Entity-Relationship Diagram (`ecommerce_db`)

## Overview
The operational database (`ecommerce_db`) is normalized in **Third Normal Form (3NF)** using InnoDB and `utf8mb4` encoding to support high-integrity OLTP transactions: customer registration, product/category/brand catalogs, persistent shopping carts, atomic order checkout with inventory locking (`SELECT ... FOR UPDATE`), and simulated payment records.

Historical integrity is preserved by storing:
- **Historical unit prices and product/category/brand snapshots** in `order_items`
- **Historical shipping address snapshots** in `orders`

## Mermaid ER Diagram

```mermaid
erDiagram
    USERS ||--o{ ADDRESSES : "has many"
    USERS ||--o| CARTS : "owns one"
    USERS ||--o{ ORDERS : "places"
    USERS ||--o{ PAYMENTS : "initiates"
    CATEGORIES ||--o{ PRODUCTS : "classifies"
    BRANDS ||--o{ PRODUCTS : "manufactures"
    CARTS ||--o{ CART_ITEMS : "contains"
    PRODUCTS ||--o{ CART_ITEMS : "referenced in"
    ADDRESSES ||--o{ ORDERS : "referenced by"
    ORDERS ||--|{ ORDER_ITEMS : "includes"
    PRODUCTS ||--o{ ORDER_ITEMS : "sold as"
    ORDERS ||--o{ PAYMENTS : "settled via"

    USERS {
        int id PK
        varchar first_name
        varchar last_name
        varchar email UK
        varchar password_hash
        varchar phone
        enum role "customer | admin"
        tinyint is_active
        timestamp created_at
        timestamp updated_at
    }

    CATEGORIES {
        int id PK
        varchar name UK
        varchar slug UK
        text description
        tinyint is_active
        timestamp created_at
        timestamp updated_at
    }

    BRANDS {
        int id PK
        varchar name UK
        varchar slug UK
        text description
        tinyint is_active
        timestamp created_at
        timestamp updated_at
    }

    PRODUCTS {
        int id PK
        int category_id FK
        int brand_id FK
        varchar sku UK
        varchar name
        text description
        decimal price "DECIMAL(12,2)"
        int stock_quantity
        tinyint is_active
        timestamp created_at
        timestamp updated_at
    }

    ADDRESSES {
        int id PK
        int user_id FK
        varchar recipient_name
        varchar phone
        varchar street_address
        varchar barangay
        varchar city
        varchar province
        varchar region
        varchar postal_code
        tinyint is_default
        timestamp created_at
        timestamp updated_at
    }

    CARTS {
        int id PK
        int user_id FK UK
        timestamp created_at
        timestamp updated_at
    }

    CART_ITEMS {
        int id PK
        int cart_id FK
        int product_id FK
        int quantity
        timestamp created_at
        timestamp updated_at
    }

    ORDERS {
        int id PK
        varchar order_reference UK
        int user_id FK
        int address_id FK "NULLABLE"
        varchar shipping_recipient_name
        varchar shipping_phone
        varchar shipping_street
        varchar shipping_barangay
        varchar shipping_city
        varchar shipping_province
        varchar shipping_region
        varchar shipping_postal_code
        enum status "pending | processing | shipped | completed | cancelled"
        decimal subtotal_amount "DECIMAL(12,2)"
        decimal discount_amount "DECIMAL(12,2)"
        decimal total_amount "DECIMAL(12,2)"
        tinyint stock_restored
        timestamp placed_at
        timestamp created_at
        timestamp updated_at
    }

    ORDER_ITEMS {
        int id PK
        int order_id FK
        int product_id FK
        varchar product_name_snapshot
        varchar category_name_snapshot
        varchar brand_name_snapshot
        int quantity
        decimal unit_price "DECIMAL(12,2)"
        decimal discount_amount "DECIMAL(12,2)"
        decimal line_total "DECIMAL(12,2)"
        timestamp created_at
        timestamp updated_at
    }

    PAYMENTS {
        int id PK
        int order_id FK
        int user_id FK
        varchar payment_reference UK
        enum payment_method "Cash on Delivery | GCash | Bank Transfer"
        enum payment_status "pending | paid | failed | refunded"
        decimal amount "DECIMAL(12,2)"
        tinyint is_simulated
        timestamp paid_at
        timestamp created_at
        timestamp updated_at
    }
```

## Key Operational Constraints
1. **Unique Cart Product Constraint (`uq_cart_items_cart_product`)**: Prevents duplicate product rows inside the same cart `(cart_id, product_id)`.
2. **Stock Safety & Concurrency**: Checkout locks each product row with `SELECT ... FOR UPDATE`, deducts inventory atomically, and marks `stock_restored = 1` upon cancellation so repeated cancellations cannot restore stock multiple times.
3. **Soft Deletion**: `products` and `categories` use `is_active = 0` so historical `order_items` foreign keys remain intact.
