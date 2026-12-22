# Storyboard: How Automatic Rifles Work (AK-47 3D Cutaway)

- **Project**: `pixel-rifle-shorts`
- **Date**: `2026-12-20`
- **Duration**: `40.0s` (`1200 frames @ 30fps`)
- **BGM**: `BPM 90` 8-bit dark synthwave (`44100Hz Stereo`, target RMS `0.15~0.24`)
- **Cycle Spec**: `12 SHOTS A SECOND = 83.0 MS` (Option A accuracy overhaul baseline)

---

## 1. Three-Act Structure

1. **Opening Hook (`0.00s – 3.00s`)**: Full three-quarter shot demonstrating `6 RPS` -> transitioning to `12 RPS` and smoothly decelerating to a halt -> core question card (`12 SHOTS A SECOND. HOW?`) -> ultra-slow zoom-in on the receiver.
2. **Step-by-Step Breakdown (`3.00s – 34.80s`)**: Decomposes one `83.0 MS` cycle into 6 stages (`FIRE · GAS · UNLOCK · EJECT · FEED · LOCK`) with component close-ups, an oblique 3D rotating-bolt shot, real-time bullet tracking, derivative-based automatic `SLOW-MO 1/N`, 3D-projected callouts, and yellow arrows.
3. **Real-Speed Demo & Finale (`34.80s – 40.00s`)**: Switches to `▶ REAL SPEED` -> fires all 24 remaining rounds at an actual `12 RPS` (`24 -> 0 EMPTY`) -> ejects empty magazine, inserts a fresh 30-round magazine, chambers the first round (`30 -> 29`) -> full-shot zoom-out & ending title.

---

## 2. Detailed Sequence Timeline (11 Sequences)

| # | Range (s) | Speed Badge | Title Text (Line 1 / Line 2) | Timeline Stage & Time | Camera Framing | Core Mechanical Action | Callouts & Arrows | Synced SFX |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `0.00–3.00` | `SLOW-MO 1/N` after `0.85s` | *(Intro Card)* `6 SHOTS A SECOND` -> `12 SHOTS A SECOND. HOW?` | Hidden | 3/4 full shot -> receiver zoom-in | `0.00–0.85s`: 6 RPS demo (`30->25` rds)<br>`0.85–1.85s`: smooth deceleration from 12 RPS to stop (hammer `+1.18 rad`, bolt closed)<br>`1.85–3.00s`: static close-up | - | 5 shots @ 6 RPS (`0.02s~`, `0.1667s` spacing) + decel burst (`0.85–1.85s`) |
| 2 | `3.00–6.50` | `SLOW-MO 1/N` *(auto)* | `THE HAMMER HITS` / `THE FIRING PIN` | `FIRE` (`0.00->4.20 MS`) | Receiver side -> chamber close-up | `3.00–4.80s`: hammer CW strike (`+1.18 -> -0.68 rad`)<br>`4.80–5.65s`: firing pin forward (`0->+0.11`) & primer spark<br>`5.65–6.50s`: powder ignition inside bottleneck case (`bulletX: 6.45->6.85`) | `HAMMER`, `SPRING`, `FIRING PIN`, `PRIMER`, `POWDER` + arc arrow | Hammer release click (`3.10s`), pin strike (`4.80s`), primer spark (`5.15s`), slow powder boom (`5.85s`) |
| 3 | `6.50–10.20` | `SLOW-MO 1/N` *(auto)* | `BANG: THE GAS` / `SHOVES THE BULLET` | `FIRE` (`4.20->5.30 MS`) | Live bullet tracking (`clamp(bulletX, 7.6, 22.8)`) | Bullet accelerates `6.85->26.5` with rifling spin. Gas venting starts right after passing gas port `X=16.25` (`≈8.55s`), muzzle flash erupts at `X=22.8` (`≈9.45s`) | `BULLET` | High-pressure gas hiss (`8.55s`), large muzzle blast (`9.45s`) |
| 4 | `10.20–13.90` | `SLOW-MO 1/N` *(auto)* | `SOME GAS KICKS` / `A PISTON BACK` | `GAS` (`5.30->6.80 MS`) | Gas block close-up (`+Z` open) | High-pressure gas travels up the vertical port and drives piston rearward (`boltCarrierX: 0->-0.85`, free travel, `boltHeadX=0`) | `GAS PORT`, `PISTON`, `BOLT CARRIER` + linear arrow | Sustained gas hiss (`10.20s`), heavy metallic piston strike (`10.90s`) |
| 5 | `13.90–16.70` | `SLOW-MO 1/N` *(auto)* | `WHY BACK?` / `TO RELOAD ITSELF` | `GAS` (`6.80->8.20 MS`) | Receiver medium zoom-out | Bolt carrier continues rearward (`boltCarrierX: -0.85->-1.15`); non-overlapping callout & arrow layout | `BOLT CARRIER` + rearward arrow | Residual gas decay |
| 6 | `16.70–20.70` | `SLOW-MO 1/N` *(auto)* | `THE BOLT TWISTS TO` / `UNLOCK ITS TEETH` | `UNLOCK` (`8.20->11.0 MS`) | **Oblique 3D rotating-bolt close-up** | Cam track slot and cyan cam lug rotate the bolt (`boltTwistRad: 0.0->0.68 rad`), moving locking lugs (`TEETH`) off the abutment into the raceway (`boltCarrierX: -1.15->-1.85`) | `TEETH`, `CAM TRACK` + `arc3D` arrow | Cam/locking lug unlock metallic clicks (`17.30s`, `19.80s`) |
| 7 | `20.70–25.90` | `SLOW-MO 1/N` *(auto)* | `IT PULLS OUT THE CASE` / `AND RE-COCKS THE HAMMER` | `EJECT` (`11.0->36.0 MS`) | Receiver side view | Full bolt retraction (`boltCarrierX: -1.85->-4.20`, `boltHeadX: -0.15->-4.15`), hammer re-cocks (`-0.68->+1.18 rad`). At `24.10s`, spent case hits fixed `EJECTOR` (`X=+0.25`) and tumbles upward/rearward (`-X, +Y, +Z`) | `HAMMER`, `CLAW`, `EJECTOR` + CCW arc arrow | Bolt slide (`20.90s`), hammer re-cock click (`23.50s`), ejector brass clink (`24.10s`) |
| 8 | `25.90–29.80` | `SLOW-MO 1/N` *(auto)* | `THE SPRING SHOVES IN` / `A NEW ROUND` | `FEED` (`36.0->68.0 MS`) | Receiver / feed ramp close-up | Recoil spring drives bolt forward (`boltCarrierX: -4.20->-0.95`, `boltHeadX: -4.15->-0.05`, keeping `boltTwistRad=0.68`). When bolt face (`4.10+boltHeadX`) touches top cartridge, `magHideTop=true` and round feeds up ramp (`magRoundsCount=24`) | `SPRING`, `NEW ROUND` + forward linear arrow | Recoil spring forward drive (`26.50s`), chambering click (`29.20s`) |
| 9 | `29.80–34.80` | `SLOW-MO 1/N` *(auto)* | `TRIGGER STILL HELD?` / `IT TRIPS THE HAMMER AGAIN` | `LOCK` (`68.0->83.0 MS`) | Trigger / auto-sear / hammer close-up | `29.80–31.30s`: bolt twists locked (`boltTwistRad: 0.68->0.0 rad`)<br>`31.30–32.90s`: trip lug rotates auto-sear (`CATCH`, `0.0->-0.52 rad`)<br>`32.90–34.80s`: hammer drops (`+1.18->-0.68 rad`) & re-strike spark | `CATCH`, `TRIGGER`, `HAMMER` | Bolt lock click (`30.80s`), auto-sear trip click (`32.10s`), 2nd hammer strike (`34.50s`) |
| 10 | `34.80–36.80` | `▶ REAL SPEED` | None | Rounds counter (`ROUNDS 24 -> 0 EMPTY`) | Medium shot | True **`12.0 RPS`** burst! Expends all 24 rounds in 2.0s (`24->0`), uniform ejection vector (`-X, +Y, +Z`), `triggerPull=1.0` | - | **24 shots @ 12 RPS** (`34.80s~`, `0.0833s` spacing) + brass clink (`+0.04s`) |
| 11 | `36.80–40.00` | `▶ REAL SPEED` | `FULL-AUTO CYCLE` / `12 SHOTS A SECOND` | Rounds counter (`EMPTY -> 30 -> 29`) | Mag swap -> 3/4 full shot zoom-out | `triggerPull=0.0`<br>`36.80–37.55s`: mag catch pressed & empty mag drops out<br>`37.55–38.30s`: fresh 30-rd mag rocks in<br>`38.30–39.05s`: bolt racks back/forward to chamber first round (`30->29`, hammer `+1.18 rad`)<br>`39.05–40.00s`: full-shot zoom-out & ending title | - | Mag catch click (`36.85s`), empty mag drop thud (`37.30s`), fresh mag seat (`38.15s`), bolt pull (`38.55s`) & forward lock (`38.95s`) |

