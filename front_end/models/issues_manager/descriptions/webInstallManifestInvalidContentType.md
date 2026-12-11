# Manifest has an invalid `Content-Type`

The web app manifest response has a missing, empty, or non-JSON HTTP
`Content-Type` header. Serve the manifest with a JSON MIME type, such as
`application/manifest+json` or `application/json`.
