# Visual audit — HSBC / Sinaloa pilot v3.0

Source of truth: the **rendered CI video** (`out/hsbc_sinaloa.mp4`, run
https://github.com/OwnMe1/Ledger_Anatomy/actions/runs/46562979790) plus
`src/forensic/episode/hsbc.json`. Frames were pulled from the actual MP4 with
`ffmpeg -ss`, not from source stills.

Screenshots: `reports/hsbc-sinaloa/audit_v3/`.

## 1. Artifact type — requested vs delivered

Brief requests **6** `артефакт` frames. Delivered: **6** `artifact` frames
(5 `exact`, 1 `missing` on the quote, still rendered as an artifact).
**Zero** artifact→doc/type substitutions.

| id | brief time | actual time in render | type req → del | status | image | license | screenshot |
|---|---|---|---|---:|---|---|---|
| f008 | 0:17 | **0:28** | артефакт → artifact | exact | HSBC branch, Mérida, MX | CC BY 2.0 | `f008_hsbc_branch_actual_0-28.png` |
| f013 | 0:30 | **0:42** | артефакт → artifact | missing | teller window | CC0 | `f013_teller_window_actual_0-42.png` |
| f041 | 1:42 | **2:38** | артефакт → artifact | exact | armored cash-in-transit van | CC BY-SA 4.0 | `f041_cash_truck_actual_2-38.png` |
| f057 | 2:17 | **3:23** | артефакт → artifact | exact | OCC HQ sign, One Independence Sq. | CC BY-SA 3.0 | `f057_occ_building_actual_3-23.png` |
| f073 | 2:53 | **4:12** | артефакт → artifact | exact | courtroom / signing | CC0 | `f073_courtroom_actual_4-12.png` |
| f098 | 3:49 | **5:19** | артефакт → artifact | exact | server room / monitoring | CC BY-SA 2.0 | `f098_server_room_actual_5-19.png` |

The 6 artifacts are all present in the render, with Ken Burns, "LICENSED STILL"
HUD and the license/credit line. Example frames: see screenshots above.

### Why the brief timecodes look wrong

The picture was retimed to the 1.31 narration (see `retime_report.json`), so
every frame moved later. The four frames in the complaint map like this:

| brief | what is at that second in the FINAL render | where the artifact actually is |
|---|---|---|
| 0:17 | type `THE BANK ADMITTED IT.` (`brief_time_0-17_shows_type.png`) | f008 at **0:28** |
| 1:42 | document (`brief_time_1-42_shows_doc.png`) | f041 at **2:38** |
| 2:17 | document (`brief_time_2-17_shows_doc.png`) | f057 at **3:23** |
| 2:53 | document (`brief_time_2-53_shows_doc.png`) | f073 at **4:12** |
| 3:18 | graph map (`brief_time_3-18_shows_graph.png`) | graph itself, now **4:45** |

So the artifacts were not missing — they sit at the retimed timecodes. Earlier
reports gave brief timecodes without a brief→actual map, which caused this
confusion. This audit adds the map.

## 2. Status log — is the report honest?

`frame_delivery_status.json` counts (regenerated from `hsbc.json`):

- exact: **217**
- substitute: **0**
- missing: **2 / 219 = 0.91%** (`f013` teller-window quote, `f043` DPA bulk-cash line)

Threshold: >20% substitute → block; >5% missing → block. 0.91% < 5% → **no block**.
Both "missing" frames are still rendered: f013 as the teller-window artifact with
a red `SOURCE PENDING` line; f043 as a Senate PSI document with a
`SOURCE PENDING: DPA Statement of Facts` plaque. Nothing was dropped or replaced
by a different type. Requested→delivered type counts match exactly:
114 doc, 57 type, 33 graph, 6 artifact, 3 live, 6 card.

## 3. Footage — what the brief actually says

`grep -n футаж briefs/*.tsv` returns exactly **one** row:

```
3:18|график|... карта Puebla → Mexico City → New York (замена футажа) ...
```

That is, the brief explicitly says the map **replaces footage** at 3:18; there is
no `футаж` frame type anywhere in the brief. CONCEPT §7 also says footage is
only a 1–2 s background accent under a document/graph, requires a license in the
manifest, and **if there is no license — replace with graphics**. There is no
licensed news-footage file in the library or manifest, so the earlier build used
the briefed graphics replacement.

### What was added per your reglament

For `f084` (brief 3:18 → actual 4:45) the map now sits in a **60% HUD window**
with camera push, over a **licensed archival background plate** (HSBC branch,
Mérida, Mexico; Wikimedia CC BY 2.0 / VasenkaPhotography), with `ARCHIVE PLATE`
and license HUDs. The graph type is unchanged; it is an added background layer,
not a type substitution. This is a still plate, **not** news video — no licensed
video clip exists in the library, and inventing one would violate CONCEPT §7 /
AGENTS §4. If you supply or approve a licensed clip, it can be swapped in
1:1 (same 1–2 s plate slot).

Preview: `out/stills_v3fix/f084_plate_v2_286.png`.

## 4. Fix render (pushed and re-rendered)

After the fix, CI run https://github.com/OwnMe1/Ledger_Anatomy/actions/runs/46649520463
completed **success** and produced a new 577 s master.

Frames pulled from that new MP4:

- `CI_render_f084_plate_4-46.png` — map at 4:45 in a 60% HUD window over the
  licensed HSBC-branch archive plate (+ `ARCHIVE PLATE` / `LICENSED STILL` HUDs).
- `CI_render_f008_artifact_0-29.png` — artifact f008 still full-bleed at 0:29.

## 5. Verdict

- Artifacts: **6/6 delivered**, none substituted. Not a falsified report; the
  discrepancy was a brief-time vs retimed-time mismatch.
- Missing: 2/219 (0.91%), below the 5% blocker; both still on screen with a
  source-pending marker.
- Footage: not prescribed by the brief at 3:18 (it is explicitly replaced), and
  no licensed footage exists. Added a licensed archival plate + HUD window on
  f084 as the legal equivalent; real footage needs a licensed source.
