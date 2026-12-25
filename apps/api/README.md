# Inkpipe API (Phase 2 Scaffold)

Lightweight backend service for:
- User authentication & Pro license verification
- Cloud-synced recipe JSONs & shareable slugs
- Public recipe gallery search & fork counts
- Pro brand asset (stamp/signature) presigned uploads to Cloudflare R2
- Billing webhooks (Stripe / LemonSqueezy)

> Zero user PDFs ever touch this server. All document processing runs locally inside the user's browser.
