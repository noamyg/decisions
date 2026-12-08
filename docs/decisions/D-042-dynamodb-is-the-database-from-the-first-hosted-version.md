---
id: "D-042"
title: "DynamoDB is the database from the first hosted version; vectors later in S3 Vectors"
status: "Decided"
status_note: null
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
tags: ["architecture", "aws", "database"]
---

# D-042 — DynamoDB from the first hosted version · Decided

Noam: "why no database? i want it on phase 1. we will need vector db in the future - so keeep that in mind. decide between objerct db and rational (i tend towards object) and we'll set up a free one."

- **Decided: an object (document) store, Amazon DynamoDB.** It ships with the first hosted version (M8), in the same CDK stack as the API ([D-039](D-039-architecture-nestjs-on-aws-lambda-behind-api-gateway.md)). There is no separate sign-up.
- **Free:**
  - DynamoDB's always-free allowance is 25 GB of storage plus 25 read and 25 write capacity units per region and account.
  - The table runs in **provisioned** mode inside that allowance, so it costs $0 whether idle or in use. The capacity is an installer setting.
  - Switch to on-demand (cents per million requests) only if Lens is throttled.
- **Why object, not relational:**
  - Lens's data is documents keyed by something it already has: a repo, a blob SHA, a user. Lens needs no joins.
  - It is inside the AWS account, so access is by IAM role, with no password, connection string or public endpoint. It suits Lambda: no connection pool, no idle server.
  - A relational database that costs nothing when idle would be either outside AWS (Neon, Supabase) or Aurora with storage charges and a database password. Aurora DSQL is free to start but has no vector extension.
  - MongoDB Atlas's free tier does have vectors. But Lambda has no fixed IP, so the database would have to accept connections from anywhere, and it adds a second vendor and password.
- **What it holds (one table, `pk`/`sk` keys, a TTL attribute):**
  - sign-in sessions (M2);
  - parsed files and trees, keyed by blob SHA and ETag;
  - analysis results, keyed by blob SHA, so the same file is never sent to Claude twice;
  - onboarding and proposal records (which PR, when, by whom).
- **Vectors later:** **Amazon S3 Vectors** (generally available since December 2025): in-account, pay per use, nothing while idle. Bedrock Knowledge Bases can sit on it. Lens code reaches both through interfaces (`Store`, later `VectorStore`), like `GitProvider`, so either can be swapped.
- **Locally:** `Store` has an in-memory implementation, so localhost needs no AWS and no database ([D-041](D-041-easy-setup-and-a-low-aws-footprint.md)).
