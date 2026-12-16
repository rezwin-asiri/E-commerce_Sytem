# E-Commerce Backend REST API with Star Schema & Snowflake Schema Data Warehouses

## Project Description
A production-structured, backend-only E-Commerce RESTful API built with **Node.js (CommonJS)**, **Express.js**, and **MySQL 8.0**. Alongside the normalized **OLTP operational database** (`ecommerce_db`), the system implements an idempotent **ETL pipeline** that populates two parallel analytical data warehouses—a **Star Schema** (`ecommerce_star_dw`) and a **Snowflake Schema** (`ecommerce_snowflake_dw`)—to demonstrate their structural trade-offs while guaranteeing equivalent analytical results.

## System Objectives
- Provide a secure, transactional REST API for customer accounts, product/category management, inventory tracking, shopping carts, orders, and simulated payments.
- Prevent overselling and race conditions using MySQL transactions and `SELECT ... FOR UPDATE` row-level locking.
- Preserve historical product prices, product/category/brand names, and shipping addresses on orders.
- Implement and compare **Star Schema** vs. **Snowflake Schema** data warehousing over the same completed-and-paid sales dataset.

## Key Features
- **Authentication & RBAC**: JWT authentication, `bcryptjs` password hashing, customer/admin role enforcement, public registration locked to `customer` role, duplicate email prevention.
- **Catalog & Inventory**: Product search, category/brand/price filtering, pagination, soft deletion (`is_active = 0`) to preserve historical order integrity, and admin-only mutations.
- **Shopping Cart**: Persistent cart with `(cart_id, product_id)` uniqueness, real-time subtotal/total calculation, and stock validation.
- **Transactional Orders**: Atomic checkout with row locking, server-side price calculation, unique order references, enforced status transitions (`pending -> processing -> shipped -> completed` or `cancelled`), and single-use stock restoration on cancellation.
- **Simulated Payments**: Supports `Cash on Delivery`, `GCash`, and `Bank Transfer` (`pending`, `paid`, `failed`, `refunded`), duplicate active payment prevention, amount verification, and admin-only settlement authorization. All payments are clearly labeled as simulated.
- **Dual Data Warehouse Analytics & ETL**: Extract-Transform-Load pipeline (`npm run etl`) with date standardization, Philippine location normalization, exact centavo arithmetic, deduplication, idempotent fact loading, and automatic reconciliation of refunded orders.
- **Documentation & Testing**: Swagger UI (`/api-docs`), importable Postman collection, Mermaid ER diagrams, and Jest + Supertest integration tests against isolated `_test` databases.

