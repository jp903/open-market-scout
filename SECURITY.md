# Security

Report issues to jp@msascoutai.com. Please do not open public issues for vulnerabilities.

- No secrets live in this repository. API keys and the webhook secret come from environment variables only.
- Hosted API keys are stored as SHA-256 hashes and shown once. Responses never echo a key.
- Stripe webhooks are verified with an HMAC signature and a five-minute tolerance.
- The hosted API in `src/hosted/` is a local reference implementation and is not deployed.
