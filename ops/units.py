"""Render reviewable systemd units from absolute, explicitly supplied deployment paths."""
from pathlib import Path
import sys, re
out, root, node, user, homedir, runtime, backup, offsite = sys.argv[1:]
for x in sys.argv[1:]:
    if not re.fullmatch(r'[/A-Za-z0-9_.@:-]+', x) or '..' in x:
        raise SystemExit("Unrecognized deployment path")
out=Path(out)
app=root+'/live'
instance=root+'/installation'
base='focusa-operators'
defaults=f"""User={user}
Group={user}
UMask=0077
WorkingDirectory={app}
Environment=PATH={node}:/usr/local/bin:/usr/bin:/bin
Environment=HOME={homedir}
NoNewPrivileges=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectSystem=strict
ProtectHome=read-only
ProtectKernelModules=yes
ProtectKernelTunables=yes
ProtectControlGroups=yes
ProtectKernelLogs=yes
RestrictSUIDSGID=yes
LockPersonality=yes
LimitCORE=0
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6 AF_NETLINK
TasksMax=96
"""
def unit(suffix, desc, extra, command, start='', enabled='', deps=''):
    name=base+suffix
    text=f"""[Unit]
Description=Operators Portal — {desc}
After=network-online.target {deps}
Wants=network-online.target
{start}
[Service]
{defaults}{extra}
ExecStart={command}
{enabled}
"""
    (out/(name+'.service')).write_text(text)
def timer(suffix,desc,spec):
    (out/(base+suffix+'.timer')).write_text(f"""[Unit]
Description=Operators Portal — {desc}
[Timer]
{spec}
AccuracySec=3s
[Install]
WantedBy=timers.target
""")
unit('', 'private office with supervised replicas', f"""Type=notify
NotifyAccess=all
TimeoutStartSec=60s
TimeoutStopSec=15s
WatchdogSec=40s
Restart=always
RestartSec=3s
KillMode=mixed
ReadWritePaths={instance}
ReadOnlyPaths={instance}/bundle {instance}/install.json {instance}/feed
InaccessiblePaths=-{homedir}/.ssh -{homedir}/.config -/home/{user}/.ssh -/home/{user}/.config -{runtime} -/etc/wirebot -{homedir}/workspace
MemoryMax=768M""",f'{node}/node {app}/ops/service.mjs {instance}',
start=f'''Wants={base}-calendar.service {base}-activity.service
StartLimitIntervalSec=0''', deps=f'{base}-calendar.service {base}-activity.service',
enabled='[Install]\nWantedBy=multi-user.target')
unit('-calendar','owner calendar projection',f"""Type=oneshot
TimeoutStartSec=45s
RuntimeDirectory={base}-calendar
RuntimeDirectoryMode=0700
RuntimeDirectoryPreserve=yes
InaccessiblePaths=-{homedir}/.ssh -/home/{user}/.ssh -{runtime}
MemoryMax=384M""",f'{node}/node {app}/ops/calendar.mjs {instance}')
timer('-calendar','calendar refresh','OnBootSec=60s\nOnUnitInactiveSec=90s')
unit('-activity','read-only scoped run inventory',f"""Type=oneshot
Environment=OPENCLAW_STATE_DIR={runtime}
Environment=OPENCLAW_CONFIG_PATH={runtime}/openclaw.json
ReadWritePaths={instance}/feed
InaccessiblePaths=-{homedir}/.ssh -/home/{user}/.ssh -/home/{user}/.config -/etc/wirebot
MemoryMax=1100M
TimeoutStartSec=40s""",f'{node}/node {app}/ops/activity.mjs {instance}')
timer('-activity','refresh observed activity','OnBootSec=60s\nOnUnitInactiveSec=45s')
unit('-backup','durable state and release backup',f"""Type=oneshot
ReadWritePaths={backup}
InaccessiblePaths=-{runtime} -/etc/wirebot
TimeoutStartSec=300s
Nice=15
MemoryMax=512M""",f'/usr/bin/python3 {app}/ops/backup.py {root} {backup} {offsite}')
timer('-backup','daily recovery point','OnCalendar=*-*-* 10:15:00 UTC\nPersistent=true')
