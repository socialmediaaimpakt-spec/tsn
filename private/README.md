# Private PDF Storage

This directory contains generated moodboard PDFs with prospect PII.
These files are NOT served via express.static and are only accessible to:
- AURA backend business intelligence platform (direct database access)
- Authenticated admin users (future feature)

Do not expose this directory publicly.