---

## 3. 3D Anchor List (`rifleModel.js`, 18 Total)

### Existing Anchors (14 — Option A coordinate realigned)
- `HAMMER`: Hammer head/arm (pivot `[0.35, -0.82, 0.05]`, cocked `+1.18 rad` / fired `-0.68 rad`)
- `SPRING_HAMMER`: Coaxial torsion hammer spring (near `[0.35, -0.82, 0.05]`)
- `FIRING_PIN`: Firing pin rear/body (centered at `Z=0.00`, world `X ∈ [1.62, 4.07]`)
- `POWDER`: Gunpowder region inside bottleneck chamber case
- `BULLET`: Flying bullet inside barrel (synced with rifling spin)
- `GAS_PORT`: Center of vertical gas port channel (`X=16.25`, `Y ∈ [0.55, 1.78]`)
- `PISTON`: Gas piston head (`X_local=15.65`, `Y=1.78`)
- `BOLT_CARRIER`: Bolt carrier body (`X_local ∈ [-1.60, +3.20]`)
- `TEETH`: Cyan rotating bolt locking lugs (`boltHeadGroup` local `X_local=+0.18`, `Y=±0.58`)
- `CLAW`: L-shaped extractor claw (`X_local=+0.52..+0.68`, `R=0.38`)
- `SPRING_RECOIL`: Recoil spring and guide rod (fixed at `X=-6.15`, rest length `L0=5.40`)
- `NEW_ROUND`: Fresh cartridge climbing feed ramp into chamber
- `CATCH`: Auto-sear pivot and latch (`[-1.35, +0.18, 0.12]`)
- `TRIGGER`: Trigger pivot / upper sear hook (`[-1.65, -1.25, 0.05]`)

### Newly Added Anchors (4)
- `EJECTOR`: Fixed ejector lug on left guide rail (`X=+0.25, Y=0.15, Z=-0.28`)
- `CAM_TRACK`: Diagonal cam track slot on bolt carrier (`X_local +1.7..+2.9, Y +0.05..+0.68, Z=+0.52`)
- `FOLLOWER`: Dynamic metal follower inside magazine (tracks bottom-most round / rises to feed lips when empty)
- `PRIMER`: Center of silver primer on base of bottleneck 7.62×39mm case (`X=4.12`)
