"""Options flow: the volume limits only (names, hiding and order go through the card's sheet)."""

from __future__ import annotations

from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.onkyo_eiscp.const import (
    CONF_INPUT_ORDER,
    CONF_INPUTS,
    CONF_MAX_VOLUME,
    LEGACY_RESTORE_VOLUME,
)
from tests.ha.conftest import setup


async def test_volume_is_saved_and_names_are_kept(
    hass: HomeAssistant, entry: MockConfigEntry
) -> None:
    entry.add_to_hass(hass)
    hass.config_entries.async_update_entry(
        entry,
        options={CONF_INPUTS: {"10": {"name": "Film", "hidden": False}}, CONF_INPUT_ORDER: ["05"]},
    )
    await setup(hass, entry)
    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert result["type"] is FlowResultType.FORM
    assert result["step_id"] == "init"
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {CONF_MAX_VOLUME: -32}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert entry.options[CONF_MAX_VOLUME] == 100
    assert entry.options[CONF_INPUTS] == {"10": {"name": "Film", "hidden": False}}
    assert entry.options[CONF_INPUT_ORDER] == ["05"]


async def test_top_volume_drops_the_limit(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)
    hass.config_entries.async_update_entry(entry, options={CONF_MAX_VOLUME: 100})
    await setup(hass, entry)
    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {CONF_MAX_VOLUME: 18}
    )
    assert CONF_MAX_VOLUME not in result["data"]


async def test_options_need_a_loaded_entry(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)  # never set up: not loaded
    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "not_loaded"


async def test_lowest_maximum_volume_is_kept(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    await setup(hass, entry)
    result = await hass.config_entries.options.async_init(entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {CONF_MAX_VOLUME: -81.5}
    )
    assert result["data"][CONF_MAX_VOLUME] == 1


async def test_an_older_entry_loses_the_removed_restore_option(
    hass: HomeAssistant, entry: MockConfigEntry
) -> None:
    # 0.1.3 and older saved "restore_volume"; the receiver's own power-on volume does that job.
    entry.add_to_hass(hass)
    hass.config_entries.async_update_entry(
        entry, options={LEGACY_RESTORE_VOLUME: True, CONF_MAX_VOLUME: 100}
    )
    assert entry.minor_version == 1
    await setup(hass, entry)
    assert entry.minor_version == 2
    assert entry.options == {CONF_MAX_VOLUME: 100}
    result = await hass.config_entries.options.async_init(entry.entry_id)
    assert [str(key) for key in result["data_schema"].schema] == [CONF_MAX_VOLUME]
