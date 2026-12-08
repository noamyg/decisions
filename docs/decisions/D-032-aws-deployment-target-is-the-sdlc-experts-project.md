---
id: "D-032"
title: "The AWS deployment target is the sdlc-experts project, isolated per app"
status: "Decided"
status_note: null
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
tags: ["hosting", "aws", "security"]
---

# D-032 — AWS deployment target: the sdlc-experts project · Decided

Context: Noam asked for an AWS project named sdlc-experts, "our project for deployment", with roles set up so it can't touch other projects. Lens's API is deployed there ([D-039](D-039-architecture-nestjs-on-aws-lambda-behind-api-gateway.md)).

- **Model:** one AWS sign-in, with a separate AWS project (an account in the AWS-managed organization) per product line: madlan, ricky and sdlc-experts. Nothing is shared between them. The account boundary is the isolation between projects.
- **Inside sdlc-experts:** the apps (site, design, lens) are isolated from each other: a GitHub OIDC deploy role per app trusting only that repo's `main`, its own CDK bootstrap qualifier with a scoped execution policy (never AdministratorAccess), the permissions boundary `sdlc-app-boundary` on every role, the `sdlc-<app>-` name prefix, the `app=<app>` tag, and SSM under `/sdlc-experts/<app>/`.
- **Status on 2026-12-08:** not set up yet. The CLI was signed in to the madlan project only, which can't create or reach another project; nothing was changed there.

## Updates
