<div align="center">

<img src="assets/icon.png" alt="" width="104" height="104">

# VoltScope

**What voltage reaches your UPS, what it gives to your devices and how much you are using.**

![Windows 11](https://img.shields.io/badge/Windows-11-1c67b0?style=flat-square)
[![Latest version](https://img.shields.io/github/v/release/wolkowyski/voltscope?style=flat-square&label=version&color=bf4d12)](https://github.com/wolkowyski/voltscope/releases/latest)
[![MIT license](https://img.shields.io/badge/license-MIT-1f7a4d?style=flat-square)](LICENSE)

[Español](README.md) &nbsp;|&nbsp; [**Download**](https://github.com/wolkowyski/voltscope/releases/latest) &nbsp;|&nbsp; [How to use it](#how-to-use-it) &nbsp;|&nbsp; [What it shows](#what-it-shows) &nbsp;|&nbsp; [How much to believe](#how-much-to-believe-each-figure)

</div>

![192 V come in, the UPS adds 28 and 220 go out, with about 220 W in use. Below, the UPS in 3D over a relief map](docs/img/now.webp)

VoltScope reads your UPS over USB and shows live what comes in, what goes out and how much it corrects. It keeps the high voltages, the low ones and the outages, and measures how the battery responded in each one. You can see it from the PC or the phone, in Spanish or in English.

- **It only reads.** It cannot turn off or change anything in the UPS.
- **It tells you when a figure is not real.** This UPS reports 100 % of charge and "self-test passed" with a spent battery.
- **It is a single file.** No installer, drivers, administrator, accounts or internet.

It is made for the **TRV NEO 850**, sold in Argentina, which is a Powercom inside.

> The background is a map where the height is the voltage: each contour line is 2 V. If the voltage rises, so does the ground; the more unstable it is, the faster it moves; in an outage it goes flat.

## At a glance

| | |
|:---:|:---:|
| ![The UPS taken apart: the battery, the transformer and the board, with its relays, transistors and capacitors in the air](docs/img/inside.webp) | ![The consumption of now on three scales: percent, watts of 510 and VA of 850](docs/img/power.webp) |
| **The UPS comes apart.** Touch a part to see it close up and know how it works | **The consumption,** in percent, watts and VA, with what it adds up to per day and per month |
| ![The curve of the UPS: the full dots are the times that it raised the voltage and the empty ones, those that it let it through](docs/img/curve.webp) | ![A day in the history: in the evening the voltage goes below normal and the UPS raises it](docs/img/day.webp) |
| **The curve of your UPS:** at what voltage it begins to correct and when it lets go | **A whole day:** what came in, what went out and when it was corrected |
| ![A month in the history, with its summary](docs/img/history.webp) | ![The welcome: the UPS opens and comes closer while the text explains each part](docs/img/welcome.webp) |
| **A month:** the extremes of each day, the outages and the worst hours | **The welcome** goes around the UPS and explains where each figure comes from |

The pictures use sample data, and show the page in Spanish. The **EN** button at the top changes the language.

## How to use it

You need 64-bit Windows 11 and a [compatible UPS](#where-it-works) connected over USB.

1. Download `voltscope.exe` from the [latest version](https://github.com/wolkowyski/voltscope/releases/latest) and keep it wherever you want. It is a single file, with no installer and no administrator rights.
2. Open it. The page opens, and an icon with the volts of now stays next to the clock. It is not signed, so Windows may show a SmartScreen warning the first time.
3. The first time, a welcome takes you to what the UPS cannot know: what is in each outlet, what you pay for the kWh, whether it starts with Windows, and the phone. Everything can be skipped.

It is worth turning on **Start with Windows** in *Settings*: the history only builds while VoltScope is open.

To update it, close it from the icon and replace the file with the new one. Your data is in another folder and stays.

If it does not find the UPS, `voltscope diagnose` shows what it answers for 7 seconds.

## What it shows

| Page | What is in it |
|---|---|
| **Now** | How much comes in, how much goes out, the difference and how much is used. The UPS in 3D turns, opens and comes apart, with the electricity running along the cables according to what is going on. Below, the summary of today, the profile from the last 5 minutes to 24 hours, the whole scale, the last things that happened and how the battery is |
| **Consumption** | The watts and the VA over the 510 W and 850 VA that it can give, what percentage it is, and how much is left before the limit. The kWh and the cost of today, of the month and by the end of it |
| **History** | Each day, week, month or year: how much of the time it was fine, the extremes, the outages, how much the UPS corrected, how much was used and the worst hours. It can be printed or downloaded for Excel |
| **Data** | Everything that the UPS reports and what its manual says, what each thing means and how much it can be believed. The curve of the UPS and its eight signals |
| **Settings** | Outlets, normal voltage, notifications, price of the kWh, phone, looks, language and help. They save themselves |

### What it writes down

| Event | When | Windows notification |
|---|---|---|
| Power outage | As soon as the UPS says that there is no mains. It is saved at once and while it lasts, in case the PC turns off | At once |
| Low or high voltage | Out of the normal: 202 to 238 V, or what you choose. It ends when it is back for 2 minutes | After 30 seconds |
| The UPS raises or lowers the voltage | The output moves away from the input. It keeps by how much | After 10 seconds |
| Close to the limit | The consumption goes over 90 % of the 510 W that the UPS can give | After 10 seconds |
| Short spike or dip | The UPS reports a jolt between two readings | No |
| Outlets off | There is power, but the UPS cut its output | At once |
| The PC turned off suddenly | When it comes back, if nobody closed the program and the UPS had not told of an outage | No |
| No data | 10 seconds without an answer. It is not mistaken for an outage | After 2 minutes |

You choose which ones to hear about in *Settings*.

### Part by part

With the UPS open or taken apart, touch a part to see it alone and close up. It turns, it opens to show what is inside, it explains how it works with something to try, and it tells what it did in your UPS.

![The transformer opened: the iron core with its two wires. Beside it, a control to move the voltage and see when it corrects](docs/img/part.webp)

### The black box

Every reading of the UPS is kept, one each second or two. Touch anything that happened to see the 2 minutes before it and the 2 after: what came in, what went out, the consumption and the battery, with what changed told step by step. It can be played again.

![An outage close up: the voltage goes down in steps, the UPS raises it for some seconds and in the end the power goes out](docs/img/closeup.webp)

The last 7 days are kept whole. After that, only what is around the outages, the spikes, the outlets turned off and the times when the PC turned off suddenly.

## How much to believe each figure

Each figure carries its mark, and tells why when you touch it. What was measured, and how, is in the [research](docs/RESEARCH.md) (in Spanish).

| Mark | What it means | Figures |
|---|---|---|
| **Solid** | It was checked with measurements on this UPS | Input and output voltage, correction, battery voltage, state, alarm |
| **Rough** | It is a hint, not a measure | Watts, VA and their percentage, frequency, last spike |
| **From its manual** | The maker promises it | Highest power, power factor |
| **Not real** | The UPS reports it, but it does not match what happens | Load percentage, battery charge, runtime, self-test, temperature, date |

**The watts are an estimate.** The UPS only reports a percentage, and it falls short: with 10 %, the processor and the graphics card alone were already using more than 10 % of 510 W. VoltScope corrects it, and the sum can be wrong by 20 % to each side. It can be corrected in *Settings* with a plug-in meter, or with what [WattScope](https://github.com/wolkowyski/wattscope) says if it is open on the same PC.

## From the phone

It is the same page, only to look. It comes turned off: turn it on in *Settings*, **Phone**, and come in by scanning a code.

![The page on a narrow screen: now, the consumption, the history and the relays close up](docs/img/phone.webp)

- **At home,** with the phone on the same wifi. The data travels unencrypted, so use it on a network that you trust. The first time, Windows asks for permission to let it through the firewall: it is only for this program and your network.
- **Away,** with [Tailscale](https://tailscale.com/download) on both devices. It is encrypted and no ports have to be opened.

## What it does not do

- **It gives no orders to the UPS,** like silencing the alarm or turning the outlets off.
- **It does not turn the PC off.** Windows does that when the UPS reports a critical battery. With a spent battery it may not have time.
- **It does not work out the runtime.** The one that the UPS reports is false, and an own one needs a healthy battery to measure.
- **It does not replace a meter.** It measures what the UPS sees, in steps of 2 V.

## Privacy

- There are no accounts, telemetry or internet. The page only opens from the same PC, unless you turn the phone on.
- Everything is kept in `%LOCALAPPDATA%\voltscope`, in text files: `config.txt`, `history.csv`, `events.csv`, `curve.csv` and the folder `detail`, with the black box. They are about 6 MB per year, plus some 12 MB of the last 7 days.
- To erase everything: turn off *Start with Windows*, close it from the icon and delete that folder and the executable. If you let the phone in, delete the `voltscope` rule of the firewall too.

## Where it works

| | Tested | Not tested |
|---|---|---|
| UPS | TRV NEO 850 (USB `0D9F:0004`) | Other TRV or Powercom units with that same identifier. The limits and the drawing are the ones of the NEO 850 |
| Browser | Chrome | Firefox, Edge |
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
| `web/` | The page, with no libraries or build step. It goes inside the executable |
| `assets/` | The icon and the details of the executable |
| `data/` | [Real recordings](data/README.md) of this UPS, which the tests use |
| `tools/` | The read-only probe used to investigate the UPS |
| `docs/` | [Architecture](docs/ARCHITECTURE.md): how it is made and why. [Research](docs/RESEARCH.md): what was measured and how. Both in Spanish |

## License

[MIT](LICENSE). VoltScope is not related to TRV or Powercom.
