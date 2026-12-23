"""Register the Family Home panel and its assets."""

import json
from pathlib import Path

from homeassistant.components.frontend import async_panel_exists, async_remove_panel
from homeassistant.components.http import StaticPathConfig
from homeassistant.components.panel_custom import async_register_panel
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryError

from .const import ASSET_PATH, PANEL_PATH
from .preferences import AppearanceStore, AppearanceView

_ROOT = Path(__file__).parent


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Register shared resources once, including across config entry reloads."""
    await hass.http.async_register_static_paths(
        [StaticPathConfig(ASSET_PATH, str(_ROOT / "frontend"), False)]
    )
    store = AppearanceStore(hass)
    hass.http.register_view(AppearanceView(store))
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Add the family panel to the Home Assistant sidebar."""
    if async_panel_exists(hass, PANEL_PATH):
        raise ConfigEntryError(f"The /{PANEL_PATH} panel URL is already in use.")

    version = await hass.async_add_executor_job(_read_version)
    await async_register_panel(
        hass,
        frontend_url_path=PANEL_PATH,
        webcomponent_name="family-home-panel",
        sidebar_title="Family Home",
        sidebar_icon="mdi:home-heart",
        module_url=f"{ASSET_PATH}/panel.js?v={version}",
        config=dict(entry.options or entry.data),
        require_admin=False,
    )
    entry.async_on_unload(entry.add_update_listener(_reload_entry))
    return True


def _read_version() -> str:
    return json.loads((_ROOT / "manifest.json").read_text(encoding="utf-8"))["version"]


async def _reload_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Remove the sidebar panel when the config entry unloads."""
    async_remove_panel(hass, PANEL_PATH)
    return True
