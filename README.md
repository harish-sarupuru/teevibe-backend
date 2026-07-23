# TeeVibe API — Project 3 Backend

A production-style REST API for the TeeVibe store, built as Project 3 of the Azure
Cloud Engineer path. Node.js + Express + PostgreSQL, with Redis caching, JWT auth,
bcrypt password hashing, Docker packaging, and Azure Key Vault support.

## What it does

| Method | Route | Who | Purpose |
|---|---|---|---|
| GET | `/health` | anyone | health check (App Insights pings this) |
| GET | `/api/products` | anyone | list products (Redis cache-aside) |
| GET | `/api/products/:id` | anyone | one product |
| POST | `/api/products` | admin | add a product |
| POST | `/api/auth/register` | anyone | create a customer account |
| POST | `/api/auth/login` | anyone | log in, get a JWT |
| POST | `/api/orders` | logged-in | place an order (DB transaction) |
| GET | `/api/orders/:id` | owner/admin | read an order |

## Run it on your Mac (local)

You need **Node 20+** and a **PostgreSQL** database. Easiest Postgres is Docker:

```bash
# 1. Start a local Postgres (skip if you already have one)
docker run --name teevibe-pg -e POSTGRES_USER=teevibe -e POSTGRES_PASSWORD=teevibe \
  -e POSTGRES_DB=teevibe -p 5432:5432 -d postgres:16

# 2. Load the schema and sample data
psql postgres://teevibe:teevibe@localhost:5432/teevibe -f db/schema.sql
psql postgres://teevibe:teevibe@localhost:5432/teevibe -f db/seed.sql

# 3. Set up env
cp .env.example .env        # then edit JWT_SECRET if you like

# 4. Install and run
npm install
npm run dev                 # or: npm start
```

Server starts on http://localhost:3000

### Try it

```bash
# health
curl localhost:3000/health

# list products
curl localhost:3000/api/products

# register + login
curl -X POST localhost:3000/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"me@test.com","password":"password123"}'

curl -X POST localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"me@test.com","password":"password123"}'
# -> copy the "token" from the response

# place an order (paste your token)
curl -X POST localhost:3000/api/orders \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer YOUR_TOKEN' \
  -d '{"items":[{"product_id":1,"quantity":2}]}'
```

## Run it in Docker

```bash
docker build -t teevibe-api:v1 .
docker run --env-file .env -p 3000:3000 teevibe-api:v1
```

## Deploy to Azure (later steps in the build plan)

1. Push image to Azure Container Registry: `az acr build --registry teevibeacr --image teevibe-api:v1 .`
2. App Service for Containers runs the image.
3. Set `KEY_VAULT_NAME` on the App Service — secrets then load from Key Vault via Managed Identity (no passwords in config).

## Project structure

```
src/
  index.js          server entry — wires routes, health, error handling
  config.js         secrets: Key Vault in Azure, .env locally
  db.js             PostgreSQL connection pool + parameterised query()
  cache.js          Redis cache-aside (in-memory fallback if no REDIS_URL)
  middleware/
    auth.js         JWT verify + admin guard
  routes/
    products.js     catalogue (cached)
    auth.js         register / login (bcrypt + JWT)
    orders.js       place / read orders (DB transaction)
db/
  schema.sql        tables
  seed.sql          sample data
Dockerfile          container build
```
