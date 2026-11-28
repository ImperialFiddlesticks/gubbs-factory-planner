# Demo script: "Friday at Ten"

Hands-on walkthrough for recording the demo video (about 5 minutes). Every step has been
replayed against the app's real layout checks, so the warnings below are what you will see.

Positions are in metres from the top-left corner of the floor. Drop items roughly by eye
(the zone names help), then type the exact numbers in the right panel under
**Position and dimensions**.

**Record in this order (Scenes 1–11) and rearrange in the video editor:** the confetti in
Scene 10 goes at the very end (Friday 10:00), the compare in Scene 11 before it.

---

## Setup (off camera)

1. Clear the browser storage: press **F12** → **Console**, paste and press Enter:
   ```js
   Object.keys(localStorage).filter(k => k.startsWith('gubbs-')).forEach(k => localStorage.removeItem(k)); location.reload()
   ```
2. On the welcome page, click **Load the demo projects (Workshop 3)**.
   (In the planner: project menu → **Load demo projects (Workshop 3)**.)
3. **Close the Quick guide** when it pops up (it shows once per browser).
4. Check the **speaker icon** in the top bar is on, then click once anywhere: browsers stay
   silent until the first click.

**Between takes:** repeat steps 1–3. Loading the demo again without clearing adds
"(imported)" copies.

---

## Act 1 — Monday

### Scene 1: Workshop 3 is full (0:20)
- **Do:** nothing, just show the screen.
- **See:** "Workshop 3 – Monday", goal **18 / 19**, legend (bottom left) **All checks pass**.
- **Say:** *"Workshop 3 is full. Victoria needs two new jigs in it by Friday — without CAD
  models or consultants."*

---

## Act 2 — building the layout (on Monday)

### Scene 2: Build mode (0:35)
- **Do:** library → **Machines** tab → **Filter** → **Assembly & packing** → rest the mouse
  on **Assembly jig, large** until the info card opens. Then click the tile.
- **See:** info card: 6 × 3 m, 3.5 m tall, 3 people, "Counts toward goal".
- **Say:** *"Like a game's build mode: pick a jig, see its size before placing it."*

### Scene 3: The drop (1:05)
- **Do:**
  1. Press **R twelve times** (15° each) until the jig's front tab points **up**, at the aisle.
  2. Click the middle of Zone 4, between the assembly table and the QC table.
  3. Right panel → **X 9.0, Y 8.8**.
- **See / hear:** thunk + dust; the assembly table and the QC table shake red with a buzz;
  legend **2 checks flagged**.
- **Then:** click **⚠ 2** in the top bar → the warnings list opens → click
  **"A3 Assembly table overlaps …"**: the floor jumps there and shakes it.
- **Say:** *"It clashes — and the planner tells her straight away, and shows her where."*

### Scene 4: Make room, and undo (1:20)
- **Do:**
  1. Select the **A3 Assembly table** → **Delete** (the jigs take over pre-assembly).
  2. **Ctrl+Z** — it comes back (falling blip). **Ctrl+Shift+Z** — gone again.
  3. Box-select the **three EUR pallets** in Zone 5 → **Delete**.
  4. Optional: **Building** tab → **Loading dock** on the bottom wall at the folding door
     (about X 15.4), then **Loading bay**: drag a rectangle outside, below that door.
- **Say:** *"Trying things is free — undo, redo. The pallets go outside to a loading bay."*

### Scene 5: Twist 3 — the office cut off (video 2:10)
- **Do:**
  1. Map toolbar (bottom) → **Layers** → turn on **Exit routes**.
  2. Drag the **QC table** next to the office door, about **X 16.3, Y 10.4**.
  3. Then drag it to the bottom of Zone 5, about **X 15.0, Y 11.5**.
- **See:** by the door: the office desk and the lockers go red, **"no walking route to an
  exit"**. After the second drag one warning stays (the QC table against the chemicals
  cabinet) — expected, it clears in Scene 8.
- **Say:** *"Squeezing it in by the office would trap people. She sees it before anyone
  builds anything."*

### Scene 6: Twist 2 — the crane (video 1:50)
- **Do:**
  1. Select the large jig → set **X 11.5**.
  2. **Zones** tab → **Height limit** → drag over the whole of Zone 5. It is already
     **3.0 m**; rename it from "Height limit 2" to **Crane runway**.
  3. Set the jig's **X back to 9.0**.
