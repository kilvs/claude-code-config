# SvelteKit on AWS

AWS facts read from the AWS docs on 26 Dec 2026. AWS changes these often, so check the linked page
before setting anything up. The Node build, migrations, stop signal and `ORIGIN` behaviour were tested
locally. **No deploy to AWS has been tested yet.** Add what the first one teaches to the table at the end.

## Which service

| Service | Use it when | Watch for |
|---|---|---|
| **ECS Express Mode** (default) | A normal app with a database, background work or long requests | You pay for at least one running copy and a load balancer, even with no visitors |
| **Amplify** (the new version) | Small or quiet app, and you want previews per branch with little setup | 60 seconds per request, 6 MB per upload, one function for the whole app. No image optimisation or ISR for SvelteKit |
| **S3 + CloudFront** | No server code at all | Needs `adapter-static` |
| **Lambda through SST** | The project already uses SST | Its SvelteKit guide still edits `svelte.config.js`, which version 3 removed. Check before choosing it |
| ~~App Runner~~ | Never for new work | Closed to new customers. Many guides still recommend it |

**Why ECS Express Mode is the default.** It runs a plain container built with the official Node
adapter, so the same image runs on a laptop, on ECS and on any other host. AWS sets up the load
balancer, HTTPS, scaling and logs from one command. Everything it makes is normal ECS that can be
changed later.

**Amplify** has its own SvelteKit adapter (`@aws-amplifygen3/adapter-sveltekit`, supports 2 and 3) and
can include Postgres. The adapter reached 1.0 in Dec 2026, so treat it as new.

**Accounts made with a Builder ID ("projects" in AWS Settings, since Sept 2026)** have fixed limits: one
region chosen for you, a set list of services, and an optional spend limit. ECS, ECR, RDS, Aurora, load
balancers, S3, Secrets Manager, EventBridge, SES and Amplify are all on the list. With a spend limit,
new resources stop launching about 7 days before it is reached, and **at the limit AWS pauses the whole
project, so the app goes down**. Set it well above the expected bill.

If someone else already runs the AWS account, ask what is there before picking: region, network,
database, how releases happen. Fit in with it.

## The container

Set the adapter to `@sveltejs/adapter-node`. Packages in `devDependencies` are bundled into the build.
Only `dependencies` are installed in the image, so keep `drizzle-orm` and `postgres` there for the
migration script.

```dockerfile
FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/build ./build
COPY --from=build /app/drizzle ./drizzle
COPY --from=build /app/scripts ./scripts
USER node
EXPOSE 3000
CMD ["node", "build"]
```

`.dockerignore`: `node_modules`, `build`, `.svelte-kit`, `.git`, `.env`, `.env.*`, `!.env.example`.

- **No secrets at build time.** If the build asks for one, fix `src/env.ts` (see `backend.md`). Never
  pass a secret as a build argument: it stays in the image.
- On an Apple Silicon Mac, build with `--platform linux/amd64`, or set the service to ARM64. ECS
  Express defaults to x86_64 and an ARM image will not start there.
- Tag images with the git commit, not `latest`. Rolling back is then picking the previous tag.

## Settings that break apps when they are wrong

| Setting | Value | If it is wrong |
|---|---|---|
| Container port | `3000` | ECS Express assumes 80, and the service never becomes healthy |
| Health check path | `/healthz` | The default is `/`. If that redirects to a login, the check can fail |
| `ORIGIN` | `https://your-domain`, no trailing slash | **Every form fails with 403**, "Cross-site POST form submissions are forbidden" |
| `ADDRESS_HEADER`, `XFF_DEPTH` | `X-Forwarded-For`, and `1` for a load balancer alone, `2` with CloudFront in front | Every visitor seems to have the same address, so rate limits hit everyone |
| `BODY_SIZE_LIMIT` | Leave at 512 KB, send files straight to S3 | Uploads fail with 413 |
| `SHUTDOWN_TIMEOUT` | Below the 30 seconds ECS waits, for example `20` | Requests are cut off during a release |

```ts
// src/routes/healthz/+server.ts
export const GET = () => new Response('ok');
```

Keep the database out of this check. If it is included, a short database problem makes AWS restart
every healthy copy.

## Secrets, database, files

- **Secrets:** Secrets Manager (or SSM Parameter Store), named in the task definition so they arrive as
  environment variables. The task **execution** role needs permission to read them. A changed secret
  needs a new deployment to take effect.
- **Access to other AWS services** comes from the **task** role. No access keys in variables.
- **Database:** RDS Postgres, or Aurora Serverless, which can pause at zero for internal tools if a
  slow first request is fine. Private subnets, reachable only from the app's security group, automated
  backups on, deletion protection on.
- **Encrypted database connection:** Node does not know Amazon's certificate. Add the RDS bundle to the
  image, point `NODE_EXTRA_CA_CERTS` at it and require SSL. Never use `rejectUnauthorized: false`.
- **Files:** a private S3 bucket, a signed URL to upload and another to read. Never the container's
  disk: it is wiped on every release.
- **CloudFront** in front is optional. Cache `/_app/immutable/*` for a year. Never cache pages that need
  a login.

## Release steps

1. GitHub Actions: `check`, `lint`, `test`, then build the image and push it to ECR. Sign in to AWS
   with OIDC, not stored access keys.
2. Run `node scripts/migrate.mjs` as a one-off ECS task on the new image. Stop if it fails.
3. Update the service. Express Mode shifts traffic gradually, so old and new run together: migrations
   must suit both (`backend.md`).
4. Open the live URL, sign in, submit one form, read the logs.
5. To roll back, deploy the previous image tag. The database does not roll back with it.

**More than one copy can run at any time.** Nothing important lives in memory: no sessions, rate limits,
uploads or timers. Scheduled work is EventBridge Scheduler starting an ECS task with the same image.

## Before the first deploy

- [ ] Who owns the account and pays, which region, who may deploy. The region should be near the users.
- [ ] A budget alert is set. A load balancer, NAT gateway and database cost money with no visitors.
      Price them in the AWS calculator first and do not quote a figure from memory.
- [ ] Staging and production are separate, with separate databases and secrets.
- [ ] Domain and certificate are ready, and `ORIGIN` matches the domain.
- [ ] Alerts exist for the app being down, 5xx errors and database storage.
- [ ] A database restore has been tried once.

## Lessons

| Date | What happened | Rule |
|---|---|---|

## Sources

- ECS Express Mode: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-overview.html
- Its defaults: https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-work.html
- App Runner closed: https://docs.aws.amazon.com/apprunner/latest/dg/apprunner-availability-change.html
- Amplify and SvelteKit: https://docs.aws.amazon.com/amplify/latest/userguide/sveltekit-support.html
- Amplify limits: https://docs.aws.amazon.com/amplify/latest/userguide/quotas-chapter.html
- Builder ID projects, supported services: https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html
- Their spend limit: https://docs.aws.amazon.com/accounts/latest/reference/create-spend-limit.html
- Node adapter settings: https://svelte.dev/docs/kit/adapter-node
