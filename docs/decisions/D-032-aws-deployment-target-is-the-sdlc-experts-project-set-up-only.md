---
id: "D-032"
title: "The AWS deployment target is the sdlc-experts project; set up only, brief #3 still holds"
status: "Decided"
status_note: null
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
brief_conflict: true
tags: ["hosting", "aws", "security"]
---

# D-032 — AWS deployment target: the sdlc-experts project · Decided ⚠

Context: Noam asked for an AWS project named sdlc-experts, "our project for deployment", with roles set up so it can't touch other projects. Brief constraint 3 says "No AWS and no paid hosting." Asked whether to amend the brief, Noam chose **set up only**.

- **Model:** one AWS sign-in, with a separate AWS project (an account in the AWS-managed organization) per product line: madlan, ricky and sdlc-experts. Nothing is shared between them. The account boundary is the isolation between projects.
- **Inside sdlc-experts:** the apps (site, design, lens) are isolated from each other: a GitHub OIDC deploy role per app trusting only that repo's `main`, its own CDK bootstrap qualifier with a scoped execution policy (never AdministratorAccess), the permissions boundary `sdlc-app-boundary` on every role, the `sdlc-<app>-` name prefix, the `app=<app>` tag, and SSM under `/sdlc-experts/<app>/`.
- **Brief #3 still holds (⚠):** the roles and isolation may be set up, but nothing of this app is deployed to AWS until a later decision changes the brief.
- **Status on 2026-12-08:** not set up yet. The CLI was signed in to the madlan project (account 853255353521) only, which can't create or reach another project; nothing was changed there.

## Updates
