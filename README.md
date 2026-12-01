# Onkyo receivers for Home Assistant

Local control of Onkyo network receivers from Home Assistant over **eISCP**, the receiver's own network control protocol. Pioneer and Integra models that speak the same protocol are covered too. No cloud, no account, nothing leaves your network.

It comes with a remote card for your dashboards and a sidebar page that holds the receiver's full setup: sound, equalizer, speaker levels and distances, crossovers, inputs, video, zones and volume limits. Firmware updates removed the receiver's own Web Setup page on some models. The sidebar page takes its place.

This is an independent community project, not affiliated with or supported by Onkyo, Pioneer or Integra. The names and logos belong to their owners. AI-assisted tooling was used during development; the maintainer tests the integration on a real receiver.

**Status:** v0.1.4. Please [report](https://github.com/The-HBA/ha-onkyo/issues) anything that looks wrong.

**Built and tested on an Onkyo TX-RZ50 with Dirac Live.** The integration asks the receiver what it supports and shows only that, so other models are expected to work. If you own another model, please [help test it](#help-test-your-receiver). It takes a few minutes.

## Screenshots

The remote card on a phone: Main, Modes and Playing tabs, then Remote, Zones and the sheet that renames inputs:

<p align="center">
  <img src="docs/images/card-main-dark.png" alt="Remote card, Main tab: power, input buttons, listening mode, Dirac Live slot and volume in dB and percent" width="30%">
  <img src="docs/images/card-modes-dark.png" alt="Remote card, Modes tab: the listening modes the current signal allows, grouped into stereo, surround and sound fields" width="30%">
  <img src="docs/images/card-playing-dark.png" alt="Remote card, Playing tab: audio and video format of the current signal, late night and sleep timer" width="30%">
</p>
<p align="center">
  <img src="docs/images/card-remote-dark.png" alt="Remote card, Remote tab: arrow keys with Enter, back, menu and quick menu for the on-screen menu, and volume" width="30%">
  <img src="docs/images/card-zones-dark.png" alt="Remote card, Zones tab: zone 2 switched on with its input and volume, zone 3 off" width="30%">
  <img src="docs/images/card-rename-inputs.png" alt="Rename sheet: rename, hide and drag inputs into order" width="30%">
</p>

The sidebar page. The Remote area shows the card next to tone, temperature and what the receiver reports about itself:

<p align="center">
  <img src="docs/images/panel-remote.png" alt="Sidebar page, Remote area: the remote card, tone and levels, temperature with a 24 hour graph, what is playing, receiver model and firmware, speaker setup" width="100%">
</p>

Speakers: a top view of your room. Tap a speaker for its level, distance and crossover. Switch the view between levels and distances, for each Dirac Live slot:

<p align="center">
  <img src="docs/images/panel-room-levels.png" alt="Speakers area, room view with the level of each speaker in dB and the front left speaker selected" width="49%">
  <img src="docs/images/panel-room-distances.png" alt="Speakers area, room view with the distance of each speaker" width="49%">
</p>

Sound: a 15 band equalizer with three presets, drawn as sliders you drag, and the crossovers for each speaker group:

<p align="center">
  <img src="docs/images/panel-eq.png" alt="Sound area, Equalizer: preset 1 for the front speakers with bass and treble raised and the midrange lowered" width="100%">
</p>
<p align="center">
  <img src="docs/images/panel-crossover.png" alt="Speakers area, Crossover: crossover set, front, surround and surround back crossover frequencies, low pass filter of the LFE" width="49%">
  <img src="docs/images/panel-sound.png" alt="Sound area, Tone and options: bass, treble, subwoofer level, vocal enhancer, late night, cinema filter, digital filter, A/V sync" width="49%">
</p>

Inputs and listening modes, video and HDMI, zones and volume limits:

<p align="center">
  <img src="docs/images/panel-inputs.png" alt="Inputs area: list of inputs with their jacks, and the Streaming input with its names and jack assignment" width="49%">
  <img src="docs/images/panel-modes.png" alt="Inputs area, Listening modes: modes in folded groups, each with a name field and a switch to show or hide it" width="49%">
</p>
<p align="center">
  <img src="docs/images/panel-video-light.png" alt="Video and HDMI area in the light theme: HDMI out, Dolby Vision, upscaling, super resolution, zone 2 HDMI, menu language" width="49%">
  <img src="docs/images/panel-volume.png" alt="System area, Volume: receiver maximum volume, Home Assistant volume limit and power-on volume, in dB and percent" width="49%">
</p>

The same page on a phone, and the card in the light theme:

<p align="center">
  <img src="docs/images/panel-phone-room.png" alt="Sidebar page on a phone: area chips, room view and the selected speaker below it" width="30%">
  <img src="docs/images/card-main-light.png" alt="Remote card, Main tab, light theme" width="30%">
</p>

## Features

| Part | What it does |
| --- | --- |
| Media players | Main zone, zone 2 and zone 3 (only the zones the receiver has): power, volume, mute, input, listening mode. Volume as a percent, with dB as an attribute |
| Inputs and modes | The receiver's own names, one entry each, never alias chains. Rename, hide and order them. Only the modes the current signal allows are offered |
| Dirac Live | Choose a filled slot, or off |
| Selects | Dirac Live, late night, display dimmer, equalizer preset, digital filter, HDMI output |
| Numbers | Bass, treble, subwoofer levels, centre level, vocal enhancer, dialog level, A/V sync, sleep timer |
| Switches | Music Optimizer, cinema filter |
| Sensors | Audio input, video input, temperature. Diagnostic: front display (off by default) |
| Remote | On-screen menu keys (see [Remote keys](#remote-keys)) |
| Actions | `send_raw` for any eISCP command, `survey` to record what your model answers (see [Actions](#actions)) |
| Remote card | A dashboard card with tabs. See [Remote card](#remote-card) |
| Sidebar page | *Onkyo* in the sidebar: every receiver setting reachable over the network. See [Sidebar page](#sidebar-page) |
| Repairs | A notice when the core Onkyo integration uses the same receiver |
| Diagnostics | Capabilities and values, with the address and identifiers removed |

Entities and controls a model does not support are not created, and tabs it cannot use are hidden.

## What works on which receiver

| | Onkyo TX-RZ50 | Other Onkyo, Pioneer and Integra network receivers |
| --- | --- | --- |
| Tested with this integration | Yes, firmware R145-1119-1284 | Not yet. [Help test](#help-test-your-receiver) |
| Media players, inputs, listening modes | Yes | Expected: the same eISCP commands |
| Dirac Live slots | Yes | Only models with Dirac Live |
| Sidebar page setup settings | Yes | Unknown. A model that does not answer them shows only sound settings, names and options |
| Zones | Zone 2 and zone 3 | As many as the model has |

### Help test your receiver

1. Install the integration and add your receiver.
2. Go to Developer tools > Actions, choose **Onkyo Remote: Survey receiver**, pick your receiver and run it. It only reads. Addresses and the MAC are removed from the result.
3. Open an [issue](https://github.com/The-HBA/ha-onkyo/issues) with your model, firmware, the survey result and what looks wrong or missing.

## Requirements

- An Onkyo or Integra network receiver from 2011 or later, or a Pioneer from 2016 or later (the same range the core Onkyo integration supports).
- Home Assistant 2026.9 or newer.
- Home Assistant must reach the receiver on TCP port 60128. If the receiver is on another network (VLAN), allow that port between the networks.

On the receiver:

1. Switch **Network Control** on in the receiver's network menu.
2. If the menu has **Network Standby**, switch it on, so the receiver answers in standby and can be switched on from Home Assistant.
3. Give the receiver a fixed IP address in your router.

## Installation

### Marketplace (Home Assistant 2026.11 and newer)

HACS is now built into Home Assistant as the Marketplace.

[![Open your Home Assistant instance and add this repository.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=The-HBA&repository=ha-onkyo&category=integration)

Or add it by hand:

1. Settings > Marketplace > **Add from link**. The Marketplace asks you to connect GitHub the first time. That connection only reads public information.
2. Enter `The-HBA/ha-onkyo` and select **Add**.
3. Download **Onkyo Remote** and restart Home Assistant.

### HACS (Home Assistant 2026.9 and 2026.10)

Use the button above, or HACS > *Custom repositories*, add `https://github.com/The-HBA/ha-onkyo` as *Integration*. Download **Onkyo Remote** and restart Home Assistant.

### Manual

Copy `custom_components/onkyo_eiscp` into the `custom_components` folder of your Home Assistant configuration and restart.

## Setup

Home Assistant finds the receiver by itself and shows it under *Discovered* on Settings > Devices & services. Press **Add** and confirm.

To add it by hand: **Add integration > Onkyo Remote**, then enter the receiver's IP address. Leave the port at 60128 unless you changed it. Setup reads the receiver's identity first. If it cannot, it says so and creates nothing.

**One connection per computer.** The receiver closes its older connection when the same computer opens a new one. The core Onkyo integration and this one would push each other off. Remove the core Onkyo entry for the same receiver first. If both are set up, Home Assistant shows a repair notice.

To change the address later, use **Reconfigure** in the three-dot menu of the entry. Entities and history stay.

### Options

Press **Configure** on the integration entry.

| Option | What it does |
| --- | --- |
| Maximum volume | The volume that counts as 100 percent on the slider. Home Assistant never sets the receiver above it |

The volume the receiver starts at when switched on is the receiver's own setting: a fixed level or the last one used. Set it on the sidebar page under System > Volume > **Power-on volume**, or in the receiver's menu.

## Remote card

The card is installed with the integration. Edit a dashboard, add a card and choose **Onkyo Remote**, then pick the receiver.

| Tab | What it shows |
| --- | --- |
| Main | Power, input, listening mode, Dirac Live slot, volume and mute. Tap the volume reading to switch between dB and percent |
| Modes | Every listening mode the current signal allows, in groups |
| Remote | Arrow keys and Enter, back, menu and quick menu for the on-screen menu, and volume |
| Playing | Audio and video format of the signal, late night, sleep timer and Music Optimizer |
| Zones | Power, input and volume of zone 2 and zone 3 |

**Names:** press **Edit** on the Input or Modes group. Rename an item, hide it, or drag inputs into a new order. An empty name goes back to the receiver's own name. Hidden items stay available to `send_raw`. Only administrators can change names.

## Sidebar page

*Onkyo* in the sidebar is the receiver's full setup. It works for every receiver: one without Dirac Live, THX or zones simply does not show them. With several receivers, a selector picks one.

| Area | Sub-tabs | What it holds |
| --- | --- | --- |
| Remote | | The remote card, tone and levels, temperature with a 24 hour graph, what is playing, model and firmware, speaker layout and Dirac Live slot |
| Sound | Tone and options, Equalizer, Audio formats | Bass, treble, late night, Music Optimizer, a 15 band equalizer with three presets, Dolby, DTS, IMAX and THX options |
| Speakers | Room, Crossover, Layout | A top view of the room: tap a speaker for its level, distance and crossover. For each Dirac Live slot |
| Inputs | Inputs, Listening modes | Every input as its own page: names, jacks, skip, start volume, defaults. Listening modes in folded groups |
| Video and HDMI | TV out, HDMI control | HDMI out, upscaling, on-screen menu, CEC, ARC |
| Zones | Zones, Options | Output level, maximum and power-on volume for each zone |
| System | Volume, Power, Bluetooth, Display and lock | Volume limits, power-on volume, auto standby, Bluetooth, dimmer, locks |

The areas are tabs on top. The button at the right of the toolbar switches them to a side list with a summary of each area. On a phone the areas are a row of chips. Every setting has a **?** with a short explanation.

| Good to know | |
| --- | --- |
| Who can change | Only administrators |
| Volume | Every volume shows dB and percent. 100 percent is the Home Assistant volume limit |
| Calibration | Speaker levels, distances and crossovers belong to the Dirac Live calibration. The first change saves the old value. A bar offers **Restore** and **Keep**. Saved values last until Home Assistant restarts or the integration reloads |
| Read only | Speaker layout and network settings are shown, never changed. Distances and the Dirac Live slot of an input are shown until their meaning is confirmed |
| Standby | A receiver in standby may not answer setup settings. Switch it on and press **Try again** |

## Remote keys

`up`, `down`, `left`, `right`, `enter`, `exit`, `menu`, `home`, `quick`, `audio`, `video`

```yaml
action: remote.send_command
target:
  entity_id: remote.onkyo_tx_rz50_remote
data:
  command: [menu, down, enter]
  delay_secs: 0.5
```

## Actions

| Action | What it does |
| --- | --- |
| `onkyo_eiscp.send_raw` | Sends one eISCP message, such as `MVLQSTN` (ask the volume), and returns the replies. For commands without an entity |
| `onkyo_eiscp.survey` | Asks the receiver for every known code, read only, and returns a capture. Addresses and the MAC are removed |

```yaml
action: onkyo_eiscp.send_raw
data:
  config_entry_id: 0123456789abcdef
  message: MVLQSTN
response_variable: reply
```

Developer tools > Actions lists your entry in a drop-down, so you do not need to look up the id.

## Examples

Replace `onkyo_tx_rz50` with your receiver's name, as shown on its device page.

**Movie input and Dirac Live slot when the projector switches on**

```yaml
triggers:
  - trigger: state
    entity_id: media_player.projector
    to: "on"
actions:
  - action: media_player.turn_on
    target:
      entity_id: media_player.onkyo_tx_rz50
  - action: media_player.select_source
    target:
      entity_id: media_player.onkyo_tx_rz50
    data:
      source: Movie
  - action: select.select_option
    target:
      entity_id: select.onkyo_tx_rz50_dirac_live
    data:
      option: Slot 1
```

**Quieter at night**

```yaml
triggers:
  - trigger: time
    at: "22:30:00"
actions:
  - action: media_player.volume_set
    target:
      entity_id: media_player.onkyo_tx_rz50
    data:
      volume_level: 0.25
  - action: select.select_option
    target:
      entity_id: select.onkyo_tx_rz50_late_night
    data:
      option: Low
```

More in [docs/examples.md](docs/examples.md).

| Idea | Uses |
| --- | --- |
| Input and listening mode follow the projector or TV | Media player, source, sound mode |
| Late night mode after 22:00 | Late night select |
| Standby when the room has been empty for an hour | Media player, an occupancy sensor |
| A Dirac Live slot for films and another for music | Dirac Live select |

## How it works

The receiver pushes every change over one open connection, so nothing is polled and the card updates at once. A keep-alive checks the connection. When it drops, the integration reconnects with growing pauses, logs one warning when the connection is lost and one line when it is back. All entities show unavailable while it is down.

Setup reads the receiver's own description of its inputs, listening modes and zones, and creates only what the model has.

## Known limitations

- One connection per computer. Do not run the core Onkyo integration or another eISCP tool from the same Home Assistant at the same time.
- Dirac Live: you choose a slot or off. Measurement and filters stay in the Dirac Live app.
- Speaker layout and network settings are never changed. Distances are shown, not changed, until their unit is confirmed on the receiver.
- Calibration restore values last until Home Assistant restarts or the integration reloads.
- No music streaming, accounts or firmware updates. The integration is local only.
- Models other than the TX-RZ50 are untested.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| The card is not in the list of cards, or shows *Custom element doesn't exist* | Restart Home Assistant after installing, then reload the browser page. In the Companion app, use *Reset frontend cache* in the app settings |
| Setup cannot connect | The address is right and network control is on in the receiver's menu. Between networks (VLANs), TCP 60128 is allowed from Home Assistant to the receiver |
| The receiver does not switch on from standby | Network standby is on in the receiver's menu, if it has that option |
| Repair: core Onkyo uses the same receiver | Remove the core Onkyo entry for this receiver, then reload Onkyo Remote |
| All entities are unavailable | The connection dropped. The integration reconnects by itself. The log shows "connection to ... lost" and "is back" |
| The sidebar page says the receiver did not answer the setup settings | Switch the receiver on and press **Try again**. A model that never answers them shows only sound settings, names and options |
| A write is refused | The receiver does not allow it right now, for example Music Optimizer outside Stereo. The entity keeps its value |

### Reporting a problem

Please include in an issue: Home Assistant version, integration version, receiver model and firmware, and the diagnostics download (device page > three dots > Download diagnostics). Turn on debug logging on the integration page to capture the raw protocol exchange. For a model that is missing something, add the result of the `survey` action.

## Removal

1. Settings > Devices & services > Onkyo Remote > three dots > **Delete**. The entities, the device and the sidebar page go with it. Cards on dashboards stay as empty cards; delete them yourself.
2. Remove the files, then restart Home Assistant:
   - Marketplace: open Onkyo Remote, three dots > **Uninstall**.
   - HACS: Onkyo Remote > three dots > **Remove**.

## Documentation

- [Getting started](docs/getting-started.md): install, set up, options, remove
- [Entities and actions](docs/entities-and-actions.md)
- [Card and sidebar page](docs/card-and-sidebar.md)
- [Examples](docs/examples.md)
- [Troubleshooting](docs/troubleshooting.md)

## Develop

```bash
uv venv --python 3.14 && uv pip install -r requirements_test_ha.txt
.venv/bin/ruff format . && .venv/bin/ruff check . && .venv/bin/mypy
# The library and tool tests need real local sockets, so run them without the Home Assistant plugin.
.venv/bin/pytest -q -p no:homeassistant tests/lib tests/tools tests/test_boundary.py
.venv/bin/pytest -q tests/ha
# Card and sidebar page tests, and the screenshots in docs/images, against a fake Home Assistant.
cd tests/frontend && npm ci && npx playwright install chromium-headless-shell
npm test && npm run readme-shots
```

## Related projects

- [Core Onkyo integration](https://www.home-assistant.io/integrations/onkyo/) in Home Assistant
- [miracle2k/onkyo-eiscp](https://github.com/miracle2k/onkyo-eiscp), a Python library and the community's eISCP command list

## License

[MIT](LICENSE)
