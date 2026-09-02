# Prisma Commands for TypeScript &amp; Neon Postgres

## Installation

```
# Install Prisma CLI and client

yarn add prisma --save-dev
yarn add @prisma/client

```

## Database Operations

```

# Generate Prisma Client after schema changes

npx prisma generate

# Create migration (development)

npx prisma migrate dev --name migration_name

# Apply migrations to production

npx prisma migrate deploy

# Reset database (CAUTION: deletes all data)

npx prisma migrate reset

# Push schema changes directly (CAUTION: can delete data)

npx prisma db push

# View database in Prisma Studio

npx prisma studio

```

## ⚠️ Important Considerations

- **Data Loss Risk**: `db push` can delete data when removing fields/models
- **Neon Specifics**: Use `?sslmode=require` in connection string
- **Connection Pooling**: Neon may require connection pooling configuration for production
- **Serverless**: Use `directUrl` for direct connections in serverless environments
- **Migrations**: Always prefer `migrate deploy` over `db push` in production

## Troubleshooting

- **Connection Issues**: Verify `sslmode=require` in connection string
- **Timeout Errors**: Neon has 5-minute query timeout limits
- **Cold Starts**: First query may be slow due to serverless architecture
- **Schema Drift**: Run `prisma db pull` to update schema if database changed externally

## Listing trust assessments

`GET /api/listings/:id/trust-assessment` returns an authenticated, versioned
`TrustAssessmentV1`. It uses the same city/feed authorization as listing retrieval.
The default provider is deterministic and offline; it does not call a model or fetch
images. Evidence is returned as closed redacted codes, not listing text or contact data.

Apply `20260902000000_add_trust_assessments` before deploying the application. To
enable contact-based duplicate matching, set `TRUST_FINGERPRINT_SECRET` to an external
secret of at least 32 bytes. The secret, normalized contacts, and HMAC values are never
stored or returned. The cache digest uses contact-redacted rule input plus one aggregate
keyed contact-set fingerprint; it never hashes raw contact-bearing text. Without a valid
secret, assessments deliberately report `partial`
coverage and never convert unavailable checking into a low-risk result.

Verification commands:

```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/casava_test npx prisma validate
npm test -- --run tests/trust-assessment.test.ts tests/trust-assessment.repository.test.ts tests/trust-assessment.controller.test.ts
npm run build
```

Assessments are refreshed after at most 24 hours; expired results become stale if refresh
fails, and transient partial results become eligible for retry. Persistence records the
listing's `sourceUpdatedAt` and conditionally updates the composite-key row so an older
snapshot cannot overwrite a newer one. Ingestion waits at most five seconds for the
optional assessment batch before continuing. Timed-out work shares one process-wide
three-worker queue capped at 100 outstanding assessments; overflow is deferred until an
authorized read evaluates that listing on demand.

This slice compares at most 100 listings with the exact canonical stored city spelling
within a 90-day recording window so PostgreSQL can use the composite B-tree. Images use
exact non-placeholder references plus independent listing corroboration, not perceptual
similarity. There is no
automatic backfill, no automatic enforcement action, and no model classifier. A newly
ingested listing does not automatically refresh older cluster members. The output is
decision support, not identity, property, or payment verification.

Rollback the application before the migration. The additive table and index may remain
unused safely; remove them only in a later reviewed migration after confirming there are
no consumers.
