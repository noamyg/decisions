---
id: "D-051"
title: "Exception: Lens's DynamoDB table is created before M8, so M2's session store can be verified and M2 can be done"
status: "Decided"
status_note: null
date: "2026-12-09"
stage: null
supersedes: ["D-050"]
superseded_by: []
tags: ["auth", "hosting", "plan", "aws"]
---

# D-051 — The DynamoDB table comes before M8 · Decided

Noam, on [D-050](D-050-sessions-start-in-memory-dynamodb-store-ships-with-m8.md): "Why won't you create the table as it needs to be created for real in m8, and create an exception to the decision, saying that we need that piece to mark 2 as done?"

M2's "Done when" says sessions live in the `Store`: "in memory locally, DynamoDB when hosted". The table was planned for M8's CDK stack ([D-042](D-042-dynamodb-is-the-database-from-the-first-hosted-version.md)), and nothing in AWS was to be created before M8. That would have left M2's DynamoDB store unverified, or moved it out of M2.

- **Decided (an exception to the M8 order, for the table only):**
  - **The table now:** Lens's one table, `sdlc-lens`, exists in the sdlc-experts AWS account (923926943235, eu-north-1), as D-042 describes it:
    - `pk`/`sk` string keys;
    - TTL on `expires` (epoch seconds);
    - provisioned at 5 read and 5 write units, inside the always-free allowance;
    - tagged `app=lens`, with deletion protection on.
    - It was created with the AWS CLI on 2026-12-09.
  - **The store now:** `DynamoStore` implements the `Store` in M2. It speaks DynamoDB's JSON protocol over `fetch`, signed with SigV4 by Node's `crypto`, with no AWS SDK (D-004, D-045). Settings: `LENS_STORE=dynamodb`, `LENS_TABLE`, `AWS_REGION`, and the AWS credentials in the environment (Lambda's own role when hosted).
  - **Fail closed:** in Lambda the API refuses to start unless sessions are in DynamoDB, since copies of the function don't share memory.
  - **Everything else stays in M8:** nothing else is created in AWS before M8. No API is reachable, nothing is deployed, and there's no OIDC role.
  - **M8 takes the table over:** its CDK stack adopts `sdlc-lens` with `cdk import` and keeps it (retain on delete), so there is never a second table. M8's "Done when" gains that line.
- **Verified (2026-12-09):**
  - A live test against `sdlc-lens` puts, reads, hides an expired item and deletes. It runs only when `LENS_LIVE_TABLE` is set, and skips in CI.
  - A real sign-in with `LENS_STORE=dynamodb` wrote one item: the key was a hash of the session ID, login noamyg, expiry 7 days, tokens sealed, no plain token.
  - The session survived an API restart.
  - Sign-out deleted the item (the table was left with 0 items), and GitHub confirmed the token's revocation.
  - The temporary AWS credentials used locally were removed from `.env.local` afterwards.
