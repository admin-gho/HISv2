# ASP.NET Core proxy contract

Implement a server-side endpoint at `GET /api/prxscribe/patient-doctor?id=...`.

1. Authenticate the PRx.Care caller.
2. Validate their tenant and authorization to access the consultation launch ID.
3. Fetch `Scribe:SecretKey` from the server configuration (secret manager or environment variable), never from the browser.
4. Call the **verified** Scribe patient/doctor endpoint using its documented auth scheme (do not assume X-API-Key).
5. Normalize the upstream result to the JSON response documented in the root README.
6. Return `401/403` for unauthorized requests; do not expose sensitive upstream error payloads.

Upstream hostname and endpoint shape need to be confirmed with the API specification. Do not send a shared secret to the UI hostname or a guessed route.
