# DMSSWE.LoggerViewer — Update Guide

How to make changes to the logger package and deploy them to the main app.

---

## Every Time You Make a Change

### Step 1 — Make your changes
Edit files in `AG.LoggerViewer.UI/` as needed.

---

### Step 2 — Bump the version
Open [AG.LoggerViewer.UI/AG.LoggerViewer.UI.csproj](../AG.LoggerViewer.UI/AG.LoggerViewer.UI.csproj) and increment the version number:

```xml
<Version>2.0.3</Version>
<AssemblyVersion>2.0.3.0</AssemblyVersion>
<FileVersion>2.0.3.0</FileVersion>
```

**Version rules:**
| Change type | Example |
|---|---|
| Bug fix | 2.0.2 → 2.0.3 |
| New feature | 2.0.2 → 2.1.0 |
| Breaking change | 2.0.2 → 3.0.0 |

---

### Step 3 — Build and pack
Run in terminal from `C:\AzureDevelopments\AG.LoggerViewer`:

```powershell
dotnet build AG.LoggerViewer.UI/AG.LoggerViewer.UI.csproj -c Release
dotnet pack AG.LoggerViewer.UI/AG.LoggerViewer.UI.csproj -c Release -o ./nupkg --no-build
```

This creates: `nupkg/DMSSWE.LoggerViewer.<version>.nupkg`

---

### Step 4 — Push to Azure Artifacts
```powershell
dotnet nuget push "C:\AzureDevelopments\AG.LoggerViewer\nupkg\DMSSWE.LoggerViewer.<version>.nupkg" --source "DmsswePackages" --api-key az
```

Replace `<version>` with the actual version number e.g. `2.0.3`.

> If you get a 401 error, run `dotnet restore --interactive` first to refresh credentials.

---

### Step 5 — Commit and push this repo
```powershell
git add .
git commit -m "feat: <describe your change> (v<version>)"
git push
```

---

### Step 6 — Update the main app
In the main app repo (`C:\AzureDevelopments\DMSSWE.RRA.SCB.BR-V2`):

```powershell
dotnet add package DMSSWE.LoggerViewer --version <version>
```

Then build and test:
```powershell
dotnet build
```

Push the main app changes to trigger the pipeline.

---

## One-Time Setup (new machine or new developer)

### Install Azure Artifacts Credential Provider
```powershell
iex "& { $(irm https://aka.ms/install-artifacts-credprovider.ps1) }"
```

### Authenticate
```powershell
dotnet restore --interactive
```
Sign in when prompted. Credentials are cached after this — no PAT needed.

---

## Feed Details

| Item | Value |
|---|---|
| Feed name | DmsswePackages |
| Feed URL | https://pkgs.dev.azure.com/dmsswedevops/DMSSWE.RRA.SCB.BR/_packaging/DmsswePackages/nuget/v3/index.json |
| Package ID | DMSSWE.LoggerViewer |
| Current version | 2.0.2 |
| Azure DevOps org | dmsswedevops |

---

## Troubleshooting

| Error | Fix |
|---|---|
| 401 Unauthorized | Run `dotnet restore --interactive` to refresh credentials |
| Package not found | Check feed URL in `nuget.config` matches the table above |
| Build fails | Run `dotnet build` first before `dotnet pack` |
| Wrong version in main app | Check `.csproj` — update `<PackageReference Include="DMSSWE.LoggerViewer" Version="x.x.x" />` manually |
