# Changelog

## 0.1.4

- The option "Put the volume back after power on" is removed, from Configure and from the sidebar page. The receiver has its own power-on volume setting (a fixed level or the last one used), and the option worked against it: a receiver set to start at -20 dB was lowered again by Home Assistant. Set the start volume on the sidebar page under System > Volume > Power-on volume, or in the receiver's menu. A saved choice is removed when Home Assistant starts.
- `onkyo_eiscp/card_info` no longer returns `restore_volume`, and `onkyo_eiscp/set_options` no longer accepts it.

## 0.1.3

Fix from a real evening of use.

- Switching the receiver off soon after it was switched on with its own remote, the Onkyo app or HDMI CEC no longer fails with "The receiver did not answer". The integration now knows the receiver is still starting after any power-on, not only one sent from Home Assistant. A script that switched the receiver off and then other devices stopped at that error, so the other devices stayed on.
- Switching the receiver on or off always waits up to 15 seconds for the new state before it reports an error, because power changes are slow.
- The README shows screenshots of the card and every area of the sidebar page.

## 0.1.2

Fixes from a second live check.

- A command sent while the receiver is still starting (turn on and set the volume together, or the volume right after turn on) no longer reports "The receiver did not answer" when it takes effect. It now waits up to 15 seconds for the new value to show.
- The option "Put the volume back after power on" now says it only lowers the volume. If the receiver comes up quieter than before, it is left as it is. The integration never switches the receiver on or off by itself, not at start-up either.

## 0.1.1

Fixes from a live check on a TX-RZ50.

- The volume is put back after power-on even when the receiver jumps to -20 dB late. For about 20 seconds after power-on the volume is read again, and anything above the old level (or the level you set in Home Assistant in that time) is lowered again. Before, the receiver could stay 11 dB louder than before power-off.
- A refused write (Center level, Dialog level, Music Optimizer in some modes) shows "The receiver does not allow this right now" and the entity keeps its value. Before, the entity went unavailable until a reload. Whether an entity is available now follows what the receiver answers when asked.
- Zone 2 volume follows the receiver's answer: it is hidden while zone 2 is on (fixed output level) and comes back when it is off.
- The listening mode name no longer shows the previous mode for a moment after a change.
- No Subwoofer 2 level entity is created while the receiver says there is no second subwoofer; an old empty one is removed.
- The listening mode list says that Straight Decode is offered with Dolby and DTS signals, not with PCM.
- The sidebar page shows Dirac Live "Off" for an input where the receiver turns it off.
- The device lookup in the websocket commands no longer uses a Home Assistant property that stops working in 2027.10.

## 0.1.0

First release. It is the 0.1.4-beta code with the version set to 0.1.0, so HACS and the card show a plain version number. Everything listed under the beta versions below is in it.

## 0.1.4-beta

Layout polish on the sidebar page.

- Cards no longer leave empty holes beside short cards: every card takes the full width and flows its rows in columns, and rows line up across the columns.
- Row separators run unbroken to the card edge. A segmented control never wraps onto two lines; a long list of choices (screen saver, Bluetooth transmitter) is a dropdown.
- Stereo, mono and Dolby are one card; Sonos is a row in Power; the speaker virtualizer is a row in Speaker layout.
- Wide settings (power-on volume, zone limits) take a full row.
- On a phone the chosen sub-tab scrolls into view.

## 0.1.3-beta

The sidebar page is rebuilt as a settings app.

