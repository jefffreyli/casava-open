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
