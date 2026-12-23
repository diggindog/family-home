"""Set up Family Home and select the dashboard's data sources."""

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, OptionsFlow
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.selector import EntitySelector, EntitySelectorConfig

from .const import DOMAIN, ENTITY_FIELDS


def _schema(hass: HomeAssistant, values: dict | None = None) -> vol.Schema:
    suggestions = values
    if suggestions is None:
        suggestions = {
            key: entity_id
            for key, (_, entity_id) in ENTITY_FIELDS.items()
            if hass.states.get(entity_id) is not None
        }
        prefix = "sensor."
        marker = "_choreops_chore_status_"
        member_slugs = {
            entity_id.removeprefix(prefix).partition(marker)[0]
            for entity_id in hass.states.async_entity_ids("sensor")
            if marker in entity_id
        }
        suggestions["chore_members"] = ", ".join(
            slug.replace("_", " ").title() for slug in sorted(member_slugs)
        )

    fields = {
        vol.Optional(key, description={"suggested_value": suggestions.get(key)}):
            EntitySelector(EntitySelectorConfig(domain=domain))
        for key, (domain, _) in ENTITY_FIELDS.items()
    }
    fields[vol.Optional(
        "chore_members", description={"suggested_value": suggestions.get("chore_members", "")}
    )] = str
    return vol.Schema(fields)


class FamilyHomeConfigFlow(ConfigFlow, domain=DOMAIN):
    """Configure one family dashboard."""

    VERSION = 1

    async def async_step_user(self, user_input: dict | None = None):
        if self._async_current_entries():
            return self.async_abort(reason="already_configured")
        if user_input is not None:
            return self.async_create_entry(title="Family Home", data={}, options=user_input)
        return self.async_show_form(step_id="user", data_schema=_schema(self.hass))

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return FamilyHomeOptionsFlow()


class FamilyHomeOptionsFlow(OptionsFlow):
    """Edit the Today page's linked entities."""

    async def async_step_init(self, user_input: dict | None = None):
        if user_input is not None:
            return self.async_create_entry(title="", data=user_input)
        return self.async_show_form(
            step_id="init",
            data_schema=_schema(self.hass, dict(self.config_entry.options)),
        )
