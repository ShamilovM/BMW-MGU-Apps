# DriveMedia Companion Provider Gateway

Node.js 20.6+ companion service for official provider metadata endpoints.

The initial gateway implements:

| Route | Provider | Purpose | Credential |
|---|---|---|---|
| `GET /health` | All | Shows which integrations are configured | None |
| `GET /v1/providers/youtube/search?q=...` | YouTube | Searches video metadata and returns only results marked embeddable | YouTube Data API v3 key |
| `GET /v1/providers/vk/oembed?url=...` | VK Video | Resolves an official VK oEmbed response into a validated `video_ext.php` iframe URL | VK API access token |

RUTUBE uses its documented embed URL and does not need this gateway for direct-link playback. No public RUTUBE catalogue/search API has been established in this project. Media Station X is a JSON media-page platform, not a content provider. ZONA is handed off to its official web version or MSX start parameter.

## Local setup (Windows PowerShell)

1. Install Node.js 20.6 or newer (the `--env-file` flag used below appeared in Node.js 20.6).
2. Copy the repository's `.env.example` to `.env`.
3. Add a YouTube Data API v3 key to `YOUTUBE_API_KEY` and, when needed, a VK API token to `VK_ACCESS_TOKEN`.
4. Start the gateway:

   ```powershell
   node --env-file=.env services/provider-gateway/server.js
   ```

5. Check the service:

   ```powershell
   Invoke-RestMethod http://127.0.0.1:8787/health
   Invoke-RestMethod 'http://127.0.0.1:8787/v1/providers/youtube/search?q=BMW%20MGU'
   ```

The service binds to `127.0.0.1` by default. It is intentionally not exposed to the LAN or Internet. Keep actual credentials in the local `.env` file, which must not be committed. Do not copy the YouTube key or VK token into DriveMedia's native app, HTML preview, URL query string, or localStorage.

## Security and operations

- Read-only GET routes only; there are no write actions against either provider.
- Exact HTTPS host/path validation is applied to user-supplied VK video URLs before the VK API is called.
- The VK token is sent server-to-server and is not included in the gateway response.
- YouTube API key and VK token are read only from server environment variables.
- Search results are normalized to metadata and official video URLs; this gateway does not return raw media streams.
- In-memory cache reduces repeated upstream requests. A per-client-IP rate limiter and upstream request timeout are enabled.
- CORS origins are allow-listed. CORS is not authentication. Do not expose this service publicly by setting `DRIVEMEDIA_GATEWAY_HOST=0.0.0.0` unless it is behind an authenticated reverse proxy/firewall with per-user authorization and production rate limiting.
- The YouTube API `search.list` quota bucket has a default limit of 100 calls per day per Google Cloud project. Search should be debounced and cached; the gateway caps result count at 15 and caches identical queries. Check current quota in Google Cloud before production use.

## API examples

YouTube:

```http
GET /v1/providers/youtube/search?q=BMW%20iDrive&maxResults=12&order=relevance
```

VK Video:

```http
GET /v1/providers/vk/oembed?url=https%3A%2F%2Fvkvideo.ru%2Fvideo-123_456
```

Example YouTube response:

```json
{
  "provider": "youtube",
  "query": "BMW iDrive",
  "items": [
    {
      "id": "M7lc1UVf-VE",
      "provider": "youtube",
      "title": "Example title",
      "description": "Example description",
      "channelTitle": "Example channel",
      "publishedAt": "2026-01-01T00:00:00Z",
      "thumbnail": "https://i.ytimg.com/...",
      "url": "https://www.youtube.com/watch?v=M7lc1UVf-VE",
      "embeddable": true
    }
  ],
  "nextPageToken": "",
  "fetchedAt": "..."
}
```

A configured key/token is required for catalogue lookups. The service returns a clear `503` configuration error rather than sample or fabricated results. YouTube playback still uses the official IFrame Player; the data API does not provide playback streams. VK oEmbed returns a player URL only.

## Current integration boundary

This gateway is a local companion-service foundation, not a deployed cloud backend. It is not yet connected to the native OAP/RHMI app because the exact network adapter and supported browser/render route on the target MGU firmware have not been verified. Deployment, authentication/pairing, HTTPS termination, persistent rate limiting, and on-car client wiring are later milestones.
