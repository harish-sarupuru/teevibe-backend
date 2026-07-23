# TeeVibe Project 3 — Scenario Interview Playbook

> Revise from this before every interview. Each service has the **concept underneath the tool**
> (the durable skill) plus **situational "what if it breaks" questions** — the kind that actually
> get asked. Answer them out loud, not just in your head.

---

## The full service list (what we're using and why)

| Layer | Service | What it does | Durable concept underneath |
|---|---|---|---|
| Networking | DNS (Hostinger) | Points the domain to the app | Name → address resolution |
| Networking | Custom domain + TLS/SSL | Real HTTPS domain | Encryption in transit |
| Networking | VNet, NSG, Private Endpoints | Private network for the DB | Network segmentation |
| Data | Azure PostgreSQL Flexible Server | Stores products, users, orders | Relational modelling, ACID |
| Data | Blob Storage + CDN | Stores + serves product images | Object storage, edge caching |
| Security | Azure Key Vault | Stores secrets/passwords | Secret management |
| Security | Managed Identity | App auth with no password | Passwordless identity |
| Security | Entra ID + RBAC | Who can log in / do what | Authentication & authorization |
| App | Node.js API | Serves data to the frontend | REST API design |
| App | Docker | Packages app into a container | Immutable, portable builds |
| App | Azure Container Registry (ACR) | Private store for images | Artifact registry |
| App | Azure Kubernetes Service (AKS) | Runs + scales containers | Orchestration, self-healing |
| App | Helm | Packages K8s deployments | Templating / release mgmt |
| Automation | Terraform | Infra described as code | Infrastructure as Code |
| Automation | GitHub Actions | Auto build/test/deploy | CI/CD pipelines |
| Observability | Azure Monitor + App Insights | Logs, metrics, alerts | Observability (logs/metrics/traces) |
| Serverless | Azure Functions | Event-driven order processing | Serverless / event-driven |
| Bonus | API Management | Enterprise API gateway | API gateway pattern |
| Bonus | Redis Cache | Fast in-memory cache | Cache-aside pattern |
| Bonus | Bicep | Azure-native IaC | IaC (compare vs Terraform) |

---

## Step 0 — DNS & Custom Domain

**Concept underneath:** name-to-address resolution + encryption in transit. Unchanged for 40 years.

**Definitions (fast recall):**
- **A record** maps a name → an IP address. **CNAME** maps a name → another name.
- **TTL** = how long a record is cached before servers re-check. Lower it *before* a planned change.
- **Propagation** = the time for the world's DNS caches to pick up your change.
- **TLS/SSL** encrypts traffic between browser and server (the padlock). Vercel issues it free via Let's Encrypt.

**Scenario questions (answer out loud):**

1. *"You changed a DNS record an hour ago. Half your users see the new site, half see the old one. What's happening and what do you tell your boss?"*
   → DNS propagation. Different resolvers cached the old record under its TTL and haven't expired yet. Nothing is broken; it resolves once TTLs expire. Prevention: lower TTL to 300 a day before planned changes.

2. *"A recruiter opens teevibewithme.com and gets a 'Not Secure' / certificate warning. Walk me through diagnosing it."*
   → The TLS cert isn't valid for that hostname. Check: (a) is the domain actually added in Vercel? (b) did the cert issue, or is it still pending DNS verification? (c) are they hitting `www` vs root — is the record for the exact hostname present? Fix the missing/incorrect record, wait for re-issue.

3. *"You need to point api.teevibewithme.com at an Azure App Service (myapp.azurewebsites.net). Which record type and why?"*
   → CNAME, because the target is a *name*, not an IP — and Azure's underlying IP can change. (Root domains can't be CNAME'd; that's when you'd use an A/ALIAS record.)

4. *"Marketing says the site is 'down' but your monitoring is green. First thing you check?"*
   → Distinguish app-down from DNS/resolution. Query the record directly (dig/nslookup), check from a second network, check the registrar didn't lapse. Often it's local DNS cache or an expired domain, not the app.

---

## Step 1 — Database Schema

**Concept underneath:** relational modelling + ACID. SQL is 50 years old and isn't going anywhere.

**Definitions (fast recall):**
- **Primary key** = unique row id. **Foreign key** = column referencing another table's PK (enforces referential integrity).
- **Normalisation** = store each fact once; reference it by id instead of copying it.
- **ACID** = Atomicity, Consistency, Isolation, Durability — why banks trust relational DBs.
- **NUMERIC vs FLOAT** for money: NUMERIC is exact; FLOAT has binary rounding errors. Always NUMERIC for money.

**Scenario questions (answer out loud):**

1. *"Checkout suddenly returns 500s. Logs show 'foreign key violation on user_id'. What happened, how do you fix it without data loss?"*
   → A user with existing orders was hard-deleted; the FK correctly blocked orphaned orders. Fix: stop hard-deleting users — use a soft delete (`deleted_at` column) or `ON DELETE SET NULL` if orders must outlive users. Shows referential integrity under pressure.

2. *"A customer's receipt shows $39 but they swear they paid $29. Product price did change last week. Is this a bug?"*
   → No — this is why `order_items.unit_price` snapshots the price at purchase time, separate from `products.base_price`. The receipt should read from `unit_price`. If it read `base_price`, that's the bug.

3. *"Admin renames a product. How many rows change, and what would be wrong if it were more than one?"*
   → Exactly one row in `products`. If the name were copied into every order line, you'd have a de-normalised design and thousands of rows to update — a classic data-integrity trap.

4. *"Two customers buy the last item at the same millisecond. How does the DB stop overselling?"*
   → Transactions + isolation (the I in ACID) and row locking / an atomic stock decrement with a `CHECK (stock >= 0)`. Demonstrates you understand concurrency, not just table shapes.

5. *"Why not store the product image directly in the database?"*
   → Images are large binaries — they bloat the DB and slow queries. Correct pattern: image bytes in Blob Storage, the short URL string in the DB.

---

*Add a new section here after each build step, at this same depth.*
