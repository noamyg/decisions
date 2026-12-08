---
id: "D-041"
title: "Easy setup and a low AWS footprint are principles of Lens"
status: "Decided"
status_note: null
date: "2026-12-08"
stage: null
supersedes: []
superseded_by: []
tags: ["principles", "aws", "setup"]
---

# D-041 — Easy setup and a low AWS footprint · Decided

Noam: "Easy setup is one of the main principals of lens; installation should be straightforward - whoever installs it needs to define names, api keys, account ids etc in their places (the setup should be included in readme, unless you think it's not safe, check me) and the AWS footprint should be low." He chose NestJS "in order to make this app have a minimum footprint when installed".

- **Anyone can install Lens.** Nothing installer-specific is in the code or the committed config: names, prefixes, domains, the AWS account and region, and the GitHub App all come from the installer's own settings. The sdlc-experts values ([D-032](D-032-aws-deployment-target-is-the-sdlc-experts-project.md)) are Noam's installation, not defaults.
- **The README holds the setup.** It is safe there because it names each setting and where it goes, never a value:
  - **Plain settings** (account ID, region, name prefix, domain, App ID) go in a git-ignored env file. They are not secrets, but they belong to one installation, so they stay out of the repo.
  - **Secrets** (the App private key, the OAuth client secret, the LLM key) go straight into SSM Parameter Store from a file (`file://`), so they don't stay in a repo file or in shell history (D-006).
- **Low footprint:** the fewest AWS resources that do the job, no cost while nobody uses Lens, and no always-on server. Every resource added later needs a measured reason (D-004).

## Updates
- 2026-12-08: **The footprint is the shipped one.** Noam: "the FINAL, prod-ready footpring should be as small as possible. this is not about development, it's about shipment." What counts is what a production installation leaves in the installer's account and in their hands: the resources, the setup steps and the bill. Development tooling (test fixtures, local servers, CI) does not count against it, though it is still kept simple (D-004).
