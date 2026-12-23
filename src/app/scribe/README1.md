# PRxScribe standalone Angular 22 component

This is a drop-in standalone component, **not** an iframe or a complete Angular CLI workspace. It has no sidebar, a sticky toolbar, patient/doctor summary, microphone recording, three documentation tabs, and responsive styling.

## Install
1. Copy the three `prx-scribe.component.*` files into `src/app/prx-scribe/`.
2. Register `provideHttpClient()` in `app.config.ts` if not already registered.
3. Add a route:

```ts
{ path: 'scribe', loadComponent: () => import('./prx-scribe/prx-scribe.component').then(m => m.PrxScribeComponent) }
```

4. Visit `/scribe?id=YOUR_LAUNCH_ID`.
5. Provide a backend endpoint `GET /api/prxscribe/patient-doctor?id=...` that returns:

```json
{
  "patientId": 24926,
  "patientName": "John Mathew",
  "mrn": "24926",
  "patientImage": null,
  "doctorId": 7,
  "doctorName": "Dr. David Smith",
  "doctorImage": null,
  "specialty": "Cardiology"
}
```

## Critical API configuration
- Upstream service base: `https://scribe.ghoapps.com/`
- The provided secret must **only** be configured server-side, e.g. environment variable `Scribe__SecretKey`. It is deliberately NOT included in the frontend source.
- The exact upstream API endpoint and secret authentication format have not been verified. `backend-example/README.md` shows the required proxy contract. The upstream URL could be a UI host, not an API host; verify the actual API host (potentially `scribeapi.ghoapps.com`) before connecting.
- The .NET proxy must check authentication, tenant membership, and access to the requested consultation before forwarding.
- Handle patient identity data as PHI: secure transport, logging redaction, consent, retention, access controls.

## Recorder status
The recording buttons use the browser's `MediaRecorder`. Audio remains local and can be downloaded. No transcription/upload or SOAP generation is claimed or implemented. Wire those to your actual Scribe API once endpoints are known.

Requires a secure context (HTTPS or localhost) and permission to use the microphone.
