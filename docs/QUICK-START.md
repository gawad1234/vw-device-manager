# Quick Start

Get Device Manager installed and set up your first show in a few minutes. For the full reference, see the **[User Guide](USER-GUIDE.md)**.

---

## 1. Install

Download the installer for your computer from the **[Releases page](https://github.com/gawad1234/vw-device-manager/releases/latest)**:

- **Mac (Apple Silicon):** open the `.dmg`, drag **Device Manager** to Applications, then open it once, dismiss the warning, then go to **System Settings → Privacy & Security** and click **Open Anyway** (the button shows for about an hour after you try). (First launch only — see [troubleshooting](USER-GUIDE.md#troubleshooting) if macOS says it's "damaged.")
- **Windows:** run `…-setup.exe`; on the SmartScreen warning click **More info → Run anyway**.

---

## 2. Create your show's project

Each show is one **project file** (`.vwdm`). The convention is to keep it **next to your drawing with the same name** — `MyShow.vwx` → `MyShow.vwdm` — so the Vectorworks sync scripts find it automatically.

1. Open Device Manager.
2. **Project menu** (bottom-left of the sidebar) **→ Save a Copy As…** and save it beside your `.vwx` with a matching name.

> Projects live in Dropbox and sync between your computers automatically. Don't edit the same project on two machines at once.

---

## 3. Set your show branding

**Settings → Show branding** — enter the show name and (optionally) drop in a logo. These get stamped onto every export (pull orders, schedules, case labels), so it's worth doing once up front. **Settings → Paperwork header** chooses where they go on the page.

---

## 4. Add your networks, then your gear

The sidebar's **Prep / Program / Show** filter at the top picks which pages you see; stay on **Prep** while you build the show.

1. **Subnets tab → add a subnet** for each network/VLAN (name, CIDR like `10.0.10.0/24`, VLAN tag, gateway).
2. **Devices tab → add a device.** Give it a name, type, and a port; assign the port an IP and its untagged/tagged VLANs. Mark switches as switches — they get management/OOB IPs and VLAN-only ports. Got lots of IPs to enter? Switch Devices to **IP sheet** and type or paste them like a spreadsheet.

The app flags duplicate IPs and IPs that fall outside their subnet as you go.

> Already have a ConnectCAD drawing? You'll usually **link** devices from the drawing instead of typing them — see the [Vectorworks sync guide](../vectorworks-scripts/README.md).
>
> Planned the show in **ShowSandbox**? **Devices → Import ShowSandbox…** brings in its devices, network ports and IPs, cables and patching circuits — see [Importing a ShowSandbox show](USER-GUIDE.md#importing-a-showsandbox-show).

---

## 5. Do the paperwork

- **Orders** — build a shop order (or import a bill of materials from the drawing), track received-vs-ordered, and export a **pull order** or **receiving checklist**. You can save custom **export formats** for different order types (columns, header text, drag-to-resize widths, text size), including a ready-made **Equipment list** layout.
- **Cables** — group cables into bundles (looms) and export pull sheets and labels; **Loom labels** prints a sticker for each end of every cable onto manufacturer sticker sheets.
- **Patching** — import the drawing's circuit report, then **Patch sheets…** prints a page per device (say, a video matrix) showing what feeds each input and where each output goes, to hand to anyone patching.
- **Labels + Cases** — design a road-case label template, list what's in each case, and print a label per case.
- **Schedule** — book crew and track their days, call times and cost (**Crew**); plan trucks and trips and print **load sheets** for the shop (**Trucking**).
- **Lighting** — turn on Lightwright data exchange in Vectorworks' Spotlight preferences, tick **Live sync** on **Lighting → Fixtures**, and the rig flows both ways: channels, addresses, purposes, colors, gobos. **Universes** shows each DMX universe as a 512-address grid and flags overlaps. 
- **Paperwork** — want the pull sheet, IP schedule or any other export laid out differently? Open **Paperwork** (or **Edit layout…** in an Export menu), pick the template, then click headings to change columns and drag their edges to resize. The export follows.
- **Devices → a switch → Program over USB…** — type the switch's generated NETGEAR config into it through its USB console ([Devices](USER-GUIDE.md#devices)).
- **Network → Projectors / Wallpapers / Software** — Panasonic projector setup sheets, branded desktop wallpapers, and USB install kits for show computers.
- **Network → Configs** — a Hyper-V VLAN script for a Windows host, or **Save VLAN Manager…** for a small Windows GUI that shows a host's live VLANs and lets you change them (Preview first, then Apply).
- **Program → Button layouts** — design Stream Deck pages with icons and colors, then import them into Bitfocus Companion. **⋯ → Send devices to Companion…** creates its connections with the IPs filled in.
- **Program → Timecode** — drop in songs and place a flag for each Eos cue; playing a song here fires the cues on an ETC Eos console. **Program → sACN** shows which systems are sending which universes on the lighting network, with live channel levels ([sACN](USER-GUIDE.md#sacn)). **Show → Status** pings your devices every 30 seconds so you can see who's missing. **Program → Test patterns** makes test images and scan-line videos for LED walls and projectors ([Test patterns](USER-GUIDE.md#test-patterns)). See [Timecode](USER-GUIDE.md#timecode) and [Show status](USER-GUIDE.md#show-status).
- **Settings → Paperwork header** — where your logos, the show name, the document title, the date and a line of your own sit at the top of every PDF.
- **Settings → Table style** — the font, header style, colors and padding every Excel and PDF table uses.

---

## 6. Push it onto the drawing

In Vectorworks, run the sync scripts to write everything back onto your ConnectCAD devices. One-time setup and the workflow are in **[vectorworks-scripts/README.md](../vectorworks-scripts/README.md)**.

**Working as a team?** Keep the show on the Vectorworks computer, turn on the **Show Server** there with a **manager PIN**, and other computers running Device Manager can **join** it from the project menu (sidebar project menu → *Join a show on the network…* — the show appears in the list, just enter the PIN) to see it live — view-only for now. Details: [Sharing a show with other computers](USER-GUIDE.md#sharing-a-show-with-other-computers).

---

That's the loop. The **[User Guide](USER-GUIDE.md)** covers every tab and feature in detail.