- Areas: Remote, Sound, Speakers, Inputs, Video and HDMI, Zones and System, each with sub-tabs. They are tabs on top by default; a button in the toolbar switches to a side list. The choice is kept per browser. On a phone the areas are chips.
- Speakers: a top view of the room with only the speakers the receiver has. Tap one for its level, distance and crossover. A bar offers Restore and Keep for changed calibration values.
- Equalizer: a graphic equalizer with 15 bands (5 for the subwoofer), three presets, and the limit of 9 bands away from zero.
- Inputs: each input opens its own page with names, jacks, skip, start volume and sound defaults. Listening modes are in folded groups. A renamed input or mode always shows the receiver's own name too.
- Remote: the card with tone and levels and status tiles (temperature with a 24 hour graph, what is playing, model and firmware, setup).
- System: the receiver maximum volume, the Home Assistant volume limit and the restore option are set on the page. Every volume shows dB and percent.
- Every setting has a "?" with a plain explanation. No raw field codes are shown.
- Fix: speaker levels are in 0.5 dB steps (the old page showed tenths).
- Fix: Volume display "dB" is the receiver's relative setting (the old page had the two names the wrong way round).
- Fix: the percent of a zone's volume uses the zone's own limit.
- Distances and the Dirac Live slot of an input are read only until their meaning is confirmed on the receiver.
- New websocket command `onkyo_eiscp/set_options` (volume limit, restore volume). `onkyo_eiscp/card_info` also reports the volume limits, the zones' volume scale, the firmware, and the address (to administrators only).
- A model that does not answer the setup commands shows only the sound settings, names and Home Assistant's own options.
- New documentation in `docs/`, a quality scale file, and issue templates.
- Advanced settings: a calibration value is kept for Restore even when the read-back after a change fails; a silent receiver in standby no longer hides the section for good (Try again); Restore and Keep no longer race with changes; network settings need an administrator to read.
- The log gets one line when the connection to the receiver is back.

## 0.1.2-beta

The sidebar page gets the receiver's advanced settings, the ones the removed Web Setup page held.

- New "Advanced settings" section: input assign (audio source, HDMI, digital and analog jacks, input skip), input names and start volume, per-input audio and HDMI, TV out and HDMI (CEC, ARC), speaker levels, distances and crossovers, equalizer, power and volume limits, zones, and smaller options.
- Speaker levels, distances and crossovers are part of the Dirac calibration: the first change to a record saves its old values, and Restore puts them back (Keep forgets them).
- Speaker layout and network are shown and never changed. Video assign is shown read only, because the TX-RZ50 ignores changes to it.
- Changes need an administrator. A model that does not answer these settings shows no section.
- New websocket commands `onkyo_eiscp/ci_info`, `ci_read`, `ci_set` and `ci_restore`.

## 0.1.1-beta

Fixes from the first check on a real Home Assistant.

- Configure now holds only the volume settings. Rename, hide and order inputs and modes in the sheet (Edit on the card, or Names on the sidebar page); the one-by-one steps are gone. Names you set before stay.
- The sidebar page puts Names and Receiver under the card on wide screens, so the two columns end at about the same height.
- The sidebar page shows a message with a Reload button when a file fails to load, instead of a blank page.
- The TX-RZ50 no longer shows the Audio and Video keys on the Remote tab; they do nothing on that model.

## 0.1.0-beta

The first version with the full feature set. It has been checked against a simulated TX-RZ50 and in a fake Home Assistant page, not yet on a live Home Assistant.

- Entities for the main zone: selects (late night and others), numbers (tone, levels, sleep timer, A/V sync), switches (Music Optimizer), Dirac Live slot, audio and video sensors, and a `remote` entity for the on-screen menu keys.
- Zone 2 and zone 3 media players, with source lists that include "follow the main zone".
- Actions `send_raw` and `survey`, and a repair when the core Onkyo integration uses the same receiver.
- Remote card with Main, Modes, Remote, Playing and Zones tabs, and the sidebar page "Onkyo" with receiver settings and rename tools.
- Remote keys come from what the receiver reports, so a model without a Home key does not show one.
- The settings link on the Playing tab shows to administrators only.

## 0.0.2

- Renamed to Onkyo Remote and switched to the Onkyo logo. The integration ID `onkyo_eiscp` is unchanged, so nothing needs to be set up again.

## 0.0.1

First test release. It has one media player and the options to name things as you like.

- Config flow: add a receiver by host, or confirm one found by SSDP. Change the address later with Reconfigure.
- Main zone media player: power, volume (shown as a percentage, with the dB value as an attribute), mute, source and listening mode.
- Source list: the receiver's own input names, one entry each, with no alias chains.
- Listening mode list: one clean name per mode, limited to the modes the current signal allows.
- Options: rename and hide inputs and listening modes, order the inputs, set a maximum volume, and put the volume back after power on.
- Diagnostics with the address and identifiers hidden.

Not in this release: zones 2 and 3, tone and level controls, Dirac Live, sensors and the remote card.
