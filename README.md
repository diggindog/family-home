# Family Home

A responsive Home Assistant family dashboard with an independent sidebar entry. The first release includes Today, a seven-day family agenda, and an Appearance page. Today shows the next family event, dinner, ChoreOps counts, shopping list shortcuts, and a light toggle. Shopping opens the selected list in Home Assistant’s built-in To-do panel.

Appearance is saved to the signed-in Home Assistant account and only styles Family Home. Choose Indigo, Ocean, Plum, or separate custom accents for light and dark mode. Auto follows each device’s system setting. Chore totals are shared and read-only in this release. The parent workspace is outside this first release.

## Install

Requires Home Assistant Core 2026.11 or later.

1. Add the repository URL in **HACS → Custom repositories** and choose the **Integration** category. If your Home Assistant uses Marketplace, add the repository there as an integration.
2. Download Family Home and restart Home Assistant.
3. Under **Settings → Devices & services → Add integration**, select **Family Home**. Choose the available calendar, dinner sensor, lists, light, and optional daily skip sensor. When recognized, the common entity IDs are suggested.
4. In the sidebar, open **Family Home** at `/family-home`. Use the integration’s **Configure** button to change its sources later.

For a manual install, copy the entire `custom_components/family_home` folder into Home Assistant’s `/config/custom_components/` directory and start at the restart in step 2.

Enter ChoreOps names separated by commas, for example `Alex, Sam`. Counts use entities named `sensor.<name_slug>_choreops_chore_status_*` in the pending, due, or overdue state. The optional skip sensor supplies an `excluded_chores` list of entity IDs. Calendar entries and light controls use the permissions of the account currently using the panel.

## Publish updates

The repository is laid out for a HACS **custom repository**. Its assumed GitHub location is `diggindog/family-home`. Update the manifest links and code owner if you choose a different location.

1. Push the contents of this repository to GitHub. Enable Issues if you keep the default issue tracker link.
2. For each release, update `version` in `custom_components/family_home/manifest.json` and commit the changes.
3. Publish a GitHub release tagged with the matching version, for example `v0.1.0` for manifest version `0.1.0`. HACS installs from the tagged source, so a separate release ZIP asset is unnecessary.
4. HACS users can download the update when it appears and restart Home Assistant to load the new code. Entity selections and account appearance settings are stored in Home Assistant separately from the integration files.

The existing `/dashboard-family` dashboard and the earlier Today YAML dashboard are separate installs. You can keep them while testing this panel.
