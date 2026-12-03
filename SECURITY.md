# Security policy

## Supported versions

Taskazi is in its first release. Security fixes go into the latest 0.x version. Run the latest release.

## Reporting a vulnerability

Please do not open a public issue for a security problem. Report it privately:

- Use the private vulnerability reporting of the repository you got Taskazi from, if it offers one.
- Otherwise contact the maintainer privately at support@abubunamay.com.

Include what you found, how to reproduce it, and the version. We will confirm receipt, work out the fix with you, and credit you in the changelog if you want that.

## What is in scope

Taskazi is designed to run on one person's machine, bound to loopback, with no sign-in. This local-only boundary is intentional. These are in scope:

- anything that lets a request reach the board from another machine or another website;
- anything that exposes an agent credential, or lets an agent do something the agent rules forbid (see docs/DOMAIN.md);
- anything that lets stored text run as code in the page or the browser (the board renders saved notes, so this matters);
- anything that corrupts or loses a board through the API.

These are out of scope because they follow from the product's local-only design: a process on the same machine can use the board, and the board has no login. If broader deployment or user authentication is needed, describe it as a feature request rather than a vulnerability in the supported local deployment.

## Agents

An agent holding a key can do what the agent rules allow, on every project, until the key is revoked in Settings → Agents. A leaked key is a leaked credential: revoke it.
