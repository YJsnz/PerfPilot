# Frontend visual acceptance

This document defines the visual review surface for PerfPilot. It is a checklist and capture plan, not evidence that the current UI has passed review. Capture screenshots only after the implementation pass is complete and the application is running from the commit under review.

## Views to review

| View | States to capture | What to inspect |
|---|---|---|
| Agent start and conversation | No project; selected project; long user and assistant messages; streaming/waiting state | Reading order, composer size, project context, readable Markdown, scroll behavior |
| Project center and file tree | Empty; nested tree; selected file; narrow sidebar | Tree indentation, file type icons, truncation, selected state, return-to-Agent affordance |
| Optimization workbench | Before measurements; active iteration; best candidate; failed/inconclusive candidate; long history | Goal/device context, metric hierarchy, event density, Diff readability, right rail, no horizontal overflow |
| CUDA optimization | CUDA project available; CUDA tool unavailable; approval required; profiling result | Device/backend truthfulness, disabled reasons, code/result layout, raw evidence readability |
| SkillHub | Search results; category filter; installed and unavailable skill; detail panel | Search/filter hierarchy, card alignment, install/configure states, narrow-screen reflow |
| Settings | Each settings section; unconfigured model; saved/validation error; memory list | Navigation/content balance, field labels, errors, secret masking, modal bounds and close affordance |
| Project file preview | Short and long source file; supported and plaintext language | Line-number alignment, code contrast, horizontal/vertical scrolling, loading fallback |
| Component preview | Default, hover, focus-visible, disabled, loading, empty, error | Shared token consistency, keyboard focus visibility, state contrast |

## Viewport matrix

Capture the same representative state at these CSS viewport sizes. Record browser zoom separately; zoom changes the effective viewport and must not be substituted with a smaller screenshot size.

| Profile | CSS viewport | Browser zoom | Required observations |
|---|---:|---:|---|
| Desktop | 1440 × 900 | 100% | Baseline hierarchy, alignment, whitespace, readable body text |
| Compact desktop | 1280 × 720 | 100% | Header/sidebar/content fit, workbench scrolling and pinned context |
| Tablet portrait | 768 × 1024 | 100% | Navigation and side panels reflow; primary controls remain reachable |
| Phone | 390 × 844 | 100% | No page-level horizontal scroll; composer, dialogs, navigation remain usable |
| Zoomed desktop | 1280 × 800 | 200% | Text and controls remain usable; no clipped dialogs or inaccessible actions |

## Review checklist

- [ ] Capture each view/state above at applicable viewport sizes and include browser zoom metadata.
- [ ] Confirm heading, body, metadata, and code text are legible without relying on color alone.
- [ ] Confirm cards align to a consistent content grid and long content scrolls inside the intended region.
- [ ] Confirm no accidental page-level horizontal scrolling at the phone and zoomed profiles.
- [ ] Confirm empty, loading, error, disabled, selected, and success states are visually distinguishable.
- [ ] Confirm keyboard focus is visible and reduced-motion preference removes nonessential movement.
- [ ] Record browser, commit SHA, viewport, zoom, state, and any issue beside each captured image.
- [ ] Re-capture after fixing a visual defect; do not overwrite the prior review evidence.

## Capture record

No screenshot baseline has been captured for this acceptance plan yet. When captured, store review artifacts under `artifacts/visual-acceptance/<commit-sha>/` and keep generated screenshots out of source control unless a change explicitly approves adding reference images. Record incomplete states as pending rather than passing.
