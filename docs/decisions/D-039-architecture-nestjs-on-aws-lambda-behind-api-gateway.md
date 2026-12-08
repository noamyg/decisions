---
id: "D-039"
title: "Architecture: the NestJS API on AWS Lambda behind API Gateway"
status: "Decided"
status_note: "Plus one DynamoDB table, D-042"
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
tags: ["architecture", "aws", "api"]
---

# D-039 — NestJS on AWS Lambda · Decided

Noam: "we will use AWS as stated before with Nest.JS for backend. offer architecture diagram for the proposed change." The diagram is in [ARCHITECTURE.md](../ARCHITECTURE.md). It must meet [D-041](D-041-easy-setup-and-a-low-aws-footprint.md): easy setup and a low footprint.

NestJS is the framework; Lambda is where it runs. They are not alternatives. The same Nest app runs on localhost and in Lambda.

- **Decided:**
  - **Compute:** the unchanged Nest app runs on **AWS Lambda** (the newest Node runtime Lambda offers, arm64) with the **AWS Lambda Web Adapter** layer. There is no adapter code, so it is the same HTTP server as on localhost.
  - **HTTP:** an **API Gateway HTTP API**, reached through CloudFront at `/api` on the installation's one domain ([D-043](D-043-one-domain-cloudfront-serves-the-ui-and-api.md)). It needs no custom domain of its own.
- **Resources in the stack:**
  - one function, one HTTP API, one IAM role, one log group (with retention);
  - one DynamoDB table (D-042);
  - SSM parameters under the installer's prefix;
  - CloudFront, the UI's S3 bucket and the certificate (D-043).
- **Secrets:** SSM Parameter Store SecureStrings (standard tier, AWS-managed key), read at cold start (D-006).
- **Cache:** the warm function keeps parsed files in memory, keyed by **blob SHA**, so they are never stale. Trees are re-checked after 60 s with conditional requests (ETag): GitHub answers "not modified" without charging the rate limit. What should outlive a warm function goes in DynamoDB ([D-042](D-042-dynamodb-is-the-database-from-the-first-hosted-version.md)). v1 has no webhooks, so there is no webhook URL or secret to set up.
- **Sign-in first:** a hosted API can't act on an env token, so M2 (GitHub sign-in through the App, with per-user tokens) ships before or with the deploy.
- **UI** moves to S3 + CloudFront on the same domain (D-043), so it calls `/api` and needs no API address setting.
- **Infra as code:**
  - AWS CDK (TypeScript) in `infra/`, one stack. It reads the installer's settings from a git-ignored env file. `npm run deploy` deploys it.
  - CDK bootstrap adds a staging bucket and roles once per account and region. These cost nothing while idle beyond cents of storage.
  - Noam's installation deploys from GitHub Actions through OIDC (D-032). Other installers can deploy from their own machine.
- **Git-agnostic later:** all Git access goes through a `GitProvider` interface, with one GitHub implementation today. GitLab, Bitbucket or AWS CodeCommit become new implementations (M9).

## Cost while nobody uses Lens

Approximate monthly cost on us-east-1 list prices, for the API. CloudFront and the UI's bucket add about $0 (D-043). DNS adds nothing: Noam's domain is on GoDaddy, not Route 53.

| Option | Idle per month | Why |
|---|---|---|
| **Lambda + HTTP API (chosen)** | **≈ $0** | Lambda and the HTTP API charge per request. Standard SSM parameters are free, and DynamoDB stays in its always-free allowance (D-042). Logs and bootstrap storage cost cents. The price is a cold start of about a second on the first request after a quiet spell. |
| Lightsail, smallest with IPv4 | ≈ $5 | An always-on VM. You patch the OS and set up HTTPS (for example Caddy) yourself. |
| EC2 t4g.nano | ≈ $7.5 | Instance ≈ $3.1, an 8 GB disk ≈ $0.6 and a public IPv4 ≈ $3.7. You patch it and set up HTTPS yourself. |
| ECS Fargate, 0.25 vCPU with an ALB | ≈ $35 | Task ≈ $7, ALB ≈ $16 plus its public IPv4 addresses ≈ $7, task IP ≈ $3.7. |
| App Runner | — | Closed to new customers since 2026-04-30. |

With traffic, Lambda stays below the always-on options for a long way. Lens is used in bursts, by people reading docs.

## Rejected
- **An always-on server** (Lightsail, EC2, Fargate): it costs money while idle and is more for the installer to run (D-041).
- **`@codegenie/serverless-express`:** adds a dependency and a code path that differs from local. The Web Adapter runs the unchanged HTTP server.
- **Webhooks in v1:** a public route and a secret for a cache that blob SHAs and ETags already keep correct.
- **Lambda Function URL instead of API Gateway:** a custom domain on it needs CloudFront, which is more to set up than API Gateway's own domain mapping.

## Updates
- 2026-12-08: **Decided.** Noam: "Lambda + api gateway accepted".
- 2026-12-08: **A database from the start.** Noam wants one in the first hosted version, with vectors in mind. DynamoDB is added to the stack ([D-042](D-042-dynamodb-is-the-database-from-the-first-hosted-version.md)); it stays at $0 inside the always-free allowance. The in-memory cache stays as a first layer.
- 2026-12-08: **DNS on GoDaddy.** No Route 53 zone. The custom domain needs two CNAME records added at the installer's DNS provider: one to validate the ACM certificate, and one pointing the Lens domain to CloudFront (D-043; no `api.` host). The README lists both, for any provider.
