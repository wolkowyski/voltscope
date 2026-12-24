<div align="center">

<img src="docs/img/banner.svg" alt="VoltScope. On the right, 100 real seconds of a UPS: some 194 V come in and some 222 go out" width="100%">

[Español](README.md) &nbsp;|&nbsp; **English**

**What voltage reaches your UPS, what it gives to your devices and how much you are using.**

![Windows 11](https://img.shields.io/badge/Windows-11-1c67b0?style=flat-square)
[![Latest version](https://img.shields.io/github/v/release/wolkowyski/voltscope?style=flat-square&label=version&color=af4610)](https://github.com/wolkowyski/voltscope/releases/latest)
[![Tests](https://img.shields.io/github/actions/workflow/status/wolkowyski/voltscope/release.yml?style=flat-square&label=tests&color=1e764a)](https://github.com/wolkowyski/voltscope/actions/workflows/release.yml)
![Rust](https://img.shields.io/badge/Rust-2024-866100?style=flat-square)
[![MIT license](https://img.shields.io/badge/license-MIT-5a6a6f?style=flat-square)](LICENSE)

[**Download**](https://github.com/wolkowyski/voltscope/releases/latest) &nbsp;|&nbsp; [Getting started](#getting-started) &nbsp;|&nbsp; [What it shows](#page-by-page) &nbsp;|&nbsp; [How much to believe](#how-much-to-believe-each-figure) &nbsp;|&nbsp; [How it is made](#how-it-is-made)

</div>

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/img/now.webp">
  <img src="docs/img/anim-now.webp" alt="194 V come in, the UPS adds 28 and 222 go out, with about 230 W in use. Below, the UPS in 3D turns, opens and comes apart" width="100%">
</picture>

VoltScope reads your UPS over USB and shows live what comes in, what goes out and how much it corrects. It keeps the high voltages, the low ones and the outages, and measures how the battery responded in each one. You can see it from the PC or the phone, in Spanish or in English.

It is made for the **TRV NEO 850 and 650**, sold in Argentina, which are Powercom inside.

| <img src="docs/img/icon-reads.svg" alt="" width="40"><br>It only reads | <img src="docs/img/icon-honest.svg" alt="" width="40"><br>It tells when a figure is not real | <img src="docs/img/icon-file.svg" alt="" width="40"><br>It is a single file |
|---|---|---|
| It sends something to the UPS only if you ask or schedule it: silence the alarm or run a self-test. It cannot turn the outlets off. | What the UPS reports wrong is crossed out, with the reason. What is estimated is shown as a range. | 1.7 MB. No installer, drivers, administrator rights, accounts or internet. |

## Why it exists

On 23 December 2026, a NEO 850 reported 100 % of battery, and that same morning it had passed its self-test. The power went out with a single monitor plugged in, and it turned off after 7 seconds.

With power, this UPS does not know how its battery is: the 13.7 V that it reports are the ones of the charger. VoltScope separates what is true from what is not, and keeps every reading so that an outage can be seen again. This is that one, played over the UPS taken apart:

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/img/replay.webp">
  <img src="docs/img/anim-cut.webp" alt="An outage step by step: the input falls to 0 V, the relays let go of the mains, the transistors make the 220 V, the battery sinks from 13.6 to 10.3 V and the outlets are left without voltage" width="100%">
</picture>

You can see any of yours like this. If you have not had any yet, it comes with this one and an example with a healthy battery.

## What the UPS does with each voltage

A bad voltage does not mean that the UPS uses its battery. Its transformer has a step to raise it and another to lower it, and corrects it that way without spending the battery. VoltScope tells you which one it is in and how many volts it adds or takes away.

<img src="docs/img/zones.en.svg" alt="What goes out for what comes in. Below 165 V it uses the battery; from 165 to 200 it raises it 14 %; from 200 to 240 it lets it through; from 240 to 275 it lowers it 13 %; above 275 it uses the battery" width="100%">

The green band is the normal: 220 V, 8 % to each side. The stretches overlap because the UPS remembers its step, so as not to change all the time: it begins to raise it near 200 V and lets go near 208.

<sub>The raise was measured on a NEO 850. The limits of the battery come from its manual. The lowering, from the manuals of other Powercom units: it has not been seen on this one yet.</sub>

> The background of the page is a map where the height is the voltage, with a contour line every 2 V. If the voltage rises, so does the ground. The more unstable it is, the faster it moves, and in an outage it goes flat.

## At a glance

### The circuit, live

The same UPS as an electrical diagram: where the electricity goes right now, with the voltage of each stretch, the step of the transformer and how the battery is. Each component opens its own page.

![The diagram with 194 V in: the mains, in blue, goes through the fuse and the relays, the transformer adds 28 V and the outlets get 222 V, in green. Below, the battery, the inverter, the controller and the PC](docs/img/diagram.webp)

### The lab

A UPS that the page works out, to try things without risk: nothing gets to yours. You move the voltage that comes in, the watts that are plugged in or the age of the battery, and the UPS in 3D, the figures and the electricity respond as the real one would. Each control shows its sum.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/img/lab.webp">
  <img src="docs/img/anim-lab.webp" alt="The lab: the voltage falls and the UPS raises it, it rises and the UPS lowers it, the power goes out and the battery works. When it is aged to 5 years, it sinks" width="100%">
</picture>

With power, a 5-year battery shows the same as a new one. In an outage, it sinks in seconds. How each one ages is an example; how long a new one lasts comes from the table of its maker.

### Part by part

Touch a part of the UPS taken apart to see it alone, close up and opened. Beside it there is something to try, and what you do also happens in the part. Further down there is the physics with your figures, how it is drawn in a plan, what it did in your UPS and how it shows if it fails.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/img/part.webp">
  <img src="docs/img/anim-part.webp" alt="The camera goes up to the relays, which turn transparent. With current in the coil, the plate goes down and the contacts touch" width="100%">
</picture>

> [!WARNING]
> Do not open your UPS to compare: it keeps a dangerous voltage even unplugged. The type of each part is real, but its exact place is an example.

### The rest

| ![The watts of each half hour over the 510 that it can give, in green, yellow, orange and red, with the times that were not measured hatched](docs/img/power.webp) | ![A console, a monitor and a router added to what is used already: it fits, but barely](docs/img/plan.webp) |
|:---:|:---:|
| **The consumption,** in percent, watts and VA, with what it adds up to per day and per month. The colour changes at 50, 80 and 90 % | **What else can I plug in?** Choose devices and it tells whether the UPS stands them and how long an outage would last |
| ![Two weeks side by side: time within the normal, average, lowest, highest, outages and their difference](docs/img/compare.webp) | ![A month hour by hour: each square has the colour of its voltage and the outages are in red](docs/img/history.webp) |
| **One time next to another:** a day, week, month or year against any other, with what got better or worse | **The map of a month,** hour by hour, with the outages and the best and worst hours |
| ![The battery in 3D, what is known of it and its log with each outage](docs/img/battery.webp) | ![An outage close up: the voltage goes down in steps, the UPS raises it for some seconds and in the end the power goes out](docs/img/closeup.webp) |
| **The battery:** how it really is, its age, its warranty and each outage that it faced | **The black box:** the 2 minutes before and the 2 after anything that happened |
| ![Two rules joined by lines, what comes in at the top and what goes out at the bottom, with the one of 204 V pointed at: the UPS added 30 V](docs/img/curve.webp) | ![The eight lights that the UPS sends, with their colour and their meaning: mains present, correction active, no alerts](docs/img/signals.webp) |
| **How the UPS corrects:** the slanted lines are the times that it moved the voltage | **The eight signals of the UPS,** live, with what each one means |

<img src="docs/img/mini.webp" alt="194 V that go out as 222, 230 W, 44 %" align="right">

**The small window** keeps the volts and the watts in sight, over everything else, while you play. It does not use the graphics card: it is drawn only when a figure changes. A game in exclusive full screen covers it; in a borderless window it shows.

<sub>The pictures use sample data, except the outage played again, and show the page in Spanish. The **EN** button at the top changes the language.</sub>

## Getting started

You need 64-bit Windows 11 and a [compatible UPS](#where-it-works) connected over USB.

1. Download `voltscope.exe` from the [latest version](https://github.com/wolkowyski/voltscope/releases/latest) and keep it wherever you want.
2. Open it. Its window opens, and an icon with the volts of now stays next to the clock. Closing the window does not close it: it goes on measuring, and the icon opens it again.
3. The first time, a welcome asks what the UPS cannot know: what is in each outlet, what you pay for the kWh, whether it starts with Windows and whether you want it on the phone. Everything can be skipped.
4. If your UPS is not a NEO 850, choose which one it is in *Settings*, **Your UPS**: the limits and the notifications come from there.

It is worth turning on **Start with Windows** in *Settings*: the history only builds while VoltScope is open.

<details>
<summary><b>Windows shows a warning when it opens</b></summary>
<br>

It is SmartScreen, and it shows because the file is not signed: a certificate to sign it has to be paid for. What it does have is a GitHub certificate that tells which code it came out of. It is checked with [GitHub CLI](https://cli.github.com/):

```powershell
gh attestation verify voltscope.exe --repo wolkowyski/voltscope
```

</details>

<details>
<summary><b>Updating it</b></summary>
<br>

Close it from the icon and replace the file with the new one. Your data is in another folder and stays.

</details>

<details>
<summary><b>It does not find the UPS, or it keeps disconnecting</b></summary>
<br>

`voltscope diagnose` shows what it answers for 7 seconds.

If it comes and goes, try another USB cable first. The chip that talks to the PC is powered through that same cable: a bad one cuts both its data and its power. VoltScope keeps it as a time without data and does not mistake it for an outage.

Neither UPSMON Pro nor any driver is needed: the one that Windows installs by itself is enough.

</details>

<details>
<summary><b>Turning the PC on by itself when the power comes back</b></summary>
<br>

It is set in the BIOS of the PC, as «Restore on AC Power Loss» or something like it: the name depends on the maker. With **Start with Windows** on, VoltScope measures again from that moment.

</details>

## Page by page

| Page | What is in it |
|:---:|---|
| <img src="docs/img/icon-now.svg" alt="" width="36"><br>**Now** | How much comes in, how much goes out, the difference, how much is used and the frequency. The UPS in 3D or its electrical diagram, with the electricity running according to what is going on. The summary of today, the last events, the battery, and a chart of the voltage, the consumption, the battery or the frequency from the last 5 minutes to 24 hours |
| <img src="docs/img/icon-power.svg" alt="" width="36"><br>**Consumption** | The watts and the VA over the ones that it can give, and how much is left before the limit. The kWh and the cost of today, of the month and by the end of it. And a list of devices to know what else you can plug in |
| <img src="docs/img/icon-history.svg" alt="" width="36"><br>**History** | Each day, week, month or year: how much of the time it was fine, the extremes, the outages, how much the UPS corrected and the worst hours. It can be compared with another time, sorted and filtered in a table, printed or downloaded for Excel |
| <img src="docs/img/icon-data.svg" alt="" width="36"><br>**Data** | Everything that the UPS reports and what its manual says, what each thing means and how much it can be believed |
| <img src="docs/img/icon-lab.svg" alt="" width="36"><br>**Lab** | A UPS that is worked out, to move the voltage, what you plug in and the age of the battery, and to cut its power |
| <img src="docs/img/icon-settings.svg" alt="" width="36"><br>**Settings** | Outlets, which UPS you have, purchase and warranties, normal voltage, notifications, small window, price of the kWh, phone, looks, language and copy of the data. They save themselves |

<details>
<summary><b>What it writes down, and when Windows tells you</b></summary>
<br>

| Event | When | Notification |
|---|---|---|
| Power outage | As soon as the UPS says that there is no mains. It is saved at once and while it lasts, in case the PC turns off | At once |
| Low or high voltage | Out of the normal: 202 to 238 V, or what you choose. It ends when it is back for 2 minutes | After 30 seconds |
| The UPS raises or lowers the voltage | The output moves away from the input. It keeps by how much | After 10 seconds |
| Close to the limit | The consumption goes over 90 % of the watts that the UPS can give | After 10 seconds |
| Short spike or dip | The UPS reports a jolt between two readings | No |
| Outlets off | There is power, but the UPS cut its output | At once |
| The PC turned off suddenly | When it starts, if nobody closed the program, Windows was not shut down as usual and the UPS had not told of an outage | When VoltScope starts |
| No data | 10 seconds without an answer. It is not mistaken for an outage | After 2 minutes |
| Warranties and battery replacement | With the dates that are set in *Settings* | A month before, and on the day of the replacement |

You choose which ones to hear about in *Settings*. Besides the events, every reading is kept, one each second or two. The last 7 days stay whole; after that, only what is around the outages, the spikes, the outlets turned off and the times when the PC turned off suddenly.

</details>

## How much to believe each figure

Each figure carries its mark, and tells why when you touch it. What was measured, and how, is in the [research](docs/RESEARCH.md) (in Spanish).

| Mark | What it means | Figures |
|:---:|---|---|
| **Solid**<br><img src="docs/img/mark-firm.svg" alt="Whole line" width="48"> | It was checked with measurements on this UPS | Input and output voltage, correction, battery voltage, state, alarm |
| **Rough**<br><img src="docs/img/mark-rough.svg" alt="Dashed line" width="48"> | It is a hint, not a measure | Watts, VA and their percentage, frequency, last spike |
| **From its manual**<br><img src="docs/img/mark-spec.svg" alt="Double line" width="48"> | The maker promises it | Highest power, power factor |
| **Not real**<br><img src="docs/img/mark-false.svg" alt="Dotted line" width="48"> | The UPS reports it, but it does not match what happens | Load percentage, battery charge, runtime, self-test, temperature, date |

**The watts are an estimate.** The UPS only reports a percentage, and it falls short: with 10 %, the processor and the graphics card alone were already using more than 10 % of 510 W. VoltScope corrects it, and the sum can be wrong by 20 % to each side. It can be corrected in *Settings* with a plug-in meter, or with what [WattScope](https://github.com/wolkowyski/wattscope) says if it is open on the same PC.

**The temperature is fixed on this model.** The NEO 850 reports 25.0 °C in every reading, because it has no sensor. Other Powercom units do measure it: if the value changes, VoltScope shows it as a real figure.

## How it is made

<img src="docs/img/flow.en.svg" alt="The UPS is read over USB, read only. voltscope.exe reads 5 times per second, drops what is damaged, decides what happened and keeps it on the disk. From there it goes to its window, to the icon and the notices, to the small window and, if it is turned on, to the phone" width="100%">

- **A single dependency:** `windows-sys`, the functions of Windows for Rust. The 3D drawing is WebGL 2 and the page uses no libraries.
- **It does not get in the way.** In the background it uses 2 MB of memory and hardly any processor, measured for 12 seconds on a Ryzen 5 7600. The open window takes more: it is the engine of Edge.
- **It stands an outage.** The beginning of an outage is written to the disk at once, because the PC may turn off at that instant.
- **It is tested with real outages.** The tests play [recordings of this UPS](data/README.md), and run before each version comes out.

The detail and the reason of each decision are in the [architecture](docs/ARCHITECTURE.md). What was measured, and how, in the [research](docs/RESEARCH.md). Both in Spanish.

## What you can ask of the UPS

From the PC, by touching the front button on the drawing:

- **Silence the alarm, or turn it on.** It can also be done from the icon next to the clock, or by the hour: in *Settings*, **Notices and alarm**, you choose when it is silenced by itself and the Windows notifications come without sound.
- **Run a self-test:** a few seconds on battery. It has to be held, and it is off if the battery did not hold in the last outage, because it would turn your PC off.

VoltScope opens the UPS to write at that instant and nothing else. In that same window you can press a make-believe button to see what the real one does depending on how long you hold it.

### What it does not do

- **It does not turn the outlets off** or set times for it: the PC hangs from them.
- **It does not turn the PC off.** Windows does that when the UPS reports a critical battery. With a spent battery it may not have time.
- **It does not measure the runtime.** The one that the UPS reports is false. VoltScope works out how long a new battery would last with your consumption; yours is known in each outage.
- **It does not replace a meter.** It measures what the UPS sees, in steps of 2 V.

## From the phone

It is the same page, only to look. It comes turned off: turn it on in *Settings*, **Phone**, and come in by scanning a code.

![The page on a narrow screen: now, the consumption, the history and the relays close up](docs/img/phone.webp)

- **At home,** with the phone on the same wifi. The data travels unencrypted, so use it on a network that you trust. The first time, Windows asks for permission to let it through the firewall: it is only for this program and your network.
- **Away,** with [Tailscale](https://tailscale.com/download) on both devices. It is encrypted and no ports have to be opened.

## Privacy

There are no accounts, telemetry or internet. The data can only be seen from the same PC, unless you turn the phone on.

<details>
<summary><b>Where your data is, and how to move it or erase it</b></summary>
<br>

- Everything is kept in `%LOCALAPPDATA%\voltscope`, in text files: `config.txt`, `history.csv`, `events.csv`, `curve.csv` and the folder `detail`, with the black box. They are about 9 MB per year, plus some 15 MB of the last 7 days. In `webview`, Windows keeps what the window needs.
- To take it to another PC, in *Settings*, **Your data**, save a copy in a single file and bring it there. It adds to what there is without repeating anything. The key of the phone is not in it.
- To erase everything: turn off *Start with Windows*, close it from the icon and delete that folder and the executable. If you let the phone in, delete the `voltscope` rule of the firewall too.

</details>

## Where it works

| | Tested | Not tested |
|---|---|---|
| UPS | TRV NEO 850 (USB `0D9F:0004`) | TRV NEO 650, with its limits in *Settings*. Other Powercom units (`0D9F`): VoltScope tries to read them and says so if it cannot. The NEO 650A and 850A have no USB |
| Orders | Alarm and self-test, with the probe and on a NEO 850 | The same ones from VoltScope |
| Window | Its own, with the WebView2 that Windows 11 brings, Chrome and the small window | Firefox, Edge. The small window over a game |
| Phone | The page in a narrow window and the access through the network, from the same PC | A real phone, Tailscale |

## Development

With [Rust](https://rustup.rs/) installed:

```powershell
git clone https://github.com/wolkowyski/voltscope
cd voltscope
cargo build --release            # it ends up in target\release\voltscope.exe
cargo test                       # reading, events, history and server
node --test web/page.test.js     # what the page says; it installs nothing
```

`cargo fmt --check`, `cargo clippy --all-targets -- -D warnings` and `npx prettier@3.10.3 --check web` have to pass too.

To see an outage without cutting the power, the development build plays a real recording. With another data folder it opens beside the usual one, on the next port.

```powershell
$env:VOLTSCOPE_PLAY='data\corte-monitor.csv'; $env:VOLTSCOPE_DATA="$env:TEMP\voltscope-test"; cargo run
```

| Folder | What is in it |
|---|---|
| `src/` | The program: reading the UPS, deciding what happened, keeping it, serving the page and the icon |
| `web/` | The page, with no libraries or build step: what is shared in `base`, the 3D drawing in `ups3d`, and each page in `now` and `pages`. It goes inside the executable |
| `assets/` | The icon and the details of the executable |
| `data/` | [Real recordings](data/README.md) of this UPS, which the tests use |
| `tools/` | The read-only probe used to investigate the UPS |
| `docs/` | [Architecture](docs/ARCHITECTURE.md) and [research](docs/RESEARCH.md), both in Spanish, and the pictures |

## License

[MIT](LICENSE). VoltScope is not related to TRV or Powercom.