## Technology Stack
- **Runtime & Framework**: Node.js 22 LTS (CommonJS), Express.js
- **Database**: MySQL 8.0 (`mysql2/promise`)
- **Security & Validation**: `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `express-validator`
- **API Documentation**: `swagger-ui-express`, OpenAPI 3.0 (`docs/swagger.json`), Postman Collection v2.1
- **Testing & Dev Tools**: Jest, Supertest, Nodemon, `dotenv`

## Folder Structure
```text
ecommerce-backend/
├── config/
│   ├── database.js          # Connection pools (operational, star, snowflake) & transaction helper
│   └── swagger.js           # Swagger UI setup from docs/swagger.json
├── controllers/             # Express route handlers
├── database/
│   ├── ecommerce.sql        # Operational OLTP database schema (ecommerce_db)
│   ├── star_schema.sql      # Star Schema warehouse DDL (ecommerce_star_dw)
│   ├── snowflake_schema.sql # Snowflake Schema warehouse DDL (ecommerce_snowflake_dw)
│   ├── seed.sql             # Fictional Philippine dataset (30 customers, 50 products, 100 orders)
│   ├── init.js              # Ordered SQL schema initializer (npm run db:init)
│   └── seed.js              # Idempotent seed + .env admin account seeder (npm run seed)
├── docs/
│   ├── operational_erd.md   # Operational Mermaid ERD
│   ├── star_schema.md       # Star Schema Mermaid ERD & SQL queries
│   ├── snowflake_schema.md  # Snowflake Schema Mermaid ERD & SQL queries
│   ├── swagger.json         # OpenAPI 3.0 specification
│   └── postman_collection.json
├── etl/
│   ├── extract.js           # Extracts completed & paid order items
│   ├── transform.js         # Validates, deduplicates, normalizes locations & dates
│   ├── loadStar.js          # Loads denormalized Star dimensions & fact_sales
│   ├── loadSnowflake.js     # Loads hierarchical Snowflake dimensions & fact_sales
│   └── index.js             # ETL orchestrator & warehouse parity verifier (npm run etl)
├── middleware/              # JWT auth, RBAC, request validation, error handler
├── models/                  # Parameterized SQL data-access layer
├── routes/                  # Express routers
├── services/                # Business logic & transactional workflows
├── tests/                   # Jest & Supertest suite using isolated *_test DBs
├── utils/                   # API responses, currency math, JWT, order/payment refs, logger
├── validators/              # Express-validator chains
├── .env.example
├── .gitignore
├── app.js
├── server.js
└── package.json
```

## System & Database Architecture
1. **Operational Database (`ecommerce_db`)**: 3NF InnoDB schema (`users`, `categories`, `brands`, `products`, `addresses`, `carts`, `cart_items`, `orders`, `order_items`, `payments`). See [docs/operational_erd.md](docs/operational_erd.md).
2. **Star Schema (`ecommerce_star_dw`)**: Central `fact_sales` table (grain: 1 row per completed and paid order item) directly joined to 5 denormalized dimensions (`dim_date`, `dim_product`, `dim_customer`, `dim_location`, `dim_payment`). Fast single-hop analytical queries. See [docs/star_schema.md](docs/star_schema.md).
3. **Snowflake Schema (`ecommerce_snowflake_dw`)**: Same `fact_sales` grain, with `dim_product` normalized into `dim_category` and `dim_brand`, and `dim_location` normalized into `dim_city -> dim_province -> dim_region`. Eliminates dimension attribute redundancy at the cost of deeper joins. See [docs/snowflake_schema.md](docs/snowflake_schema.md).

## ETL Pipeline
Running `npm run etl` executes:
1. **Extract**: Reads `order_items` joined with `orders` (`status = 'completed'`), `payments` (`payment_status = 'paid'`), `users`, and `products`.
2. **Transform**: Validates fields, removes duplicate `source_order_item_id` rows, standardizes dates (`YYYYMMDD`), normalizes Philippine cities/provinces/regions (e.g., Bongao, Tawi-Tawi; Zamboanga City; Manila; Cebu City; Davao City), and computes exact decimal totals in integer centavos.
3. **Load**: Executes inside transactions per warehouse, loads parent dimensions before child dimensions in Snowflake, upserts `fact_sales` idempotently, and reconciles/removes records that are no longer eligible (e.g., refunded payments).
4. **Verify**: Compares `fact_row_count`, `total_quantity`, and `total_sales` across Star and Snowflake warehouses.

## Windows Installation & Setup Guide

### 1. Prerequisites
- **Node.js 22 LTS** (or newer) and **npm**
- **MySQL Server 8.0** running locally on port `3306`

### 2. Install Dependencies
```powershell
cd C:\ecommerce-backend
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` (if not already present) and fill in your MySQL password, `JWT_SECRET`, and `ADMIN_PASSWORD`:
```powershell
Copy-Item .env.example .env
```
Edit `.env`:
```env
PORT=3000
NODE_ENV=development
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=YOUR_MYSQL_PASSWORD
DB_NAME=ecommerce_db
STAR_DB_NAME=ecommerce_star_dw
SNOWFLAKE_DB_NAME=ecommerce_snowflake_dw
JWT_SECRET=YOUR_LONG_RANDOM_SECRET_KEY
JWT_EXPIRES_IN=1d
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=YOUR_SECURE_ADMIN_PASSWORD
```

### 4. Initialize MySQL Databases (Ordered Execution)
```powershell
npm run db:init
```
This executes `database/ecommerce.sql`, `database/star_schema.sql`, and `database/snowflake_schema.sql` in order.

### 5. Seed Fictional Philippine Sample Data
```powershell
npm run seed
```
This safely populates 10 categories, 10 brands, 50 products, 30 customers, 30 shipping addresses, 100 orders, 250 order items, 100 simulated payments, and the admin account from `.env`. (Sample customer login password: `Customer@123!`)

### 6. Run the ETL Pipeline
```powershell
npm run etl
```

### 7. Start the Backend Server
Development mode (Nodemon):
```powershell
npm run dev
```
Production mode:
```powershell
npm start
```

### 8. Explore Swagger & Postman Documentation
- **Swagger UI**: Open `http://localhost:3000/api-docs`
- **Postman Collection**: Import `docs/postman_collection.json`. Run **Login Customer** or **Login Admin** to automatically populate `customer_token` and `admin_token` collection variables.

### 9. Run Automated Tests (Jest + Supertest)
Tests automatically append `_test` to database names (`ecommerce_db_test`, `ecommerce_star_dw_test`, `ecommerce_snowflake_dw_test`) so development data is never altered:
```powershell
npm test
```

## Troubleshooting Guide
- **`ECONNREFUSED 127.0.0.1:3306`**: Ensure MySQL 8.0 service is installed and running (`net start mysql80` or Windows Services).
- **`ER_ACCESS_DENIED_ERROR`**: Verify `DB_USER` and `DB_PASSWORD` in `.env` match your MySQL credentials.
- **`JWT_SECRET environment variable must be set`**: Ensure `JWT_SECRET` in `.env` has at least 16 characters.
- **Port `3000` already in use**: Change `PORT` in `.env` or stop the conflicting process.
- **`ADMIN_PASSWORD` error during `npm run seed`**: Ensure `ADMIN_PASSWORD` in `.env` is at least 8 characters long.
#   E - c o m m e r c e _ S y t e m  
 