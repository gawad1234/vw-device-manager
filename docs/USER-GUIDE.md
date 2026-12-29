# Device Manager — User Guide

The complete reference for beta testers. For a fast first run, see the **[Quick Start](QUICK-START.md)** instead.

## Contents

- [Core concepts](#core-concepts)
- [The sidebar and modes](#the-sidebar-and-modes)
- [Projects (the sidebar menu)](#projects)
- [Devices](#devices)
  - [Importing a ShowSandbox show](#importing-a-showsandbox-show)
  - [IP sheet (edit every IP at once)](#ip-sheet)
  - [Projectors (Panasonic)](#projectors)
  - [Wallpapers](#wallpapers)
  - [Software install kits (Windows)](#software-install-kits)
- [Subnets](#subnets)
- [Configs](#configs)
- [Schedule — Crew](#crew)
- [Schedule — Trucking](#trucking)
  - [Truck load sheets](#truck-load-sheets)
- [Cables](#cables)
  - [Loom labels (sticker sheets)](#loom-labels)
- [Lighting](#lighting)
  - [Live sync with Vectorworks Spotlight](#live-sync-with-vectorworks-spotlight)
- [Timecode (Eos)](#timecode)
- [sACN monitor](#sacn)
- [Show status](#show-status)
- [Test patterns](#test-patterns)
- [Button layouts (Bitfocus Companion)](#button-layouts)
- [Patching](#patching)
- [Orders](#orders)
  - [Auto-add kits](#auto-add-kits)
  - [Export formats](#export-formats)
- [Paperwork](#paperwork)
- [Labels](#labels)
- [Cases](#cases)
- [Show Server](#show-server)
  - [Sharing a show with other computers](#sharing-a-show-with-other-computers)
- [Settings](#settings)
- [Updating the app](#updating-the-app)
- [Syncing to Vectorworks](#syncing-to-vectorworks)
- [Troubleshooting](#troubleshooting)

The left sidebar groups pages by job: **Network** (Devices, Subnets, Configs, Projectors, Wallpapers, Software), **Cables** (Cables, Patching, Loom labels), **Lighting** (Fixtures, Universes, Fixture types), **Paperwork** (Orders, Paperwork), **Schedule** (Crew, Trucking) and **Packing** (Case labels, Cases), with **Settings** at the bottom. Five more pages, **Timecode**, **sACN**, **Show status**, **Test patterns** and **Button layouts**, live in the [modes](#the-sidebar-and-modes). Every button and row can be reached with Tab, and Enter opens a row.

---

## Core concepts

- **Project** — one `.vwdm` file per show. It holds all your devices, subnets, cables, orders, label templates and cases. It's a plain SQLite database. Keep it **next to the show's `.vwx` drawing with a matching name** (`Gala.vwx` → `Gala.vwdm`) so the Vectorworks scripts find it.
- **Source of truth** — the app is the authority for network data. The Vectorworks sync pushes *from* the app *onto* the drawing (the one exception is the device *name*, read from the drawing once when you first link a device).
- **Shared library** — things you reuse every show live in one shared library across *all* your projects: network signal types, cable types, device categories, auto-add kits, your company branding, the switch-config template, the software library and the crew directory. Show branding (show name/logo) is per project.
- **Dropbox sync** — projects live in Dropbox and move between your computers automatically. **Don't edit one project on two machines at once.** The app and the Vectorworks sync scripts *can* have the same project open together — the app refreshes itself when a script writes — but keep a project you're actively editing in a stable folder so Dropbox doesn't roll it back mid-sync.

---

## The sidebar and modes

At the top of the sidebar a **Prep / Program / Show** filter picks which pages the sidebar lists. Pick one with a click or the arrow keys. The app remembers your choice.

- **Prep** — building the show. Every page in the groups above, except Timecode, sACN, Show status, Test patterns and Button layouts.
- **Program** — at the lighting desk: [Timecode](#timecode), Fixtures, Universes and [sACN](#sacn), plus [Test patterns](#test-patterns) under **Video** and [Button layouts](#button-layouts) under **Control**. A **▶** shows on the Program button while a song is playing, so you can see it from another mode.
- **Show** — running live: [Show status](#show-status), Devices, Configs and Patching.

If something opens a page the current mode doesn't list, the app switches mode and says so.

The rest of the sidebar:

- Each page has an icon. The collapse button at the top folds the sidebar into a narrow icon rail; hover an icon for its name.
- At the bottom, a card shows whether the [Show Server](#show-server) is on and how many are signed in, with **Start** when it's off. Click it to open its settings.
- When an update is waiting, a card shows **vX available** (click to open **Settings → Updates**) or **vX ready** with **Restart**.
- The project menu (see below) and **Settings** sit at the very bottom. There's no status bar at the bottom of the window any more.

Page headers keep the main button on the right. Less-used actions sit in a **⋯** menu, for example **Import ShowSandbox…** on Devices and **Clear all patching…** on Patching. Errors show under the field they're about. Tables are denser.

---

## Projects

The project menu at the **bottom-left** of the window, in the sidebar footer, manages projects:

- **New** — start an empty project.
- **Open…** — open an existing `.vwdm` file.
- **Recent** — jump back to a project you've used.
- **Save a Copy As…** — write the current project to a new file (this is how you first place a project next to its drawing).

The name of the open project shows on that menu button. Switching projects just reopens the app's data from the other file — your per-machine list of recent projects is stored locally, not in the project, so absolute paths never clash between your Mac and PC.

---

## Devices

The heart of the app: every piece of networked gear.

**A device has:** a name, a type (e.g. switch, converter, camera), a MAC address, a location, a category, notes, and one or more **ports**.

**The device window has three tabs** so it doesn't turn into one long scroll:
- **Details** — name, MAC, category, the switch checkbox (with management/OOB IPs) and notes. Type and location show read-only when they come from the drawing.
- **Ports (N)** — the ports and their IPs/VLANs (below).
- **Connections** — this device's patching circuits (see [Patching](#patching)).

Unsaved edits on one tab are kept when you switch tabs, and **Save changes** saves all of them.

**Ports** carry the network info (IP + VLANs live on the *port*, not the device):
- **Label** — the jack name.
- **IP address** — validated as you type.
- **Untagged VLAN** — the native network on that jack.
- **Tagged VLANs** — trunked networks on that jack.

**Switches:** flag a device as a switch and it gains device-level **Management IP** and **Out-of-band (OOB) IP** fields, and its ports become VLAN-only (no per-port IP — switch ports just carry VLANs).
- Each switch port shows its number on the switch, like *1/0/2*. Jacks marked **Not needed** take no number, since they may not be LAN ports at all, so the ports after one move up. Check this against the switch if a jack marked Not needed is a real port.
- A generated config starts with `! CHECK:` lines if anything needs a look, such as a bad VLAN or a management IP outside every subnet. Those settings are left out rather than guessed.
- Each switch port shows (read-only) the device that's patched into it and that device's VLAN, from the Patching data.
- **LAG** — give several switch ports the same LAG name and they collapse into one combined interface: set the untagged + tagged VLANs once and they apply to every member.
- **Switch configs (beta)** — the app can generate a full, uploadable **NETGEAR M4350** startup config per switch (show VLANs, LAGs, per-port VLANs, management IP, name) from your house template in **Settings → Switch config generator**. It's on that switch's page in the [Show Server](#show-server), with **Copy** and **Download .cfg**. Verify it on a non-production switch first.
  - **Program over USB (beta)** — open the switch in Devices and click **Program over USB…** in the dialog's footer. Plug the switch's USB console into the computer, click **Connect and program…** and pick its port. The app logs in with the user and password the switch has *now* (blank on a reset switch), types the config line by line, stops at the first line the switch rejects (or lists them all if you tick **Keep going**), then saves it to the startup-config. Typing a config **adds to** what's on the switch, so factory-reset a used switch first. NETGEAR M4250/M4300/M4350 consoles need the **Silicon Labs CP210x USB console driver** (from NETGEAR's support page for the model) on Mac and Windows.

**Validation / warnings** happen automatically:
- **Duplicate IP** — if an IP is already used elsewhere, you're warned (a hard duplicate is rejected).
- **IP outside subnet** — if a port's IP isn't inside its untagged subnet's CIDR, you're warned.

Device **type** and **location** are usually owned by the drawing (read-only in the app) once a device is linked from ConnectCAD.

### Importing a ShowSandbox show

Planned the rig in **ShowSandbox**? Bring it in instead of typing it again: on **Devices** open the **⋯** menu, choose **Import ShowSandbox…** and pick the show's `.json` file (ShowSandbox keeps them in `~/Library/Application Support/ShowSandbox/shows/`; in the file picker press ⌘⇧G and paste that path).

What comes in:
- **Devices** — named by their ShowSandbox **ident** (SW1, CON1…), or their label if they have none, with type (make + model) and location (rack, or position). A device whose category has *switch* in it comes in as a switch.
- **Network ports** — every RJ45 / etherCON jack (or any jack with an IP), with the IP ShowSandbox assigned.
- **Subnets** — the VLAN subnets you changed in the show's settings, with their VLAN tags. IPs on ShowSandbox's built-in default subnets come in without a VLAN unless the project already has a matching subnet.
- **Cables** — one per connection, in a bundle named after its loom (e.g. *FOH-STAGE LOOM*), or *<rack> INBOARD* for a cable that never leaves its rack. Non-network jacks (XLR and so on) are written in the cable's notes, e.g. *From: OUT 1 · To: IN A*.
- **Patching circuits** — one per connection, with cable number, signal, and each end's device, socket, connector, rack and U (see [Patching](#patching)). A cable drawn backwards in ShowSandbox (input to output) is turned round so the output is the source.

**Importing again is safe.** Everything is matched by name, and an existing row only has its *empty* fields filled — MACs, IPs, notes and pulled / labeled / patched ticks you've entered are never overwritten, and nothing is deleted. A summary lists what was added and anything to check (such as an IP already used by another device).

**With the drawing:** name your ConnectCAD devices like the ShowSandbox idents. **Link Selected** in Vectorworks then picks up the imported devices and ports by name instead of making duplicates.

### Provisioning checklists

A setup sheet per device for the tech prepping it. On the Devices tab open **⋯ → Provisioning checklists…**, tick the devices and choose **PDF**, **Excel** or **CSV**: one page per device, its steps sectioned by phase (Receive & inspect, Firmware / OS / software, Display & output, Network, Device-specific config, Labeling, Burn-in / test, Rack install, Final sign-off), each with a box, an initials blank or a write-in line.

**Only steps that apply print.** Each step has a trigger that reads the device: *Per port with IP / VLAN* gives one line per port (`NIC 1: 10.0.1.5 (Media) VLAN 10`), *Per software install* one per installer, *Per patch connection* one per patched socket, *Per rack position* the rack/U from Patching, and so on. A phase with nothing in it is left off.

**Edit the steps** in **Settings → Provisioning checklist** (shared by every show): phase, step name, trigger, detail text, sign-off type and the device categories it applies to (blank = every device). In the detail, `{port}`, `{ip}`, `{vlan}`… are filled in (each trigger lists its fields), and a `[bracketed part]` drops out when its fields are empty. **Reset to defaults** brings back the built-in steps. The page layout (columns, text size) is the *Provisioning checklist* template in [Paperwork](#paperwork); the header and table style are the same as every other PDF.

### IP sheet

Switch the Devices page from **List** to **IP sheet** (top right) to edit every IP in one spreadsheet: one row per port, with the device, category, port, **IP address**, **VLAN (untagged)** and **Main** ★. Switches add a **Mgmt** and an **OOB** row for their device-level IPs; their ports show VLAN only.

- Click a cell and type — it saves when you leave the cell. **Enter** / **↓** and **↑** move down and up the column, **Esc** undoes a change you haven't left yet.
- **Paste from Excel:** copy a column of IPs (or IPs plus a VLAN column) and paste into a cell — it fills down from there, skipping rows that can't take a value. VLANs match by number (`20`), name (`Dante`) or `20 · Dante`.
- The same checks as the device window run on every save: a duplicate IP is refused and an IP outside its VLAN's subnet gets a warning — both show in the **Check** column and turn the cell red or amber.
- Search and the category filter work as in the list. Unused jacks are hidden unless you tick **Show unused jacks**. Click a device name to open its window (tagged VLANs, LAGs and the rest are edited there).

**Exports** (Devices → **Export ▾**): the **Device list** (name · location · main VLAN · main IP, grouped by category) and the **IP schedule** (every port), each in PDF / Excel / CSV. Their columns come from [Paperwork](#paperwork) templates — **Edit layout…** in the menu opens one.

### Projectors

**Network → Projectors** sets up **Panasonic PT-RZ / PT-RQ** laser projectors. *Beta — the commands haven't been tested on a real projector yet.*

1. **+ Add projector…** — pick the device, then its **Model**.
2. Tick the settings you want changed and pick values. They're grouped as **Network Settings** (projector name, projector ID), **Signal Settings** (input, startup input, backup input, auto switch, startup logo, back color), **Installation & Lens** (projection method, lens model, position in the array, lens-memory names), **Light Settings** (operating mode, light output, standby mode, brightness control), **Picture Settings**, **Shutter Settings** and **Edge Blending**.
3. **Save command list…** writes a CSV that Panasonic's free **Multi Monitoring & Control Software** loads (*Create command list → Read file*) and sends to the projector.

✋ marks settings Panasonic has **no command** for — the **IP address, subnet, gateway and projector name** have to be set at the projector menu or with Panasonic's *Projector Network Setup Software*.

**Projector setup sheet** (Projectors → **Export ▾**, PDF / Excel / CSV): one page per projector — model and name on top, then a **Network Settings** table (IP address, subnet, router, projector ID — from the device's ports) and a table for each other section you used. Hand it to whoever is at the projector.

> Commands come from Panasonic's PT-RQ32K / RQ22K / RQ13K-family command list; not every option exists on every model. Try a command list on one projector before a show.

### Wallpapers

**Network → Wallpapers** makes branded desktop wallpapers for show computers: your **show logo** centered, the **computer's name** under it and your **company logo** top-right, on a color you pick for that computer.

**+ Add computer…**, set its color, add its displays (width × height — mark a display **Black** for a plain black background), then **Generate wallpapers…** and pick a folder. You get one PNG per display, or tick **Combine displays** for one image spanning all of them (for Windows).

### Software install kits

**Network → Software** builds a USB-ready install kit per computer, so setting up show machines is "plug in, double-click, walk away". *Windows only for now; beta.*

1. **Software library…** — add each Windows installer (`.exe` or `.msi`) with **Browse…**. The name fills in from the file, and the **silent install switches** start from a guess (`/qn /norestart` for an .msi, `/S` for an .exe); the **Presets** menu has MSI, Inno Setup, NSIS, InstallShield and generic `/quiet`. The library is shared by every show.
2. **+ Add computer…** and tick the software it needs.
3. **Build install kit…** — pick a folder (e.g. a USB stick). You get **`<Computer> Setup/`** with:
   - `installers\` — just that computer's installers,
   - **`Install.bat`** — double-click this on the computer,
   - `Install.ps1` — what it runs: asks for admin once, installs each program silently in order, writes `install-log.txt` next to itself and shows an OK / restart needed / FAILED summary.

Tips:
- Silent switches aren't standard — every vendor picks their own installer builder. Check each one on a spare machine before the show; some programs need a license key or have no silent mode.
- The library stores **where each installer is on this computer**, and the kit copies from there — build kits on the machine that has the installers (a path picked on the Windows PC won't exist on the Mac). If a file is missing, nothing is copied and the app lists what's missing.

---

## Subnets

Your networks — each doubles as a VLAN/network definition:

- **Name**, **CIDR** (e.g. `10.0.20.0/24`), **VLAN** tag, **Gateway**, **Notes**.
- Click a subnet to edit it; **Delete subnet** is in its form.

Subnets are what ports reference for their untagged/tagged VLANs, and they drive the IP-outside-subnet checks and the **Configs** VLAN script generator.

---

## Crew

**Schedule → Crew** books crew on the show and works out what they cost.

**Crew directory…** — your people, shared by every show: name, role, phone, email, notes and how they're paid — a **day rate**, or **hourly with overtime** (after N hours a day, at a multiplier such as 1.5×). The directory is stored only in your library file on your own computer / Dropbox — it's never uploaded anywhere or put in the project file.

**On the Crew page:**
1. Set the show's **From** and **To** dates.
2. **+ Book crew…** adds a person; their default rates are copied in and you can change them for this show (click their name).
3. Fill in the grid — click a day to set **Working / Off / Clear** and the **call** and **end** times (an end before the call runs past midnight). *Copy times to all their work days* saves retyping.
4. The **Phase** row tags each date (Load-in, Tech, Show, Strike… — or type your own).

The right-hand columns total **days**, **hours** (with overtime) and **cost** per person, and the bottom row totals the show. Hourly crew with a work day that has no times get a ⚠ — those days can't be costed until you add times.

---

## Trucking

**Schedule → Trucking** plans the show's trucks and every run they make.

- **Trucks** — name, vendor, size (e.g. *26′ box*), cost and contact, with a cost total.
- **Trips** (**+ Add trip**) — type (delivery, load-in, load-out, return), truck, date, status (planned / confirmed / done), **from → to** with the **pickup and delivery addresses**, depart and arrive times, the **dock slot** at the destination, the driver and their phone, **who to contact on arrival** (name + phone), notes, and which **packed cases** ride on it (ticked from your [Cases](#cases)).

The trips list is sorted by date and time.

### Truck load sheets

A printable sheet for the shop — one page per trip:
- the trip type and date, truck, vendor, size and status,
- **Pick up** and **Deliver to** boxes with the full addresses, times and dock slot,
- a highlighted **"On arrival, contact …"** line,
- the driver,
- every case on the truck — case name, description, contents — with a **Loaded ☐** box, and a case count,
- the trip notes and **Loaded by / Date & time / Received by** sign-off lines.

**Save & print load sheet** (in a trip) prints that trip; **Print all load sheets** (on the Trucking page) prints every trip, one per page. A case's description is its *Description* field if it has one, otherwise its other fields. The case table's columns come from the **Truck load sheet** template on the [Paperwork](#paperwork) page (**Edit load sheet layout** on the Trucking page) — add a column for any case field, such as Weight.

---

## Cables

Manage cable bundles and the individual cables inside them.

- A **bundle** has a name, **color**, from/to location, **length** (shared by every cable in the bundle — they run together), and notes.
- A **cable** has a name, cable **type** (from the shared library), **pulled** / **labeled** checkboxes, notes, and **source/destination endpoints**. An endpoint links to a device (and optionally a port), or is free text.

**Exports** (via the **Export ▾** menu):
- **Pull sheet** — PDF/Excel/CSV checklist for pulling cable.
- **Cable schedule** — the full run list.

Both are laid out by their [Paperwork](#paperwork) templates — **Edit layout…** in the menu opens one.
- **Cable labels** — printable labels in two styles: **cards** and wrap-around **flags**.

### Loom labels

**Cables → Loom labels** prints a sticker for each end of every cable in the looms you pick, straight onto manufacturer sticker sheets (e.g. OnlineLabels, Avery).

1. **Import sticker template…** — pick the manufacturer's **Word (.docx or older .doc)** or **PDF** template for your sheet. The app reads every label's exact position and size (e.g. *OL25: 80 labels, 1.75″ × 0.5″*) and shows the sheet. Sheet types are shared by every show.
2. **Design** — each new sheet type gets a starting design (a bundle-color bar, the cable name, and *this end → other end*). **Edit design…** opens the same freeform designer as case labels, sized to the sticker. Type fields into text: `{Cable}`, `{This end}`, `{Other end}`, `{From}`, `{To}`, `{Type}`, `{Length}`, `{Bundle}`, `{End}` (A or B), `{Gender}` (on cables whose type has *XLR* in its name: **M** on the source end's sticker, **F** on the destination end's; blank otherwise), `{Notes}`, `{Show}`. Any color can be set to **Bundle color** so stickers match the loom.
3. **Print** — tick the looms, choose **stickers per cable** (2 = one for each end: the first sticker's `{This end}` is the cable's From end, the second's is its To end), and click a sticker in the sheet preview to **start there** (so half-used sheets aren't wasted). **Print stickers…** saves a PDF at the sheet's exact size; tick **Mark these cables Labeled** to check them off.

**Lining up with your printer:** **Print test page…** prints the label outlines (numbered) on plain paper. Hold it over a sticker sheet against the light; if it's off, set **Nudge right / Nudge down** (in inches) and test again. The nudge is saved per sheet type. When printing the PDF, choose **Actual size / 100%** (not "fit to page").

---

## Configs

Builds a **Hyper-V VLAN trunk** for a Windows host — one untagged (native) adapter plus one per tagged VLAN, each with its own IP — so the host's virtual switch matches the show's VLANs. Build the VLAN list by hand or pull it from the project's subnets, then either:

- **Generate script…** — a ready-to-run PowerShell `.ps1` you run on the host (as admin).
- **Export JSON…** — a config file for the standalone **VLAN Manager** tool.

### VLAN Manager (host tool)

For a GUI instead of a script, Device Manager carries a small Windows **VLAN Manager**. Click **Save VLAN Manager…** on the Configs page and pick a folder: it writes a **VLAN Manager** folder with two files (`VlanManager.ps1` and `Apply-VlanConfig.ps1`). Copy that folder to the Hyper-V host (keep the two files together) and right-click **`VlanManager.ps1` → Run with PowerShell**. It asks for administrator rights itself. Use it to:

- **see the VLAN adapters that are there right now,**
- add / edit / remove them (an adapter you remove is deleted from the host at the next Apply),
- **Preview** the planned changes, including IPs and gateways, then **Apply** them live (idempotent, with retries),
- **Teardown** the switch + adapters.

Tie it to Device Manager with **Export JSON…** here → **Load config…** in the tool. Setup and full instructions are in [`host-tools/README.md`](../host-tools/README.md).

> Both the generated script and the tool need Windows 10/11 Pro+ with Hyper-V, and administrator rights.

---

## Lighting

*(beta)* The **Lighting** group in the sidebar tracks a lighting rig, Lightwright-style. Fixtures come from your Vectorworks Spotlight drawing (see [live sync](#live-sync-with-vectorworks-spotlight) below) and are stored in the show's project file.

**Fixtures** — the rig, grouped by hanging position and sorted by unit number. **Sort by channel** flips it into a channel hookup. Columns: unit, type (and mode), purpose, channel, universe/address (shown as `1/101`), color, gobo, dimmer and notes. Click a row to edit every field: position, unit, instrument type, mode, purpose, channel, universe + address, color, gobo 1/2, accessories, wattage, dimmer, circuit name/number, mark, user fields 1–6 and notes. **Notes** stay in Device Manager; everything else is sent to the drawing. **Mode** comes from Vectorworks when the drawing sends it (the box is greyed out, marked *from Vectorworks*); otherwise you set it here and it stays in Device Manager.

Accessories drawn as lighting devices (template holders and the like, *Static Accessory* in Vectorworks) aren't counted as fixtures: the list says how many were left out, and they're skipped on the Universes page and in lighting paperwork. They still sync, so nothing in the drawing is lost.

**Patch checks** — a **To check** count in the header (click it to jump to the first one), with a **!** on each affected row and the reason right under it. Warnings about a whole universe are listed under the table:
- two fixtures whose address ranges **overlap** in the same universe,
- a fixture that **runs past address 512**,
- a fixture with a **channel but no address** (or an address but no channel),
- a fixture type whose **footprint isn't known** yet (it's counted as 1 address until you set it). When Vectorworks sends a fixture's **DMX Footprint**, that number is used instead,
- a universe in use that **isn't linked to a DMX node**.

Several fixtures on one channel is normal, so that isn't flagged.

**Universes** — one card per universe in use: how many of its 512 addresses are used, a **grid of all 512 addresses** that fills in with each fixture (each in its own color, its channel on its first address, overlaps striped red, hover an address to see who is on it), and the fixture list with address ranges. Pick the **DMX node** (any device from Devices — e.g. an sACN/Art-Net node) the universe comes out of, and type its port or label.

**Fixture types** — every instrument type in the rig, with its **modes** and how many DMX addresses each takes (**footprint**). The overlap check needs these. Fixture types are shared by every show, so you set a type up once. A type with a single mode doesn't need a mode chosen on each fixture.

Lighting paperwork (channel hookup, instrument schedule, patch, color and gobo lists) is made on the [Paperwork](#paperwork) page.

### Live sync with Vectorworks Spotlight

Device Manager talks to Vectorworks the way **Lightwright** does, through the data exchange file Vectorworks keeps beside the drawing (`MyShow.vwx` → `MyShow.xml`). No scripts are needed.

1. In Vectorworks: **Spotlight preferences → Lightwright**, turn on the data exchange and tick the fields to share (channel, purpose, address, color, gobos, position, unit number…). Also tick **Fixture Mode** and **DMX Footprint** so each fixture's mode and real channel count come across.
2. Keep the show's project beside the drawing with the same name (`MyShow.vwdm`). Device Manager finds `MyShow.xml` on its own; **Choose file…** points it at a different one.
3. On **Lighting → Fixtures**, tick **Live sync with Vectorworks**.

Then:
- When the drawing opens, Vectorworks sends the whole rig (this can take a few minutes) and the fixtures appear.
- Edits in Vectorworks arrive in the app on their own.
- Edits in the app are sent to Vectorworks a moment after you save; it applies them within about a minute or two. The sync bar shows **waiting for Vectorworks** until it has.

Good to know:
- **The drawing decides which fixtures exist.** Add and delete fixtures in Vectorworks; a fixture removed from the drawing is removed from the app at the next full export.
- Sync runs only on the computer that has the show open. Computers that [join the show](#sharing-a-show-with-other-computers) see the fixtures but don't sync.
- Vectorworks has to be running with the drawing open to pick up the app's edits; until then they wait.
- Don't run real Lightwright on the same drawing at the same time — both would answer the same exchange file.

---

## Timecode

*(beta)* **Program › Timecode** is for an **ETC Eos** console. Drop in each song, put a flag on its waveform for every cue, and play the song here: the app fires each cue on the console as the song passes its flag. Pick **Program** in the sidebar's [mode filter](#the-sidebar-and-modes) to see it.

**Connect.** Type the console's IP into **Console IP** and click **Connect**. The app talks to Eos over OSC on TCP port 3032 and shows the console's version once it's connected. Pick the **frame rate** (24, 25 or 30 fps).

**Add songs.** Drop audio files on the page (WAV, MP3, AIFF) or click **+ Add songs…**. Each new song gets the next hour of timecode. The audio is copied into a `<project> Audio` folder beside the project file. **Save a Copy As** copies that folder too; if you rename or move a project in Finder/Explorer, rename or move its Audio folder with it. For each song you can set:

- **Starts at** — the song's first timecode. Flags keep their place in the song when you change this; only their timecodes shift. It doesn't rewrite the console yet.
- **Cue list** — the console cue list its cues are in.
- **Delete song…**

If two songs overlap on the same cue list, a warning says so.

**Flags.** Each flag is one Eos cue on the waveform, with its timecode. Drag a flag to move it. The timecode on the flag and in the **Cues in this song** table follow live, and when you let go the new timecode is sent to the console if the cue is already there. **Cmd+Z / Cmd+Shift+Z** (**Ctrl+Z / Ctrl+Y** on Windows) undo and redo flag moves, and the console follows. You can also type a flag's timecode in the cue table and press Enter; that works like a drag (undo, console update). The **−** and **+** buttons, or a pinch on a trackpad, zoom the waveform from 1× to 16×, so close-together flags are easy to pull apart. The **×** in the cue table removes a flag; the cue stays on the console. On a tall enough window the waveform and transport stay in view while you scroll a long cue table.

Get flags in two ways:

- **Sync from console** reads the cue list. Cues that already have a timecode get flags. Cues without one are listed under **On the console, no timecode yet**: move the playhead to where the cue goes and click **Place at …**.
- **+ Create cue** makes a new empty cue (no levels) on the console and puts its flag here. It starts at the playhead and the next free cue number; change either first if you like. Type a **Name** to label the cue on the console too. Afterwards the app reads the cue list back and tells you if the cue or its timecode didn't stick.

- **+ Add note** puts a note flag on the waveform, labelled with the **Name** you type. Notes are for you only: they're never fired or sent to the console.

> **+ Create cue is not yet tested end to end on a real console.** The rest was tried on ETCnomad, but check the cue it makes on your console before relying on it, and try it on a scratch show first.

The **Console** column shows each cue's state: **On console**, **Created · empty**, **New here** or **Not on console**.

**Scene.** The song's title (trimmed) is written to the first cue's **Scene** on the console, only when that cue's scene is empty. A scene you typed on the console is never changed. To set any cue's scene yourself, type it in the table's **Scene** column; it's sent to the console when you leave the field.

**Play it.** **Play** and **Pause** run the song on this computer. Click or use the arrow keys on the waveform to move the playhead, or type a timecode into the clock and press Enter. **Arm: fire cues** turns on firing; it needs a console connection. While **Armed**, turn off the console's own timecode input for that cue list so no cue fires twice. The page keeps playing if you switch to another page or mode, and keeps its song, zoom and undo history when you come back.

---

## sACN

**Program → sACN** listens to the lighting network from this computer and shows what's on it. It only listens; it never sends anything to the network or the console.

- **Network adapter** — which of this computer's network connections to listen on (e.g. `en0 — 10.101.1.5`), or **All adapters**. With one adapter picked, sACN from other networks is ignored. The choice is remembered on this computer; if that adapter isn't connected, the page listens on all of them.
- **Sources** — every system sending sACN: its name, IP address, the device from [Devices](#devices) with that IP, the universes it's **sending** right now and the ones it **announces** (sACN universe discovery, sent by Eos, grandMA and most consoles).
- **Universes** — a list on the left: each universe, who is sending it and how many channels are up. Universes the app is listening to but nobody is sending show as **silent**. Click one to see its sources (name, IP, priority, packets per second, *in control* when two systems send the same universe — the highest priority wins) and a **grid of all 512 channels** with their live levels. **Show levels as %** switches between percent and 0–255; hover a channel for both.

Which universes it hears: every universe patched in this show, plus any universe a console announces. If a source doesn't announce its universes, type them in **Also listen to universes** (e.g. `1-8, 20`).

If another program on this computer already holds the sACN port (5568), the page says so instead of showing data. Close that program, or leave the page and come back.

---

## Show status

*(beta)* **Show › Status** shows what's answering on the network while the show runs. This computer pings every device that has a main IP, every 30 seconds while the page is open. **Check now** pings right away.

- Tiles at the top count **Devices online** and **Not answering**.
- The table lists each device with its IP, when it was last **Seen**, and a status: **Online**, **Missing** or **Not checked yet**.
- Type a name, IP or MAC in **Pull up a config** to narrow the list, then click **Config…** on a row to open that device.

The pings are ordinary ping requests to addresses already in the project. See the [Privacy Policy](PRIVACY.md).

---

## Button layouts

*(beta)* **Program › Control › Button layouts** designs pages of buttons for a Stream Deck or another surface, to use in **Bitfocus Companion** 4.0 or newer. Click **+ Add page**, name it and pick the surface, or type your own columns and rows. Dials and touch strips aren't laid out.

- Click a button to change its text, text size, colors and icon. **Shift-click** selects more, so one change applies to all of them. Drag a button to move it or swap it with another.
- **Find an icon** searches more than 7,000 [Material Design Icons](https://pictogrammers.com/library/mdi/), or use your own picture.
- **Your icons**: click **Choose folder…** and pick a folder of PNG, SVG, JPG or WebP pictures, such as buttons you already made. They appear above the built-in icons, subfolders included, and **Find an icon** searches both. The app only reads the folder. A picture you use is copied into the show, so changing the file later doesn't change the button. Each computer picks its own folder.
- **Picture covers the whole button** draws the picture full size with the text on top, for a finished button or a blank one with an empty label. Untick it to shrink a logo and leave room for text.
- **Label strip** adds a colored bar across the bottom, behind the text. Companion still draws the text, in its own font, so you can change it there. Text size 14 fits one line.
- An SVG that uses a font this computer doesn't have shows another font. Use a PNG of it instead.
- **Stream Deck Studio** pages are 18 columns wide because Companion counts the two dials as the first and last column. **Studio with an XL below** is for an XL set to start at row 2 in Companion.
- **Does** makes a button Companion's own **Page up**, **Page number** or **Page down** button.
- Text can hold a Companion variable, such as `$(internal:time_hms)`. Companion shows its value; the preview here shows its name.

**Into Companion** — **Save & export for Companion…** writes a `.companionconfig` file for the page (**Export all for Companion…** writes one per page). In Companion, open **Import / Export**, choose the file and pick the page to put it on. Then add each button's actions in Companion.

> Importing replaces the **whole page** in Companion, including actions already on it. Finish the look first, or import onto a new page.

**Devices as connections** — **⋯ → Send devices to Companion…** creates a Companion connection for each device you tick, with its IP filled in. It needs Companion 5.1 or newer.

1. In Companion, open **Settings › Protocols › REST API**, turn it on and add an API key with the **connections** and **write** permissions.
2. In the app, type Companion's address (port 8000 unless you type another), paste the key and click **Check Companion**.
3. Check the module picked for each device. It's a suggestion from the device's name and type; choose another, or **None**.
4. Click **Send**. Companion downloads a module the first time it's used, so that computer needs internet then.

The address sent is the device's main IP (a switch's management IP). Logins and passwords are never sent: add them in Companion, where the list says so. A device that already has a connection with the same name isn't added twice, and a different IP typed in Companion is only replaced if you tick that row. Modules on the list: Panasonic projectors, AJA HELO and KUMO, NETGEAR AV Line, Adder XDIP, ETC Eos, Disguise (OSC), Blackmagic ATEM and Videohub, Lightware, NovaStar, QLab, APC and PJLink. Decimator converters and the NovaStar MCTRL R5 aren't covered.

**Into Bitfocus Buttons or other software** — Buttons can't import a single page. **Save & export pictures…** saves every button as a 288 × 288 PNG, plus its icon alone on a transparent background, to use as images there.

---

## Test patterns

**Program › Video › Test patterns** makes PNG images at the exact pixel size of an LED wall or a projector, to play from your media server. Click **+ Add pattern**, fill it in while the preview updates, then **Save & export PNG…**. **Export all PNGs…** on the page saves every pattern in the show to one folder.

**LED wall** — enter the wall's name, tiles across and down, and pixels per tile (from the tile's spec sheet). The image shows every tile's border, its column and row, the wall's name, the data runs in white and the power runs in yellow.

**Data route** is either worked out for you or drawn by hand:

- **Worked out from the settings below** — **Data starts at** is the first tile's corner, **looking at the front of the wall**. **Cable runs along** columns or rows, and **Snake back and forth** turns around at the end of each line. **Tiles per port** splits the route; when a port feeds whole columns (or rows), every port starts from the same edge.
- **Drawn by hand** — click **Draw data runs**, then click or drag across the tiles in cable order. **New run** starts the next port, **Undo tile** steps back, and clicking a run's last tile carries on with that run. The name and logos hide while you draw. Your drawing is kept if you switch back to the worked-out route.

**Draw power runs** works the same way. A tile can be in one data run and one power run. The page says how many tiles still have no run.

Each data run (processor port) gets its own tile color. A white circle (**P2**) or yellow square (**PW2**) marks a run's first tile, and each tile shows its place in the run: **P2-5** in white is the fifth tile on port 2, **2-5** in yellow is the fifth tile on power run 2.

The runs are the **plan**, seen from the front; a crew cabling from behind sees left and right swapped. The image can't tell how the wall was really cabled, but a tile showing the wrong number or a broken border means the processor's map doesn't match the plan. Walls are plain rectangles; for a wall over 16,384 pixels on a side, make one pattern per section.

**Projector** — enter the resolution you send it, and type its name or pick one of the show's projectors. The image has an edge border, a grid of even squares, a red center cross, diagonals and a circle, which looks round only when the picture isn't stretched.

**Logos** — the show logo sits above the name and your company logo at the bottom center, both from **Settings**. A dark logo gets a light plate behind it.

Untick any layer (name, tile numbers, data runs, power runs, either logo) to leave it out. The name and logos cover some tiles, so export a second image without them when you need to read every tile.

**Scan-line video** — tick **Horizontal scan line** (moves top to bottom), **Vertical scan line** (moves left to right) or both, and set **Video length**. The preview moves at the video's speed. **Save & export video…** writes an MP4 at the exact pixel size: 60 frames a second, one full pass, and it loops without a jump. Tiles that lag, freeze or sit in the wrong place show up as a break in the line. Set the media server's output to 60 too, or the line will stutter even on a healthy wall.

- Videos are H.264, or H.265 for sizes H.264 can't do when this computer can make it. If it can't make a wall that big, the app says so; make one pattern per section.
- Video needs an even number of pixels each way, and it softens thin colored lines slightly. Judge pixel mapping and color from the PNG.

---

## Patching

Track the patching of cables on devices by importing a Vectorworks **ConnectCAD circuit report**.

**Import:** in Vectorworks, export an **All Layers Circuit Report** to CSV. On the **Patching** tab click **Import circuit report…** (once circuits are in, the same button reads **Re-import report…**; **Clear all patching…** is in the **⋯** menu) and pick the file. Each row becomes a **circuit** — a run from a source device/socket to a destination device/socket, with its signal, cable number, connector and rack/U/slot.

**Re-importing keeps your checkmarks:** it adds new circuits, updates existing ones and removes circuits no longer in the report. If the file you pick has no circuits in it (the wrong file), nothing is removed.

**From ShowSandbox:** **Import ShowSandbox…** ([details](#importing-a-showsandbox-show)) in the Devices page's **⋯** menu also fills Patching, one circuit per connection. It only *adds* circuits that aren't there yet: circuits from the drawing's report, and their checkmarks, are never changed or removed by it. Once the drawing exists, its circuit report is the one to trust.

**Per-end tracking:**
- **From ✓** / **To ✓** mark *that end* patched, so a run plugged in on only one side shows as "one end only".
- **Tested** confirms the signal end-to-end and marks both ends patched.
- Un-patching either end clears **Tested**.

The Patching tab lists the whole show (filter by device / rack / signal / status, group by rack, device or signal, with live totals). Each device's **Connections** tab shows just its circuits. With the [Show Server](#show-server) running, crew can tick connections off from their phones.

**Patch sheets** — paper for anyone patching without the app. Click **Patch sheets…** on the Patching tab, tick the devices (search, **Select all**) and choose **PDF**, **Excel** or **CSV**. Each device gets its own page (or Excel sheet) with its **Inputs** then its **Outputs**: every line reads source → destination, e.g. `MEDIA-01 › OUT 1` → `MTX-1 › IN 1` on a video matrix's sheet, with the signal, cable number and a Patched box. A device's **Connections** tab has **Print patch sheet** for just that device. **Edit layout…** opens the *Patch sheet* template in [Paperwork](#paperwork) to change the columns.

---

## Orders

Track equipment and cable purchasing, and receiving.

**An order** has a name/number, vendor, date, notes, and two sub-pages:
- **Equipment** — line items with Item, Manufacturer, Model, Category, **Quantity ordered**, **Received**, and Notes. Outstanding is derived (ordered − received).
- **Cables** — cable type, length, quantity ordered/received, notes.

**Getting items in fast:**
- **Import from drawing** — pulls the project's synced devices in as a bill of materials, grouped by model with counts (and carries each device's category).
- **Import cables** — same idea for the project's cables.
- **Paste from Excel** — copy a block of cells and paste; tab/newline becomes rows and columns (Item, Mfr, Model, Ordered, Received, Notes, Category).

**The Orders tab** shows every order with a status badge (**Not received / Partial / Complete**), an **All / Open / Complete** filter, and a cross-order **"still waiting"** rollup of everything outstanding.

**Exports** (the **Export ▾** menu inside an order):
- **Pull order** — for the shop, showing what to send.
- **Receiving checklist** — for the receiving team, with ☐ checkboxes and an Outstanding column.
- Both in **PDF / Excel / CSV**, grouped by category, stamped with the export date.
- **Highlight changes since last export** — tick this to color new/changed rows and add a Change column, compared against the last pull order you exported. Lines taken off are listed as removed. Exporting the same lines again, say as Excel after the PDF, shows the same changes, and a receiving checklist doesn't count as an export for this.

### Auto-add kits

**Settings → Manage kits** defines companions that get added automatically: *"when I add X, also add these"* (equipment or cable, per unit). A kit's trigger matches an item's name, model or manufacturer and can use `*` wildcards (e.g. `PT-RZ*`); every matching kit applies, scaled by the quantity. Kits follow the item: change its quantity and the companions go up or down by the same amount, delete the item and its companions come back off (their lines stay at 0). They apply when you type an item in, **Import from drawing** or paste rows, and are shared by every show. Reopening a saved order doesn't add them again.

### Export formats

Save reusable **export-format templates** ("order types") and pick one per export. In an order's **Export ▾** menu:

- **Format** dropdown — **Default (built-in)** or any format you've saved.
- **Edit formats in Paperwork…** — opens the format on the **Paperwork** page, under **Orders**, with a **live preview** of that order as the PDF lays it out. Add or edit formats there at any time; changes save as you make them.
- **+ Equipment list** (in **Paperwork → Orders**) — adds a ready-made format in the equipment-list look: New Qty / Old Qty / Item / Mfr. P/N / Manufacturer / Filled / Balance.

Each format controls:

| Setting | What it does |
|---|---|
| **Columns** | Show/hide each column (Category, Item, Manufacturer, Model, Requested, **Old qty**, Received, Outstanding, Notes), **reorder** them with ↑ / ↓, and set each one's **width**. |
| **Header** | Your own header text for a column (e.g. *Qty* instead of *Req*) — PDF, Excel and CSV. Leave it empty for the built-in name. |
| **Width** | A relative weight in the PDF (columns share the page by weight) and the character width in Excel. Type it, or **drag any column edge in the preview**. |
| **Group by category** | On: the PDF prints a section per category; Excel/CSV get a leading Category column and category sort. Off: one flat table. |
| **Sort rows** | Category-then-name, Name, or Most-outstanding-first. |
| **Page orientation** | Portrait or Landscape. |
| **Layout** | **Standard table**, or **Equipment list**: the show name and vendor/date at the top, a title band with the order name, a shaded band per category with its column headings under it, row lines only, an amber **Balance** pill on anything still outstanding, and notes printed under the item when the Notes column is off. PDF only; Excel/CSV stay plain tables. |
| **Text size** | The PDF text size in px (7–20); Excel follows it. Formats saved before v2.11 keep the size their Compact / Normal / Large setting gave. |

Font, header style, colors, stripes, lines and padding come from **Settings → Table style** (in the Equipment list layout, the title band uses the Table style header colors).

**Old qty** is each item's quantity on the previous export of that order (blank for items added since), so a re-sent list shows what changed. Every export becomes the new baseline.

Create several — e.g. a tight *"Pull order — compact, landscape"* for the shop and a *"Receiving — large print"* for the floor — and switch between them at export time. Leaving the picker on **Default** produces exactly the same documents as before formats existed.

---

## Paperwork

**Paperwork** (in the sidebar) lays out every table-style export from templates you control, and lets you make your own. Templates are shared by every show and save as you edit.

| Area | Templates | Used by |
|---|---|---|
| Cables | **Pull sheet**, **Cable schedule** | Cables → Export |
| Devices & network | **Device list**, **IP schedule — switches**, **IP schedule — devices** (printed together as the IP schedule) | Devices → Export |
| Cables | **Patch sheet (one device)** | Patching → Patch sheets |
| Devices & network | **Provisioning checklist (one device)** | Devices → ⋯ → Provisioning checklists |
| Trucking | **Truck load sheet (case list)** — the case table on each load sheet | Trucking → load sheets |
| Lighting | **Channel hookup**, **Instrument schedule**, **Patch (by address)**, **Color schedule**, **Gobo pull list** | exported from this page |

A template an export uses says so at the top; changing it changes that export everywhere (PDF, Excel and CSV). **Duplicate**, **Reset to default** and **Delete** sit beside that line. **Reset to default** puts a built-in template back the way it came; those can't be deleted. Each export menu's **Edit layout…** jumps straight to its template.

- **Columns** — **+ Column** adds one. Click a heading to choose what it **shows** (any field of that template's rows — for cases, any case field too — or a blank write-in column), rename the **heading**, set its **width**, move it left/right or remove it. **Drag any column's edge** (in the heading or anywhere down the table; the edge lights up when you can grab it) to resize it. The PDF keeps the same proportions across the page.
- **Rows** — *One per row*, or *Count* for pull lists: one row per distinct combination of the columns with a **Count** (the first column is what's counted — rows with nothing in it are left out, so a color schedule skips fixtures with no color).
- **Section by** starts a titled section for each value (a bundle — with its color and route — a category, a hanging position). **Sort by** (and **Then by** under **More options**) set the order; numbers sort as numbers and `U/A` by universe then address.
- **Merge same values in the first … columns** (under **More options**) merges repeated values down the first N columns into one cell — how the IP schedule shows a device once beside all its ports.
- **Page** (portrait/landscape) and **Text size** apply to the PDF (Excel follows the text size). Font, header style, colors, stripes, lines and padding come from **Settings → Table style**.
- **+ New template for…** starts a template from any kind of row: cables, devices, switch ports, device ports (IPs), cases on trucks, or lighting fixtures. Export it from this page as PDF, Excel or CSV.

The preview is the page itself, drawn as paper, and updates live with the show.

## Labels

Design reusable **case-label templates** and print them two-up on **Uline S-19323** blockout sheets (8.5″ × 5.5″, two labels per letter page).

**Starting a template:** **New label ▾** → start Blank or from a preset (road case / truck / contents).

**The canvas editor** — an 8.5″ × 5.5″ label you build freeform:
- **Add elements:** `+ Text`, `+ Box`, `+ Line`, `+ Show name`, `+ Show logo`. (Show name / logo pull from **Settings → Show branding**.)
- **Move/resize:** drag an element to move it; drag its corner handle to resize. Or set exact X/Y/W/H (in inches) in the property panel.
- **Arrange (with an element selected):**
  - **Order** — Front / ↑ / ↓ / Back controls what's stacked on top of what.
  - **Align** — snap the element to the label's left/center/right and top/middle/bottom.
- **Text options:** font size, bold, color, horizontal align, **vertical align**, **wrap** on/off, and **auto-size** (shrinks text to fit its box — handy when the text varies, e.g. per-case contents).
- **Duplicate / Delete element**, plus **Copies** and **Print PDF…** in the footer.

Templates are saved by name and listed on the Labels tab.

---

## Cases

A **packing manager** that turns your label templates into per-case labels.

**A case** has:
- a **name** (e.g. *Case 1 — FOH*),
- custom **fields** — key/value details like Truck Number, Sent To, Weight,
- a **Contents** list (one item per line),
- private **notes** (not printed).

**Streamlined entry:** when you open a case, its Fields are **pre-filled from the tokens your label templates use**, so you just type values instead of remembering field names.

**Printing labels for cases:** on the Cases tab, pick a **template**, tick the cases you want, set **how many copies** of each (the Copies column; 2 each by default), and **Print labels**. The template's text tokens are filled in per case:

| Token | Becomes |
|---|---|
| `{Case}` | the case name |
| `{Contents}` | the contents list |
| `{Show}` | your project's show name |
| `{Any field name}` | that case's matching field value |

Unmatched tokens print blank. Each selected case prints its copy count, laid out two-up on the Uline sheets.

> **Tip:** build a template with `{Case}` as a big title, `{Contents}` in an auto-sizing text box, and your own `{Truck Number}` / `{Sent To}` fields, and one template covers every case.

---

## Show Server

Serve the open show over your **local production WiFi** so anyone helping with the build can use it from their own phone or laptop — just a browser, no install.

**Turn it on:** **Settings → Show Server** — switch it on, pick a **port** (default 8787), set a **crew PIN** and/or a **manager PIN**, and hand out the address (shown with a QR code). The on/off switch and port are per computer; the PINs are saved with the show. The first time, your OS asks to allow incoming connections — say yes (*Private network* on Windows). While it's on, the computer also announces the show's name, its computer name and the port on the local network (UDP port 8786) so other Device Manager computers can find it; no PIN or show data is sent.

**The crew app:** the site is built for phones, with **Home, Receive, Devices** and **Patch** tabs along the bottom. Add it to the phone's home screen for its own icon and full-screen view, with no App Store: **Home → Add to Home Screen** shows the steps. It needs the show WiFi, and QR codes are scanned with the phone's Camera app.

**What crew can do:** receive order items (tap + as they arrive, then save once, with notes), see the IP schedule and device list, open a page per device (ports → VLANs, switch IPs, notes, its own QR code — and, for switches, the generated [switch config](#devices)), tick off each end of a cable and mark it tested on **Patch** or from a device, **print a cable's labels** one at a time from **Patch** (see below), and view/print case labels. Screens don't update by themselves: reopen one to see what others changed. **Managers** also get a printable **QR sheet** for sticking a code on each piece of gear.

**Printing cable labels from a phone (VectorLabel):** with VectorLabel installed on the host computer and its Auto Print running, each cable on the phone's **Patch** page gets a **🏷 Print label** button. Tapping it makes the host drop that cable's labels (one for each end) into VectorLabel's watch folder, under `Exports/<show name>/`, in the same format as VectorLabel's own Vectorworks export, and Auto Print picks it up. The folder is set per computer in **Settings → Show Server → Cable labels** (default `Documents/VectorLabel`); the button only appears when that folder exists.

**Access:** a blank crew PIN leaves the site open to anyone on the WiFi; a crew PIN locks it; the manager PIN gates the admin tools. Crew schedules, rates and contact details are **not** served to phones and browsers. The switch admin password appears only for someone signed in with the manager PIN. Five wrong PINs lock that device out for 30 seconds. Changing a PIN or opening another show signs everyone out.

### Sharing a show with other computers

*(beta — view-only for now)* Other computers running Device Manager can open the show that's on this computer, over the same network, and see everything live.

1. **On the computer that has the show** (usually the Vectorworks machine — keep the `.vwdm` there): turn on the **Show Server**, set a **manager PIN**, and note the address it shows (e.g. `192.168.1.20:8787`). Joining is refused until a manager PIN is set.
2. **On the other computer:** the project menu (bottom-left) → **Join a show on the network…**. Shows whose Show Server is on appear under **On this network** within a couple of seconds — click one, enter the manager PIN → **Join**. If the show isn't listed (a different VLAN, or Wi-Fi that blocks devices from seeing each other), type the address instead. Both computers must run the **same version** of Device Manager.
3. The project button shows **"Show name · on <host>"** and a blue strip says you're viewing a shared show. Changes made on the host — or by a Vectorworks sync script — appear within a few seconds.
4. **Leave** (on the strip, or **Leave shared show** in the project menu) goes back to your own project. Opening a local project also leaves.

**For now a joined computer can look but not change anything**: saves are refused with a message, and exports, printing and install kits are done from the host. Editing from several computers at once is the next step. If the host goes to sleep or drops off the network, the strip turns amber ("Can't reach …") and it reconnects on its own.

A joined computer can see the whole show **and the shared library on the host, including the crew directory** — so only give the manager PIN to people who should see it.

---

## Settings

Settings is split into sections, picked from the bar at the top (it stays in view while you scroll): **General** (updates, Show Server, shared library), **Branding** (show and company), **Paperwork** (PDF header, table style), **Checklist** (provisioning checklist steps), **Lists & kits** (network signals, cable types, device categories, auto-add kits) and **Switches** (switch config generator). It opens on General.

- **Shared library** — where crew, kits, cable types, templates and the other shared lists live. To use them on more than one computer, choose the same folder that syncs, such as one in Dropbox, on each computer. The first computer moves its library in. The next one uses what's there and keeps its old library as a backup (`library.before-sharing.json`); the two aren't merged, so start with the computer that has the fuller list.
- **Company branding** — your company name and logo, stamped as a letterhead on every project's paperwork. Shared across all projects.
- **Paperwork header** — what prints at the top of every PDF and where: company logo, company name, show name, document title, a line of your own (e.g. the production office number), the date printed and the show logo can each go **Left**, **Center**, **Right** or be **Hidden**. Also the logo height, a line under the header, and **Company logo watermark** — your company logo printed large and faint behind the content of every page of every PDF (needs a company logo under Company branding). The preview uses this show's real names and logos. **Reset** puts back the standard look. Shared across all projects. (The Equipment list order layout keeps its own title band.)
- **Table style** — how the tables in every Excel and PDF export look: header color and text color, alternating row colors (on/off and the color), lines (grid, between rows, or none), the **font** (fonts that exist on Mac, Windows and in Excel), **header size** (% of the text), **bold header**, **CAPITALS** and **padding** (tight / normal / roomy). Start from a color preset (Classic, Dark header, Blue bands, Plain — they leave the font and header choices alone) and adjust; the sample table shows the result. Text size is set per template (Paperwork, order formats). Shared across all projects.
- **Show branding** — the show **name** and **logo**. These stamp onto exports (pull orders, schedules, labels) and feed the `{Show}` token and the Show-name/logo label elements. Per project.
- **Network signal types** — the shared library of signal types used by ports. Shared across all projects.
- **Cable types** — the shared catalog used by cables. Shared across all projects.
- **Device categories** — the category list used by devices and order line items (type to filter; a new name creates a category).
- **Manage kits** — [auto-add kits](#auto-add-kits) for orders.
- **Switch config generator** — the house base template and admin login used for [switch configs](#devices). The admin password goes into the generated config encrypted (SHA-512), which is the only form M4350 firmware 14 accepts. An M4350 wants 8 to 64 characters using at least 3 of: upper case, lower case, digits, symbols. It stays on each computer rather than syncing with the shared library, so enter it on each one.
- **Monitoring** (in the same panel) — points every generated switch config at your monitoring PC. **Logging server IPs** are saved with the show, since the address changes per show network; separate several with commas. **SNMP community** stays on each computer and must match the monitoring PC. Tick **M4300 SNMP commands** for M4300 switches on firmware 12, and **PoE alerts** for PoE switches. Each switch still needs a management IP, because that's the address the monitoring PC polls, and a `! CHECK:` line appears if a logging server is outside its management subnet. The switch's own config adds no route, so keep the monitoring PC on that subnet or add a route to the template. Crew copies of a config leave the community out.
- **Show Server** — see [above](#show-server).
- **Updates** — see below.

---

## Updating the app

The app checks GitHub for new releases and surfaces them under **Settings → Updates**:

- **Automatic vs. Manual** — choose whether it checks on launch. When an update is waiting, a card at the bottom of the sidebar says so (**vX available** opens this page; **vX ready** has a **Restart** button).
- **Check for updates** — check on demand; you'll see the new version's notes.
- **Windows** installs updates in-app (restart to apply). **macOS** (unsigned) can't self-apply, so it opens the download page — grab the new `.dmg` and reinstall.

---

## Syncing to Vectorworks

Device Manager holds the data; Python scripts run **inside Vectorworks** (Script Palette) link ConnectCAD devices to rows in the app and write the data onto the drawing. The full one-time setup (the `VWDM Sync` and `VWDM Port` record formats) and the link → sync workflow are documented in **[vectorworks-scripts/README.md](../vectorworks-scripts/README.md)**.

> The app can stay open while a script runs — the project is a real database file, so they don't overwrite each other, and the app refreshes when the script writes. Just keep the project somewhere Dropbox isn't actively re-syncing while you work.

---

## Troubleshooting

**macOS won't open the app because it can't check it for malware.**
Expected for an app that isn't notarized. Try to open it once and dismiss the warning, then go to **System Settings → Privacy & Security**, scroll to **Security** and click **Open Anyway** (the button shows for about an hour after you try). After that it opens normally.

**macOS says the app is "damaged and can't be opened."**
It's not damaged — it's unsigned and quarantined. Run once in Terminal:
```bash
xattr -dr com.apple.quarantine "/Applications/Device Manager.app"
```
then open it normally.

**Windows SmartScreen blocks the installer.**
Click **More info → Run anyway**. This is expected for an unsigned beta installer.

**My changes aren't showing up on my other computer.**
Give Dropbox a moment to sync, and make sure the project folder is **available offline** (not online-only) in Dropbox — right-click the folder → *Make Available Offline*. Never have the same project open on two machines at once.

**A Vectorworks sync didn't take / data looks wrong.**
Check the script found the right project (the `.vwdm` must sit beside the `.vwx` with the same name) and that Dropbox has finished syncing that folder, then re-run the sync.

**A software install kit says an installer wasn't found.**
The library remembers where each installer lives on the computer you added it from. Build the kit on that computer, or re-pick the installer with **Browse…** in the Software library.

**A program in an install kit failed or popped up a window.**
Its silent switches are wrong for that installer. Check `install-log.txt` in the kit folder, look up the vendor's silent-install switches, and fix them in the Software library.

**An export looks off (wrong columns, cramped, etc.).**
Check which **export format** is selected in the Export menu — switch to **Default**, or open **Paperwork → Orders** and adjust columns, widths and text size.

**Lighting sync isn't picking anything up.**
Check the sync bar on **Lighting → Fixtures**: it shows which exchange file it's watching and whether it was found. The file appears only after Lightwright data exchange is turned on in Vectorworks' Spotlight preferences and the drawing has been opened. If it says **waiting for Vectorworks**, open the drawing — Vectorworks picks up the app's changes only while the drawing is open.

**Something else?**
Please **[open an issue](https://github.com/gawad1234/vw-device-manager/issues/new)** with what you did, what you expected, and what happened — a screenshot helps a lot.
