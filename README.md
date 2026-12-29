# Device Manager

**A desktop app for running the tech side of an AV / broadcast show — network gear, IPs and VLANs, cables, patching, shop orders, case labels, crew and trucking schedules — synced with your ConnectCAD / Vectorworks drawing.**

![Device Manager — the paperwork a show runs on: IP schedule, pull sheet, projector setup sheet, loom stickers, truck load sheet, case labels](docs/images/hero.jpg)

Device Manager is the source-of-truth database for a show's network: every device, its ports, IP addresses, VLANs, MAC, location and notes. It pushes that data back onto your ConnectCAD drawing in Vectorworks, and helps with everything around it — purchasing/receiving, pull sheets, IP schedules, patching, printed road-case labels, projector and computer setup, and the crew and trucking schedule.

> **Beta software.** You're helping test it — thank you! Please report anything confusing or broken (see [Feedback](#feedback)).

---

## Download & install

Grab the latest installer from the **[Releases page »](https://github.com/gawad1234/vw-device-manager/releases/latest)**

| Platform | File | Notes |
|---|---|---|
| **macOS** (Apple Silicon — M1/M2/M3/M4) | `…​.dmg` | Intel Macs aren't supported yet. |
| **Windows** (64-bit) | `…​-setup.exe` | One-click installer. |

The app is **not code-signed** yet (that costs money we're skipping during the beta), so your OS will warn you the first time. This is expected:

- **macOS:** open the `.dmg`, drag **Device Manager** to Applications, then open it once, dismiss the warning, then go to **System Settings → Privacy & Security** and click **Open Anyway** (the button shows for about an hour after you try). If it says *"damaged and can't be opened,"* open Terminal and run:
  ```bash
  xattr -dr com.apple.quarantine "/Applications/Device Manager.app"
  ```
  then open it normally. You only do this once per install.
- **Windows:** run the installer; on the blue *"Windows protected your PC"* screen click **More info → Run anyway**.

**Updates are automatic.** When a new version is released, the app notices and offers it at the bottom of the sidebar and under **Settings → Updates** (Windows installs it for you; macOS opens the download page). You can also check manually there.

---

## What it does

Everything lives in **projects** — one `.vwdm` file per show, kept next to its `.vwx` drawing. Use the project menu at the bottom of the sidebar to make a new one, open another, or save a copy. The sidebar groups pages by job, and a **Prep / Program / Show** filter at its top picks how much of the app you see:

- **Prep** — building the show: the pages below, except Timecode, sACN, Status, Test patterns and Button layouts.
- **Program** — at the lighting desk: **Timecode**, **Fixtures**, **Universes** and **sACN**, plus **Test patterns** under **Video** and **Button layouts** under **Control**. A ▶ appears on the button while a song is playing.
- **Show** — running live: **Show › Status**, plus Devices, Configs and Patching.

**Network**
- **Devices** — every piece of gear, its ports, IPs, VLANs, MAC, type and location (Details / Ports / Connections tabs); the list shows each device's main VLAN and IP. Switches get management/OOB IPs, VLAN-only ports, LAGs and a generated NETGEAR config, including SNMP and syslog for your monitoring PC; **Program over USB…** types that config into the switch through its USB console *(beta)*. The app warns about duplicate IPs and IPs outside their subnet. The **IP sheet** view edits every IP and VLAN in one spreadsheet (paste a column from Excel). **Import ShowSandbox…** brings in a show planned in ShowSandbox: devices, network ports and IPs, cables and patching circuits. **Provisioning checklists** print a setup sheet per device with only the steps that apply to it (IPs per port, software, rack position…), from a step list you edit in Settings.
- **Subnets** (name, CIDR, VLAN, gateway) and **Configs** (a Hyper-V VLAN PowerShell script or JSON for the VLAN Manager host tool, which the Configs page saves to a folder for you).
- **Projectors** — Panasonic PT-RZ / PT-RQ setup: pick settings, save a command list for Panasonic's Multi Monitoring & Control, print a one-page-per-projector setup sheet. *(beta)*
- **Wallpapers** — branded desktop wallpapers per show computer.
- **Software** — a library of Windows installers with silent switches → a USB install kit per computer with a one-click `Install.bat`. *(beta)*

**Cables**
- **Cables** — cable bundles and the cables in them (type, color, length, endpoints, pulled/labeled). Export pull sheets, schedules and cable labels.
- **Patching** — import the drawing's circuit report (or start from a ShowSandbox show) and track patching per end, plus tested. Print **patch sheets**: one page per device listing every input and output with where it comes from and goes to (e.g. which server output lands on which matrix input), for anyone patching without the app.
- **Loom labels** — import a sticker sheet template (Word or PDF, e.g. OnlineLabels / Avery), design the sticker, and print one for each end of every cable in the looms you pick.

**Lighting** *(beta)*
- **Timecode** *(beta, Program mode)* — for an ETC Eos console: drop in a song, see its waveform and place a flag where each cue goes. Playing the song here fires each cue on the console over OSC (TCP 3032), and each flag's timecode is sent to the console. The song's title becomes the first cue's Scene when it's empty. Flag moves can be undone and redone, and the waveform zooms. **+ Create cue** makes an empty cue on the console with an optional name, then reads the list back to confirm the timecode took; that part is **not yet tested end to end on a real console**.
- **sACN** *(Program mode)* — listens to the lighting network and shows every system sending sACN (name, IP, the matching device from Devices), which universes each one sends, and a live 512-channel level grid per universe. Pick a universe from the list on the left and the network adapter to listen on. Listen-only: it never sends anything.
- **Fixtures**: the lighting rig (position, unit, type, mode, purpose, channel, universe/address, color, gobos, dimmer, circuit, user fields, notes) with **live two-way sync with Vectorworks Spotlight** through its Lightwright exchange file. **Universes**: what's patched where in each DMX universe, overlaps in red, and which DMX/sACN node from Devices each universe comes out of. **Fixture types**: DMX modes and footprints, shared by every show. Patch checks flag overlapping addresses, fixtures past 512, half-patched fixtures and universes with no node. Each fixture's mode and DMX footprint come from the drawing when Vectorworks sends them, and template holders aren't counted as fixtures.

**Video** *(Program mode)*
- **Test patterns** — PNGs at the exact pixel size of an LED wall (tile borders, tile numbers, the wall's name, and the planned data and power runs, worked out for you or drawn by hand) or a projector (grid, center cross, circle), with your show and company logos. Add moving horizontal and vertical scan lines and export a short looping MP4.

**Control** *(beta, Program mode)*
- **Button layouts** — design Stream Deck pages (text, colors, 7,000+ icons or your own folder of pictures, label strips) and export them as page files for Bitfocus Companion 4.0 or newer, or as PNGs for Bitfocus Buttons and other software. Actions are added in Companion. **Send devices to Companion** creates its connections (Companion 5.1 or newer) from the show's devices with their IPs filled in.

**Show** *(beta, Show mode)*
- **Status** — pings every device that has a main IP every 30 seconds and shows who is online and who is missing, with each device's config one click away.

**Paperwork**
- **Orders** — shop orders with equipment + cables, tracking **ordered vs. received**. Import from the drawing, paste from Excel, auto-add kits, and export **pull orders** and **receiving checklists** (PDF/Excel/CSV) in your own **export formats** — columns, header text, widths, text size, and a ready-made **Equipment list** layout with Old/New qty and a Balance column.
- **Paperwork** — every table-style export laid out by templates you control: pull sheet, cable schedule, device list, IP schedule, patch sheet, provisioning checklist, the load sheet's case list, the lighting reports and the order export formats. Choose and rename columns, drag any column edge to resize, section, sort, count, merge repeats; changes flow into the normal Export menus. Make your own templates from cables, devices, ports, cases or fixtures and export them as PDF, Excel or CSV.

**Schedule** *(beta)*
- **Crew**: a shared crew directory, a per-show date grid (working/off, call times, phases) with day-rate or hourly + overtime costs. **Trucking**: trucks and trips with addresses, dock slots, on-arrival contacts and the cases on board, plus printable **truck load sheets** for the shop.

**Packing**
- **Case labels** (templates on a freeform canvas, printed two-up on Uline S-19323) and **Cases** (what's in each road case → a label per case).

**Settings**
- Company + show branding, the **Paperwork header** (where the logos, names, title, date and a line of your own sit at the top of every PDF, plus an optional company-logo watermark), the **Table style** (one look for every Excel and PDF table: font, header colors, stripes, lines, padding), the shared library and the folder it syncs from, kits, the switch-config template and monitoring, the **Show Server** and updates. The sidebar's bottom shows whether the Show Server is on and any waiting update.

**Also**
- **Crew phone app** — the **Show Server** puts the show on the production WiFi: crew open it in a phone browser (or add it to the home screen) to receive orders, look up devices, tick off patching and print a cable's labels through VectorLabel.
- **Share a show with other computers** *(beta, view-only for now)* — other copies of Device Manager on the same network can **join** the show open on the host (sidebar project menu → *Join a show on the network…* lists the shows it finds on the network; pick one and enter the manager PIN) and see it update live.

📖 **New here? Start with the [Quick Start](docs/QUICK-START.md), then the full [User Guide](docs/USER-GUIDE.md).**

---

## A quick look

*All screenshots use a made-up demo show.*

| | |
|---|---|
| ![Devices: every device, port, IP and VLAN](docs/images/devices.jpg) | ![Synced onto the ConnectCAD drawing](docs/images/vectorworks-sync.jpg) |
| **Devices** — every port, IP and VLAN, with conflict warnings | **Vectorworks** — data pushed onto the ConnectCAD drawing |
| ![Subnets and a generated NETGEAR switch config](docs/images/networking.jpg) | ![Panasonic projector setup](docs/images/projectors.jpg) |
| **Networking** — subnets, VLANs and the switch config, written for you | **Projectors, wallpapers, install kits** |
| ![A sticker sheet printed with both ends of every cable](docs/images/loom-labels.jpg) | ![Patching from the circuit report](docs/images/patching.jpg) |
| **Loom labels** — a sticker for both ends of every cable, on real sticker sheets | **Patching** — tick off each end and test, from the circuit report |
| ![Case labels](docs/images/case-labels.jpg) | ![Crew schedule with costs](docs/images/crew.jpg) |
| **Case labels** — one for every road case | **Crew** — days, call times and what it costs |
| ![Truck load sheet](docs/images/load-sheet.jpg) | ![The Show Server on crew phones](docs/images/show-server.jpg) |
| **Trucking** — load sheets with the on-arrival contact | **Show Server** — the show on the crew's phones |
| ![Lighting fixtures synced live with Vectorworks Spotlight](docs/images/lighting.jpg) | ![The 512-address grid for a universe](docs/images/universes.jpg) |
| **Lighting** — the Spotlight rig, synced live both ways, Lightwright-style | **Universes** — every address, every fixture, overlaps striped red |
| ![Overlapping addresses flagged](docs/images/patch-checks.jpg) | ![A channel hookup with the company logo watermark](docs/images/lighting-paperwork.jpg) |
| **Patch checks** — modes and footprints from the drawing, overlaps flagged | **Paperwork** — hookups and patch lists with your letterhead and logo |
| ![Join a show found on the network](docs/images/join-show.jpg) | |
| **Sharing a show** — pick the host from *On this network*, no IP to type | |

---

## Syncing to Vectorworks

Device Manager is the database; a set of Python scripts run **inside Vectorworks** (Script Palette) to link ConnectCAD devices to rows in it and push the data onto the drawing. One-time setup and the full workflow are in **[vectorworks-scripts/README.md](vectorworks-scripts/README.md)**.

> The app can stay open while a sync script runs — it refreshes when the script writes.

**Lighting** syncs differently: turn on Vectorworks' Lightwright data exchange and Device Manager stands in for Lightwright, so fixture edits flow both ways live — no scripts. See [Lighting](docs/USER-GUIDE.md#lighting) in the User Guide.

---

## Documentation

- [Quick Start](docs/QUICK-START.md) — install and your first project in a few minutes.
- [User Guide](docs/USER-GUIDE.md) — every page and feature, exports, and troubleshooting.
- [Vectorworks sync](vectorworks-scripts/README.md) — the ConnectCAD ↔ app workflow.
- [Host tools](host-tools/README.md) — the Hyper-V **VLAN Manager** GUI for the Windows host.

## Feedback

Found a bug or have an idea? **[Open an issue »](https://github.com/gawad1234/vw-device-manager/issues/new)** — include what you did, what you expected, and what happened (a screenshot helps). Or just message Gabe.

## Legal

Device Manager is local-first and collects no data about you. Anything you type about other people (like the crew directory) stays in your own files. See the
[Privacy Policy](docs/PRIVACY.md) and [Terms of Service](docs/TERMS.md).

---

<details>
<summary><strong>For developers</strong></summary>

Electron + React + TypeScript (electron-vite). SQLite via Node's built-in `node:sqlite` (no native module). Data travels between machines over Dropbox; code + installers go through this GitHub repo and the app's auto-updater.

```bash
npm install
npm run dev            # run in development
npm test               # unit tests (Node's built-in runner)
npm run build          # typecheck + bundle

# installers (build OUTSIDE Dropbox, unsigned):
export CSC_IDENTITY_AUTO_DISCOVERY=false
./node_modules/.bin/electron-builder --mac --arm64 -c.directories.output=/tmp/vwdm-out
./node_modules/.bin/electron-builder --win  --x64   -c.directories.output=/tmp/vwdm-win
```

Architecture notes live in [CLAUDE.md](CLAUDE.md); the cross-machine handoff log is `../PROGRESS.md`.
</details>

## License

**Free to use, not for sale.** Licensed under the [Apache License 2.0 with the Commons Clause](LICENSE):
anyone may use, copy and change it, including for paid shows and at companies. **Nobody but the
author may sell it**, sell a hosted version of it, or charge for a product or service built mainly
on it. Because of the no-selling condition this is "source-available", not OSI "open source".
See also the [Terms of Use](docs/TERMS.md).
