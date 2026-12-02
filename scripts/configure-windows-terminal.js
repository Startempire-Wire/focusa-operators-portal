const fs = require('fs');
const path = require('path');

const home = process.env.USERPROFILE;
const settingsPath = path.join(process.env.LOCALAPPDATA, 'Packages', 'Microsoft.WindowsTerminal_8wekyb3d8bbwe', 'LocalState', 'settings.json');
if (!fs.existsSync(settingsPath)) throw new Error(`Windows Terminal settings not found: ${settingsPath}`);
const backupPath = settingsPath + '.pre-simplylucy.bak';
if (!fs.existsSync(backupPath)) fs.copyFileSync(settingsPath, backupPath);
const settings = JSON.parse(fs.readFileSync(settingsPath, 'utf8').replace(/^\uFEFF/, ''));
settings.profiles ||= { defaults: {}, list: [] };
settings.profiles.defaults ||= {};
settings.profiles.list ||= [];
settings.actions ||= [];

const profiles = [
  {
    guid: '{c8db6a63-b786-4f1e-bb9d-84fa91d01a01}',
    name: 'SimplyLucy Pi (PowerShell)',
    commandline: `powershell.exe -NoExit -ExecutionPolicy Bypass -File "${home}\\SimplyLucy\\scripts\\start-pi.ps1"`,
    startingDirectory: `${home}\\SimplyLucy`,
    hidden: false,
    colorScheme: 'One Half Dark',
    tabTitle: 'SimplyLucy Pi — PowerShell',
    suppressApplicationTitle: false,
    font: { face: 'Cascadia Mono', size: 11 }
  },
  {
    guid: '{c8db6a63-b786-4f1e-bb9d-84fa91d01a02}',
    name: 'SimplyLucy Pi (Git Bash)',
    commandline: `"${home}\\.pi\\agent\\win-git-bash\\usr\\bin\\bash.exe" --login -i /c/Users/preem/SimplyLucy/scripts/start-pi-bash.sh`,
    startingDirectory: `${home}\\SimplyLucy`,
    hidden: false,
    colorScheme: 'One Half Dark',
    tabTitle: 'SimplyLucy Pi — Bash',
    suppressApplicationTitle: false,
    font: { face: 'Cascadia Mono', size: 11 }
  },
  {
    guid: '{c8db6a63-b786-4f1e-bb9d-84fa91d01a03}',
    name: 'SimplyLucy Git Bash',
    commandline: `"${home}\\.pi\\agent\\win-git-bash\\usr\\bin\\bash.exe" --login -i`,
    startingDirectory: `${home}\\SimplyLucy`,
    hidden: false,
    colorScheme: 'One Half Dark',
    tabTitle: 'SimplyLucy — Bash',
    suppressApplicationTitle: false,
    font: { face: 'Cascadia Mono', size: 11 }
  }
];
for (const profile of profiles) {
  const idx = settings.profiles.list.findIndex(p => p.guid?.toLowerCase() === profile.guid.toLowerCase() || p.name === profile.name);
  if (idx >= 0) settings.profiles.list[idx] = { ...settings.profiles.list[idx], ...profile };
  else settings.profiles.list.push(profile);
}

const shiftEnter = {
  command: { action: 'sendInput', input: '\u001b[13;2u' },
  keys: 'shift+enter'
};
const actionIdx = settings.actions.findIndex(a => a.keys === 'shift+enter');
if (actionIdx >= 0) settings.actions[actionIdx] = shiftEnter;
else settings.actions.push(shiftEnter);
settings.copyOnSelect = false;
settings.copyFormatting = 'none';

const temp = settingsPath + '.tmp';
fs.writeFileSync(temp, JSON.stringify(settings, null, 4) + '\n');
JSON.parse(fs.readFileSync(temp, 'utf8'));
fs.renameSync(temp, settingsPath);
console.log(JSON.stringify({ configured: true, settingsPath, backupPath, profiles: profiles.map(p => p.name) }));
