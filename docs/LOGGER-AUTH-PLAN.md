# AG.LoggerViewer — JWT Authentication (Stage 3 — Pending Implementation)

> Stage 1 (.NET 8 upgrade) and Stage 2 (dark dashboard UI) are complete. This plan covers Stage 3: securing the logger with JWT + HttpOnly cookie authentication.

---

## Context

The Logger RCL is embedded in a host .NET app with a **React SPA frontend**. Users authenticate via an **external security service**, and the resulting JWT is stored in `localStorage`. Since Razor Pages use browser navigation (not Axios), the JWT is **never sent automatically** to `/Logger` — so the existing Bearer token pipeline cannot protect it directly.

**Solution: Two-path auth, both resulting in an HttpOnly cookie**

| Path | When used | Flow |
|------|-----------|------|
| **Login page** | User types `/Logger` directly (or session expired) | Redirect → `/Logger/Login` → username+password → RCL calls external security service → sets cookie → enters logger |
| **Token exchange** | React app navigates user to logger | React POSTs existing JWT to `/Logger/Auth/Exchange` → RCL validates via security service → sets cookie → React navigates to `/Logger` |

**Why HttpOnly cookie for the logger JWT:**
- JS cannot read it → XSS-safe
- Browser sends it automatically on every request → works with Razor Pages server navigation
- `Secure` + `SameSite=Strict` → HTTPS-only, CSRF-safe

---

## Configuration

Add to host's `appsettings.json` under existing `AgLoggerViewer` section:

```json
"AgLoggerViewer": {
  "LoggerPath": "...",
  "LoggerFileNameWithOutDate": "log-",
  "FileExtension": ".json",
  "Auth": {
    "SecretKey": "minimum-32-character-secret-key-change-this",
    "SecurityServiceUrl": "https://your-api/api/auth/login",
    "SecurityValidateUrl": "https://your-api/api/auth/validate",
    "TokenExpiryHours": 8,
    "CookieName": "lv_auth"
  }
}
```

| Field | Required | Purpose |
|-------|----------|---------|
| `SecretKey` | Yes | Signs the logger JWT. Min 32 chars. |
| `SecurityServiceUrl` | Yes | External login endpoint. Accepts `{"username":"","password":""}`, returns `{"accessToken":"..."}`. Used by the Login page. |
| `SecurityValidateUrl` | No | External validate endpoint. Accepts `Authorization: Bearer`, returns 200/401. Enables token exchange. If omitted, `/Logger/Auth/Exchange` returns 404. |
| `TokenExpiryHours` | No (default: 8) | How long the logger session lasts. |
| `CookieName` | No (default: `lv_auth`) | Cookie name. |

**Secret storage for production:**
```
Environment variable:  AgLoggerViewer__Auth__SecretKey=your-real-key
.NET User Secrets:     dotnet user-secrets set "AgLoggerViewer:Auth:SecretKey" "dev-key"
Azure App Service:     Configuration → Application Settings (same env var format)
```
Never hardcode `SecretKey` in `appsettings.json` in production. Use env vars or Azure Key Vault.

---

## Files to Create

### `AG.LoggerViewer.UI/Application/Util/AgLoggerAuth.cs`
Config model bound from `AgLoggerViewer:Auth`:
```csharp
#nullable enable
namespace AG.LoggerViewer.UI.Application.Util
{
    public class AgLoggerAuth
    {
        public string SecretKey { get; set; } = string.Empty;
        public string SecurityServiceUrl { get; set; } = string.Empty;
        public string? SecurityValidateUrl { get; set; }
        public int TokenExpiryHours { get; set; } = 8;
        public string CookieName { get; set; } = "lv_auth";
    }
}
```

### `AG.LoggerViewer.UI/Application/Services/AgLoggerTokenService.cs`
Internal singleton wrapping JWT operations using `System.IdentityModel.Tokens.Jwt`:
- `string GenerateToken(string username)` — signs logger JWT with SecretKey, sets expiry
- `ClaimsPrincipal? ValidateToken(string token)` — validates signature + expiry, returns null if invalid

### `AG.LoggerViewer.UI/Middleware/LoggerAuthMiddleware.cs`
Intercepts all `/Logger*` requests **except** `/Logger/Login` and `/Logger/Auth/*`:
- Reads cookie by `Auth.CookieName`
- Calls `AgLoggerTokenService.ValidateToken()`
- Valid → sets `HttpContext.User`, continues pipeline
- Invalid/missing → `context.Response.Redirect("/Logger/Login?returnUrl=" + encodedPath)`

