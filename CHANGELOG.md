# Changelog

## 2026-12-28 — Build furnishings through the Workbench

- Added guitar, chess table, drawing desk, window garden, and outdoor plots to the Workbench construction plans alongside the sawmill and woodshed.
- Starting a furnishing plan spends its materials once and creates a visible, room-limited worksite. Survivors can be assigned through the worksite or Household Overview with the existing Construct task; items remain unusable until their work requirement is met.
- Removed direct furnishing placement from the Household Overview. Completed furnishings still use its Move action, and worksite progress and locations continue to save.
- Verified with 85 Hollow House tests, the workspace typecheck, and the production build.

## 2026-12-28 — Rearrange completed home furnishings

- Added a move action for completed furnishings and garden plots in the Household Overview. Players can preview and move an item within its assigned room without paying materials again.
- Reused room, collision, actor-clearance, and save/load rules. Unfinished construction sites cannot move; existing saves retain compatibility because the feature uses saved object positions and adds no new save fields.
- Added focused tests for valid and invalid moves, costs, completed status, collision restoration, and save/load persistence.
- Research basis: Stardew developer notes describe optional goals and visible restoration rewards; selected forum comments mention home rebuilding and customization. These self-selected comments are hypotheses, not representative demand. See [STARDEW_RESEARCH.md](STARDEW_RESEARCH.md) and [PLAYER_RESEARCH.md](PLAYER_RESEARCH.md).
