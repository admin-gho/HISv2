# SFTP Folder Browser (Angular)

A pure Angular standalone component for browsing an SFTP server and downloading
files/folders. **Note:** browsers cannot speak SFTP directly (no raw TCP
sockets in JS), so this component talks to a small backend REST API that does
the actual SFTP work. Angular only handles the UI.

## Files
- `sftp.service.ts` — HTTP calls to the backend
- `sftp-browser.component.ts` — component logic (list, navigate, select, download)
- `sftp-browser.component.html` — template
- `sftp-browser.component.css` — styles

## Install dependencies
```bash
npm install file-saver
npm install --save-dev @types/file-saver
```
The screen uses the native controls in `core/controls/ui`; no UI library is needed.

## Usage
Drop the four files into your project (e.g. `src/app/sftp-browser/`) and use it anywhere:

```html
<app-sftp-browser></app-sftp-browser>
```

Since it's a standalone component, just import it where needed:
```ts
import { SftpBrowserComponent } from './sftp-browser/sftp-browser.component';

@Component({
  standalone: true,
  imports: [SftpBrowserComponent],
  ...
})
```

## Connection form
The component now opens on a connection screen asking for:
- **Server name / host**
- **Port** (defaults to 22)
- **Username**
- **Password** (masked, with a show/hide toggle)
- **Remote folder** (starting directory to browse)

On submit, this becomes the `SftpConnection` object sent with every
subsequent request. A "disconnect" button (top right once connected) clears
the password from memory and returns to the form.

## Backend API contract
`sftp.service.ts` assumes these endpoints exist (adjust `baseUrl` to match your API).
All three are **POST**, not GET — this keeps the password out of the URL,
browser history, and server access logs.

| Method | Endpoint | Body | Returns |
|---|---|---|---|
| POST | `/api/sftp/list` | `{ connection, path }` | JSON array of `{ name, path, type: 'dir'|'file', size?, modified? }` |
| POST | `/api/sftp/download` | `{ connection, path }` | Raw file bytes (blob) for a single file |
| POST | `/api/sftp/download-folder` | `{ connection, path }` | Zip archive (blob) of the folder, built server-side |

Where `connection` is:
```ts
{ host: string, port?: number, username: string, password: string, remoteFolder: string }
```

The backend opens the SFTP connection per-request using these credentials
(e.g. `ssh2-sftp-client` in Node, `JSch`/`SSHJ` in Java, `SSH.NET` in .NET, or
`paramiko` in Python), performs the operation, and closes it — nothing is held
in server-side session state unless you choose to add that.

**Security notes for whoever builds the backend:**
- Only accept these requests over HTTPS — otherwise the password is sent in
  plaintext over the wire despite being out of the URL.
- Don't log the request body as-is (it contains the password); scrub it before logging.
- Validate/sanitize the `path` and `remoteFolder` server-side to prevent path traversal
  outside the intended root.
- Consider short-lived session tokens instead of re-sending the raw password on every
  call, if this will be used beyond a one-off internal tool.

## Behavior
- Click a folder row to navigate into it; breadcrumbs at the top let you jump back up.
- Checkboxes let you multi-select files and/or folders across a single directory view.
- "Download selected" downloads each checked item — files as-is, folders zipped.
- "Download this folder" zips and downloads everything in the current directory, ignoring selection.
- Loading state and error messages are shown inline; nothing blocks the whole page.
- "Disconnect" clears the in-memory password and returns to the connection form.

## Extending
- Add pagination if directories can contain thousands of entries.
- Add a search/filter box above the table for large folders.
- If you need recursive multi-folder selection across nested directories, track
  selections in a shared service instead of per-view `Set`, since currently
  selection resets on navigation.