### `AG.LoggerViewer.UI/Areas/Logger/Pages/Login.cshtml` + `Login.cshtml.cs`
- Styled with existing dark theme
- `OnGet`: if cookie already valid → redirect to `/Logger`
- `OnPost(username, password, returnUrl)`:
  - HTTP POST to `SecurityServiceUrl` with `{"username","password"}`
  - On 200 response → call `GenerateToken()` → set HttpOnly Secure SameSite=Strict cookie → redirect to `returnUrl` or `/Logger`
  - On failure → `ModelState.AddModelError("", "Invalid credentials")` → re-render form

### `AG.LoggerViewer.UI/Areas/Logger/Pages/Auth/Exchange.cshtml.cs`
POST-only handler at `/Logger/Auth/Exchange`:
- If `SecurityValidateUrl` not configured → 404
- Reads `Authorization: Bearer <token>` header
- HTTP GET to `SecurityValidateUrl` forwarding the Bearer header
- On 200 → `GenerateToken()` → set cookie → return `new OkResult()`
- On 401/failure → return `Unauthorized()`

### `AG.LoggerViewer.UI/Areas/Logger/Pages/Auth/Logout.cshtml.cs`
POST-only handler at `/Logger/Auth/Logout`:
- Deletes the `lv_auth` cookie (sets expired)
- Redirects to `/Logger/Login`

---

## Files to Modify

### `AG.LoggerViewer.UI/Application/Util/LoggerUtility.cs`
Add: `public AgLoggerAuth Auth { get; set; } = new();`

### `AG.LoggerViewer.UI/AG.LoggerViewer.UI.csproj`
Add: `<PackageReference Include="System.IdentityModel.Tokens.Jwt" Version="7.5.2" />`

### `AG.LoggerViewer.UI/DependencyInjection.cs`
`AddAgLogger()` additions:
- Validate `loggerUtility.Auth.SecretKey.Length >= 32` — throw clear error if not
- `services.AddHttpClient()`
- `services.AddSingleton<AgLoggerTokenService>()`

`UseAgLogger()` additions:
- `app.UseMiddleware<LoggerAuthMiddleware>()` — must be added **before** `MapRazorPages()`

### `AG.LoggerViewer.UI/Areas/Logger/Pages/Shared/_AGLayout.cshtml`
Add hidden logout form before `</body>`:
```html
<form id="agLogoutForm" method="post" action="/Logger/Auth/Logout" style="display:none;">
    @Html.AntiForgeryToken()
</form>
```

### `AG.LoggerViewer.UI/Areas/Logger/Pages/Index.cshtml`
Add logout button in the topbar `ag-topbar-right` div:
```html
<button class="ag-btn-view" title="Sign out"
        onclick="document.getElementById('agLogoutForm').submit()">
    <i class="fas fa-sign-out-alt"></i>
</button>
```

### `AG.LoggerViewer/appsettings.json`
Add `Auth` subsection to `AgLoggerViewer` (see Configuration section above).

---

## React-Side Change (minimal, documented)

Replace any direct `/Logger` link in the React app with:
```typescript
async function openLogger() {
  const token = localStorage.getItem('serviceToken');
  if (token) {
    await fetch('/Logger/Auth/Exchange', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
  }
  window.location.href = '/Logger';
}
```
If exchange fails or `SecurityValidateUrl` is not configured, the browser lands on `/Logger/Login` for manual login.

---

## Order of Execution

1. Add `System.IdentityModel.Tokens.Jwt` NuGet to `AG.LoggerViewer.UI.csproj`
2. Create `AgLoggerAuth.cs` config model
3. Update `LoggerUtility.cs` with `Auth` property
4. Create `AgLoggerTokenService.cs`
5. Create `LoggerAuthMiddleware.cs`
6. Update `DependencyInjection.cs` (register services + wire middleware)
7. Create `Login.cshtml` + `Login.cshtml.cs`
8. Create `Auth/Exchange.cshtml.cs`
9. Create `Auth/Logout.cshtml.cs`
10. Update `_AGLayout.cshtml` (add logout form)
11. Update `Index.cshtml` (add logout button)
12. `dotnet build` — confirm zero errors
13. Update host `appsettings.json` with `Auth` section

---

## Verification

1. `dotnet build` — zero errors
2. Navigate to `/Logger` without cookie → redirected to `/Logger/Login` ✓
3. Enter wrong credentials → error shown, no cookie set ✓
4. Enter correct credentials → cookie set (`HttpOnly`, `Secure` visible in DevTools) → `/Logger` loads ✓
5. Navigate to `/Logger` again within session → no re-login required ✓
6. Click Logout → cookie cleared, redirected to `/Logger/Login` ✓
7. Token exchange: POST to `/Logger/Auth/Exchange` with valid Bearer → 200, cookie set ✓
8. Token exchange with invalid/expired token → 401 ✓
9. Wait for `TokenExpiryHours` to elapse → next request redirects to login ✓
