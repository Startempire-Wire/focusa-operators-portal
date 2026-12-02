# Windows Terminal and Multi-Pi Workspace

## Installed state

- Windows Terminal: `1.24.11911.0`
- Package: `Microsoft.WindowsTerminal`
- Pi: `0.84.4`
- Workspace: `C:\Users\preem\SimplyLucy`
- Pi launcher: `C:\Users\preem\AppData\Local\pi-node\current\node-v22.23.2-win-x64\pi.cmd`
- Bash: `C:\Users\preem\.pi\agent\win-git-bash\usr\bin\bash.exe`

Windows Terminal was installed from Microsoft's signed package through `winget`. UIAI Engine was not used for this download because its Windows source build had not yet reached a listening/healthy state; using the official package manager was the safer deterministic path.

## Profiles added

The following profiles were merged into Windows Terminal's existing settings without replacing the built-in profiles:

1. **SimplyLucy Pi (PowerShell)** — opens the workspace and starts Pi.
2. **SimplyLucy Pi (Git Bash)** — opens the workspace and starts Pi through Bash.
3. **SimplyLucy Git Bash** — opens an interactive Bash shell in the workspace without automatically starting Pi.

Settings file:

```text
%LOCALAPPDATA%\Packages\Microsoft.WindowsTerminal_8wekyb3d8bbwe\LocalState\settings.json
```

One-time backup created before modification:

```text
settings.json.pre-simplylucy.bak
```

## Desktop shortcuts

- `SimplyLucy Pi.lnk` — one PowerShell-based Pi session.
- `SimplyLucy Multi-Pi.lnk` — a four-pane Pi grid alternating PowerShell and Bash.

The shortcuts live on Lucy's Windows Desktop and point to scripts in this repository. No credentials are embedded in shortcuts or command lines.

## Launch scripts

- `scripts/start-pi.ps1`
- `scripts/start-pi-bash.sh`
- `scripts/open-multi-pi.ps1`
- `scripts/configure-windows-terminal.js`

### Single PowerShell session

```powershell
.\scripts\start-pi.ps1
.\scripts\start-pi.ps1 -Mode continue
.\scripts\start-pi.ps1 -Mode resume
.\scripts\start-pi.ps1 -SessionName research
```

### Single Bash session

```bash
./scripts/start-pi-bash.sh new
./scripts/start-pi-bash.sh continue
./scripts/start-pi-bash.sh resume
./scripts/start-pi-bash.sh new research
```

### Multi-pane workspace

```powershell
.\scripts\open-multi-pi.ps1 -Sessions 4
```

Supported values are 2–4. Four creates a 2×2-style pane arrangement. Three was used for the initial validation and left about 4.8 GB RAM free.

## Pi terminal behavior

Following Pi's Windows Terminal documentation:

- `Shift+Enter` is configured to send `CSI-u` input (`ESC [ 13 ; 2 u`) for reliable multiline editing.
- `Ctrl+Q` queues a Pi follow-up message.
- `Alt+Q` restores queued messages.
- `Alt+V` pastes clipboard text or images in native Windows Pi.
- `Ctrl+L` opens the model selector.
- `Shift+Tab` changes thinking level.
- `Alt+Shift+D` duplicates the current pane using Windows Terminal's existing binding.

The launchers set:

- `PI_CACHE_RETENTION=long`
- `EDITOR=notepad.exe`
- `VISUAL=notepad.exe`
- PATH entries for Pi, Bitwarden tools, Rust, Go, GitHub CLI, Tailscale, and WinLibs.

Pi's configured model-facing Bash remains:

```text
C:\Users\preem\.pi\agent\win-git-bash\bin\bash.exe
```

## Parallel-session workflow

1. Open **SimplyLucy Multi-Pi** from the Desktop.
2. Name each Pi session immediately, for example:
   - `/name lead`
   - `/name infrastructure`
   - `/name research`
   - `/name implementation`
3. Use `br ready` before claiming work.
4. Mark a claimed Beads task `in_progress` before modifying shared files.
5. Keep secrets in Bitwarden; never paste secrets into committed files or pane launch commands.
6. Use separate worktrees when multiple sessions will edit the same repository substantially.

## Verification performed

- Windows Terminal process started successfully.
- Three panes launched in one named Terminal window.
- Two PowerShell Pi launch roots and one Bash Pi launch root were observed.
- Each launcher created the expected Pi child process chain.
- Terminal settings remained valid JSON after merge.
- PowerShell and Bash launch scripts passed syntax validation.

## Rollback

To restore the original Terminal settings:

1. Fully close Windows Terminal.
2. Replace `settings.json` with `settings.json.pre-simplylucy.bak`.
3. Delete the two `SimplyLucy*.lnk` Desktop shortcuts if desired.
4. Uninstall Windows Terminal with:

```powershell
winget uninstall --id Microsoft.WindowsTerminal
```