- **See:** at X 11.5 the jig shakes: *"3.5 m is taller than the 3 m height limit"*. Back at
  9.0 that warning clears.
- **Say:** *"The crane runway leaves 3 metres; the jig is 3.5. Better now than on
  installation day."*

### Scene 7: Twist 1 — the aisle (video 1:30)
- **Do:**
  1. **Assembly & packing** → **Assembly jig, small** → place it at the top of Zone 5,
     touching the aisle: about **X 15.0, Y 7.9**.
  2. Show the **ruler** in the map toolbar: click the aisle edge, then the jig.
  3. Fix the aisle: **Y 8.25**. **Leave the wall warning on purpose** (*"a wall blocks the
     clearance"*): it keeps one warning open so the confetti waits for Friday.
- **See:** first *"stands in the keep-clear aisle"* plus *"a wall blocks the clearance"*;
  the aisle warning clears, the wall warning stays (on purpose).
- **Say:** *"The forklift aisle stays clear. Always."*

### Scene 8: Breakthrough (2:30)
- **Do:**
  1. Click the **Belt conveyor** tile first (Machines → Material handling), set its length to
     **1.5 m**, then press **R six times** so it runs downward.
  2. Move it just below the small jig's front — it **snaps on with a click** — and click.
  3. Drag the **QC table** near the belt's lower end.
  4. Select the large jig → **Station**: name **J2 Fuselage-panel jig**, add work text,
     **people 3**, a colour.
- **See:** the belt clicks onto the jig; the QC table **snaps and turns to face the belt**
  and its clash clears. Labels stay upright when things turn.
- **Stop here.** One warning is left (the small jig's *"a wall blocks the clearance"* from
  Scene 7) — leave it, so the confetti is saved for Friday. (If you fixed it, the confetti
  fires now: cut it out in the editor, or mute with the speaker icon before the QC snap.)
- **Say:** *"A belt links the jig to inspection. Snapping, not drawing."*

---

## Act 3 — open **Workshop 3 – Friday** (project menu)

### Scene 9: Wednesday — Magnus's comment (2:55)
- **Do:** click the **blue chat bubble** on J2's top-right corner → read it →
  **Mark as resolved**.
- **See / hear:** ding; the bubble turns mint.
- **Say:** *"Maintenance comments right in the plan, on the jig itself."*

### Scene 10: Friday 10:00 — the goal (video 4:05; record it now)
- **Do:** select J2 → set **Y from 8.3 to 8.8**.
- **See / hear:** the last warning clears — **19 / 19**, confetti and fanfare.
- **Say:** *"Friday, ten o'clock: everything fits, everything's safe."*

### Scene 11: Thursday — compare (video 3:25)
- **Do:** project menu → **Compare…** → **A: Workshop 3 – Friday**,
  **B: Workshop 3 – Option B**.
- **See:** A wins: **0 vs 12 warnings**, longest walk **15.2 m vs "no route"** — B's QC table
  blocks the office door. Try the **overlay** view once to see which looks best.
- **Say:** *"She tried another option. A wins — and the numbers show why."*

---

## Close (in the video editor)
- *"Simple. Safe. Iterative. From Monday's e-mail to Friday's decision."*
- Teaser: *"Next: walk through it in 3D"* + the short Lovable 3D clip (last ~20 s).

---

## If something goes wrong

- **Lost track of a warning?** Click **⚠** in the top bar and click the warning: you land
  right on the problem.
- **J2 red against M10 / M11?** It has been moved or turned. Select it: **Y** should be
  between **8.55 and 9.1** (script: 8.8) and its front tab should point **up**. Fix by
  typing the numbers, or **Ctrl+Z**.
- **R turned the wrong thing:** R turns the **selected** machine, not only the one being
  placed. Click the tile first (so the preview is on the cursor), then press R.
- **Counted R wrong:** use the panel's **Rotate 15°** button, or check the front tab.
- **Chat bubble closed:** clicking the floor closes it — that is why Scene 9 resolves the
  comment before moving J2.
- **Extra warning next to the scripted one** (Scene 5): real, and it clears by the end of the
  step. In Scene 7 the extra wall warning is kept on purpose (see Scene 8).
- **Odd layout (old numbers)?** Projects loaded before the latest version are kept in the
  browser: clear the storage and load the demo again.
