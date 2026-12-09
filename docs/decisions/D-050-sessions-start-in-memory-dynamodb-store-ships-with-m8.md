---
id: "D-050"
title: "Sign-in sessions use the Store interface now; its DynamoDB implementation ships with the stack in M8"
status: "Superseded"
status_note: null
date: "2026-12-09"
stage: null
supersedes: []
superseded_by: ["D-051"]
tags: ["auth", "hosting", "plan"]
---

# D-050 — Sessions: in memory now, DynamoDB with M8 · Superseded

M2's "Done when" says sessions live in the `Store`, "in memory locally, DynamoDB when hosted". The DynamoDB table does not exist until M8's CDK stack creates it ([D-042](D-042-dynamodb-is-the-database-from-the-first-hosted-version.md)), and writing to it needs the AWS SDK, which Lambda provides and M8 adds. A DynamoDB store written now could not be run or verified, and D-007 does not allow claiming what was not verified.

- **Proposed:**
  - **M2 ships** the `Store` interface (get, put with an expiry, delete) and its in-memory implementation, used by sign-in locally. Sessions are stored under a hash of the cookie's ID, with the tokens sealed with AES-256-GCM ([D-045](D-045-sign-in-is-github-app-oauth-run-by-the-api-no-auth0.md)).
  - **M8 ships** the DynamoDB implementation of the same interface, with the table's TTL on the expiry, and verifies it on the live site. M8's "Done when" gains that line; M2's drops "DynamoDB when hosted".
  - **The order is unchanged:** nothing is hosted before M2 is done (D-044), and M8 already refuses to deploy without `LENS_AUTH=github`.
- **Also part of M2's sign-in, for the record:**
  - A session lasts at most 7 days, then the person signs in again. The GitHub token inside it is refreshed 5 minutes before its 8 hours run out, once per session even when requests arrive together.
  - GitHub's authorization page is opened with `prompt=select_account`, so a person signed in to GitHub with several accounts chooses which one signs in to Lens.
  - Someone not in `LENS_ALLOWED_USERS` gets no session, and Lens revokes the token GitHub just gave it.

## Updates
- 2026-12-09: **Superseded by [D-051](D-051-lens-dynamodb-table-is-created-before-m8-so-m2-can-be-done.md).** Noam chose to build the DynamoDB store in M2 and create the real table now: "Why won't you create the table as it needs to be created for real in m8, and create an exception to the decision, saying that we need that piece to mark 2 as done?"
