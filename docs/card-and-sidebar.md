# Card and sidebar page

## The card

Edit a dashboard, add a card, and pick Onkyo Remote. Choose the receiver in the card editor. Tabs a model cannot use are hidden.

| Tab | What it holds |
|---|---|
| Main | Power, volume (tap the reading to switch between percent and dB), mute, input |
| Modes | Every listening mode the signal allows |
| Remote | Menu keys |
| Playing | Audio and video information, sound settings |
| Zones | Zone 2 and zone 3 power, volume and input |

![Modes tab](images/card-modes-dark.png)
![Remote tab](images/card-remote-dark.png)
![Playing tab](images/card-playing-dark.png)
![Zones tab](images/card-zones-dark.png)

## Names

Press Edit on the Input or Modes group. Rename an item, hide it, or drag inputs to change their order. An empty name goes back to the receiver's own name. Only administrators can change names.

![Rename inputs](images/card-rename-inputs.png)

## The sidebar page

The Onkyo entry in the sidebar is the receiver's full setup, the place the removed Web Setup page used to be. It works for every receiver. A receiver that has no Dirac Live, THX or zones simply does not show them.

![Sidebar page](images/panel-remote.png)

The areas are tabs on top. The button at the right of the toolbar switches them to a side list with a summary of each area. The choice is kept per browser. On a phone the areas are a row of chips.

| Area | Sub-tabs | What it holds |
|---|---|---|
| Remote | | The remote card, tone and levels, and status tiles: temperature with a 24 hour graph, what is playing, model and firmware, speaker layout and Dirac slot |
| Sound | Tone and options, Equalizer, Audio formats | Bass, treble, late night, Music Optimizer, a 15 band equalizer with three presets, Dolby, DTS, IMAX and THX options |
| Speakers | Room, Crossover, Layout | A top view of the room: tap a speaker for its level, distance and crossover |
| Inputs | Inputs, Listening modes | Every input as its own page: names, jacks, skip, start volume, defaults. Listening modes in folded groups |
| Video and HDMI | TV out, HDMI control | HDMI out, upscaling, on-screen menu, CEC, ARC |
| Zones | Zones, Options | Output level, maximum and power-on volume for each zone |
| System | Volume, Power, Bluetooth, Display and lock | Volume limits, power-on volume, auto standby, Bluetooth, dimmer, locks |

![Room view, levels](images/panel-room-levels.png)
![Room view, distances](images/panel-room-distances.png)
![Crossover](images/panel-crossover.png)
![Tone and options](images/panel-sound.png)
![Equalizer](images/panel-eq.png)
![Inputs](images/panel-inputs.png)
![Listening modes](images/panel-modes.png)
![Video and HDMI](images/panel-video-light.png)
![Zones](images/panel-zones.png)
![Volume limits](images/panel-volume.png)

Things to know:

- Only administrators can change a value.
- Every volume shows dB and percent. Percent is the remote card's scale: 100 % is the Home Assistant volume limit (the limit of a zone for its own volume).
- Speaker levels, distances and crossovers belong to the Dirac Live calibration. The first change to a value saves the old one; the bar above the room offers Restore and Keep. The saved values last until Home Assistant restarts or the integration reloads.
- Levels move in 0.5 dB steps. Distances and the Dirac Live slot of an input are shown, not changed, until their meaning is confirmed on the receiver.
- The speaker layout and the network are shown or left out and never changed.
- Renamed inputs and modes always show the receiver's own name beside the new one.
- A receiver that does not answer the setup commands shows a note and only the sound settings, names and Home Assistant's own options. A receiver in standby may not answer; press Try again after switching it on.

On a phone the same page is one column:

![Sidebar page on a phone](images/panel-phone-room.png)
