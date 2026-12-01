"""Receiver: the timing and availability rules of contract C3, against the simulated TX-RZ50."""

import asyncio
import logging
import time
from dataclasses import replace
from typing import TYPE_CHECKING

import pytest
from lib_helpers import FAST, fast_clock, make_sim, poll

from custom_components.onkyo_eiscp.lib import (
    COMMANDS,
    ConnectionClosedError,
    EiscpError,
    NoReplyError,
    NotAvailableError,
    Receiver,
    Timing,
    receiver,
)
from custom_components.onkyo_eiscp.lib.commands import Command, Kind, Reply, Value, Zone
from custom_components.onkyo_eiscp.lib.frame import Message, encode, parse_data

if TYPE_CHECKING:
    from types import ModuleType

    from tools.eiscp_sim import SimServer


class Changes:
    """Collects the ``changed`` sets a receiver reports."""

    def __init__(self, library: Receiver) -> None:
        self.sets: list[frozenset[str]] = []
        library.add_listener(self.sets.append)

    def codes(self) -> set[str]:
        return set().union(*self.sets) if self.sets else set()

    def clear(self) -> None:
        self.sets.clear()


async def other_host_sends(sim: SimServer, message: str) -> None:
    """A phone app (another host) sends a message; the receiver pushes the result to everyone."""
    _, writer = await asyncio.open_connection("127.0.0.1", sim.port, local_addr=("127.0.0.2", 0))
    writer.write(encode(message))
    await writer.drain()
    await asyncio.sleep(0.05)
    writer.close()


# ----- start, state, listeners ----------------------------------------------------------------


async def test_start_probes_and_holds_the_values(receiver: Receiver) -> None:
    caps = receiver.capabilities
    assert caps.model == "TX-RZ50"
    assert receiver.connected
    values = receiver.values
    assert values["PWR"] == "01"
    assert values["MVL"] == "4C"
    assert values["DSS"] == "112"
    assert "NRI" not in values
    assert "SW2" not in values
    assert receiver.unavailable == {"SW2"}
    assert isinstance(values, type(receiver.values))
    assert values is not receiver.values  # a copy each time


async def test_start_twice_and_capabilities_before_start(sim: SimServer) -> None:
    library = Receiver("127.0.0.1", sim.port, timing=FAST)
    with pytest.raises(EiscpError):
        _ = library.capabilities
    await library.start()
    with pytest.raises(EiscpError, match="already started"):
        await library.start()
    await library.stop()
    await library.stop()  # stopping twice is harmless
    assert not library.connected


async def test_start_fails_with_a_library_error_when_nothing_listens() -> None:
    sim = make_sim()
    await sim.start()
    port = sim.port
    await sim.stop()
    library = Receiver("127.0.0.1", port, timing=FAST)
    with pytest.raises(ConnectionClosedError, match="cannot reach"):
        await library.start()
    assert not library.connected
    with pytest.raises(ConnectionClosedError):
        await library.query("PWR")


async def test_start_fails_when_the_probe_gets_no_nri(
    sim: SimServer, monkeypatch: pytest.MonkeyPatch
) -> None:
    sim._quiet_until = 1e18
    monkeypatch.setattr("custom_components.onkyo_eiscp.lib.capabilities.NRI_TIMEOUT", 0.1)
    library = Receiver("127.0.0.1", sim.port, timing=FAST)
    with pytest.raises(NoReplyError):
        await library.start()
    assert sim.connection_count == 0 or await _closed(sim)


async def _closed(sim: SimServer) -> bool:
    await poll(lambda: sim.connection_count == 0)
    return True


async def test_one_report_per_batch_and_listeners_can_be_removed(receiver: Receiver) -> None:
    changes = Changes(receiver)
    extra: list[frozenset[str]] = []
    remove = receiver.add_listener(extra.append)
    await receiver.set("DSS", "C01")  # pushes DBC, DSS, IFAN/A, IFA, IFV together
    await poll(lambda: {"DSS", "IFA"} <= changes.codes())
    assert len(changes.sets) <= 3  # batched, not one report per message
    assert extra
    remove()
    remove()
    count = len(extra)
    await receiver.set("DSS", "C03")
    await asyncio.sleep(0.1)
    assert len(extra) == count


async def test_a_failing_listener_is_logged_and_does_not_stop_the_others(
    receiver: Receiver, caplog: pytest.LogCaptureFixture
) -> None:
    def broken(_: frozenset[str]) -> None:
        msg = "boom"
        raise RuntimeError(msg)

    receiver.add_listener(broken)
    changes = Changes(receiver)
    await receiver.set("TFR", "BUP")
    await poll(lambda: "TFR" in changes.codes())
    assert "receiver listener failed" in caplog.text


async def test_pushes_from_another_app_update_the_values(
    sim: SimServer, receiver: Receiver
) -> None:
    changes = Changes(receiver)
    await other_host_sends(sim, "TFRBUP")
    await poll(lambda: receiver.values["TFR"] == "B+1T00")
    assert "TFR" in changes.codes()
    changes.clear()
    await other_host_sends(sim, "TFRBUP")
    await poll(lambda: receiver.values["TFR"] == "B+2T00")


async def test_the_same_value_again_reports_nothing(receiver: Receiver) -> None:
    await receiver.set("AMT", "01")
    await asyncio.sleep(0.1)
    changes = Changes(receiver)
    await receiver.set("AMT", "01")
    await asyncio.sleep(0.1)
    assert changes.sets == []


# ----- query and set --------------------------------------------------------------------------


async def test_query_and_set(receiver: Receiver) -> None:
    assert await receiver.query("MVL") == "4C"
    assert await receiver.query("SW2") == "N/A"
    assert await receiver.set("TFR", "BUP") == "B+1T00"
    assert receiver.values["TFR"] == "B+1T00"
    assert await receiver.set("DSS", "C01") == "211"


async def test_a_set_of_an_unknown_code_is_a_plain_set(receiver: Receiver) -> None:
    with pytest.raises(NoReplyError):
        await receiver.set("ZZZ", "01")


async def test_never_query_and_never_set_codes_are_refused_locally(receiver: Receiver) -> None:
    for code in ("NLT", "NCP"):
        with pytest.raises(ValueError, match="popup"):
            await receiver.query(code)
    for code in ("SAM", "NSB", "MRM", "TGA", "NLT"):
        with pytest.raises(ValueError, match="must not be set"):
            await receiver.set(code, "FR")
    assert receiver.values["LMD"] == "82"  # SAMFR would have switched it to Stereo


async def test_send_raw_collects_every_message_in_the_window(receiver: Receiver) -> None:
    seen = await receiver.send_raw("TFRBUP", wait=0.1)
    assert "TFRB+1T00" in seen
    assert await receiver.send_raw("SAMFR", wait=0.1)  # raw is exempt from the rules
    assert receiver.values["LMD"] == "00"


async def test_a_command_without_reply_returns_an_empty_string(receiver: Receiver) -> None:
    assert await receiver.set("OSD", "MENU") == ""


async def test_read_back_codes_are_queried_after_the_set(
    receiver: Receiver, monkeypatch: pytest.MonkeyPatch
) -> None:
    key_lock = Command(
        code="KYL", zone=Zone.SYSTEM, kind=Kind.SETTING, value=Value.ENUM, reply=Reply.READ_BACK
    )
    monkeypatch.setattr(receiver_module(), "COMMANDS", {**COMMANDS, "KYL": key_lock})
    assert await receiver.set("KYL", "01") == "01"
    assert receiver.values["KYL"] == "01"
    assert await receiver.set("KYL", "00") == "00"


async def test_a_read_back_that_says_na_is_a_refusal(
    receiver: Receiver, monkeypatch: pytest.MonkeyPatch
) -> None:
    key_lock = Command(
        code="DIF", zone=Zone.SYSTEM, kind=Kind.SETTING, value=Value.ENUM, reply=Reply.READ_BACK
    )
    monkeypatch.setattr(receiver_module(), "COMMANDS", {**COMMANDS, "DIF": key_lock})
    with pytest.raises(NotAvailableError):
        await receiver.set("DIF", "01")  # the simulator refuses it, so the read back is stale


def receiver_module() -> ModuleType:
    return receiver


# ----- spacing ---------------------------------------------------------------------------------


async def test_a_mode_set_waits_for_the_receiver_to_accept_it(receiver: Receiver) -> None:
    started = time.monotonic()
    assert await receiver.set("LMD", "84") == "84"
    assert await receiver.set("LMD", "85") == "85"  # the simulator ignores it inside 3 s
    assert time.monotonic() - started >= 0.3
    assert await receiver.set("LMD", "8B") == "8B"
    assert receiver.values["LMD"] == "8B"


async def test_a_mode_set_waits_after_an_audio_setting_write(sim: SimServer) -> None:
    library = Receiver("127.0.0.1", sim.port, timing=replace(FAST, audio_spacing=0.4))
    await library.start()
    try:
        await library.set("VOC", "01")
        started = time.monotonic()
        assert await library.set("LMD", "84") == "84"
        assert time.monotonic() - started >= 0.3
    finally:
        await library.stop()


async def test_a_mode_set_waits_after_a_mode_change_by_another_app(
    sim: SimServer, receiver: Receiver
) -> None:
    await other_host_sends(sim, "LMD84")
    await poll(lambda: receiver.values["LMD"] == "84")
    started = time.monotonic()
    assert await receiver.set("LMD", "85") == "85"
    assert time.monotonic() - started >= 0.2


async def test_an_ignored_mode_set_is_retried_once(sim: SimServer) -> None:
    library = Receiver("127.0.0.1", sim.port, timing=replace(FAST, mode_spacing=0.05))
    await library.start()
    try:
        await other_host_sends(sim, "LMD84")  # the receiver now ignores mode sets for 0.3 s
        await poll(lambda: library.values["LMD"] == "84")
        assert await library.set("LMD", "85") == "85"  # first try ignored, second accepted
    finally:
        await library.stop()


async def test_a_mode_set_that_is_ignored_twice_raises(sim: SimServer) -> None:
    sim.receiver.fixture.profile["mode_lock_seconds"] = 1e6
    library = Receiver("127.0.0.1", sim.port, timing=replace(FAST, mode_spacing=0.05))
    await library.start()
    try:
        await other_host_sends(sim, "LMD84")
        await poll(lambda: library.values["LMD"] == "84")
        with pytest.raises(NoReplyError):
            await library.set("LMD", "85")
    finally:
        await library.stop()


# ----- availability ----------------------------------------------------------------------------


async def test_a_refused_set_keeps_the_value_and_the_code_available(receiver: Receiver) -> None:
    assert receiver.values["MOT"] == "00"
    with pytest.raises(NotAvailableError):
        await receiver.set("MOT", "01")  # Music Optimizer works only in Stereo
    await asyncio.sleep(0.3)  # the code is asked again; the receiver answers a value
    assert "MOT" not in receiver.unavailable
    assert receiver.values["MOT"] == "00"
    await receiver.set("LMD", "00")  # Stereo
    await poll(lambda: receiver.values["LMD"] == "00")
    assert await receiver.set("MOT", "01") == "01"


async def test_a_refused_set_asks_the_code_again_and_na_makes_it_unavailable(
    sim: SimServer, receiver: Receiver
) -> None:
    """Availability comes from the receiver's answer, not from the refusal itself."""
    sim.receiver.values["MOT"] = "N/A"  # the receiver now answers N/A to the query too
    with pytest.raises(NotAvailableError):
        await receiver.set("MOT", "01")
    await poll(lambda: "MOT" in receiver.unavailable)
    assert "MOT" not in receiver.values


async def test_a_refused_set_is_remembered_for_that_mode_only(receiver: Receiver) -> None:
    with pytest.raises(NotAvailableError):
        await receiver.set("DIM", "03")
    assert receiver.refused_options == {"DIM": frozenset({"03"})}
    await receiver.set("LMD", "84")
    await poll(lambda: receiver.refused_options == {})
    assert await receiver.query("DIM") == "00"


def test_unknown_codes_are_not_option_level() -> None:
    assert not receiver_module()._option_level("ZZZ")


async def test_a_query_that_answers_na_is_unavailable_until_it_answers_a_value(
    receiver: Receiver,
) -> None:
    assert "SW2" in receiver.unavailable
    receiver._on_message(_message("SW2", "-05"))
    assert "SW2" not in receiver.unavailable
    assert receiver.values["SW2"] == "-05"
    receiver._on_message(_message("SW2", "N/A"))
    assert "SW2" in receiver.unavailable
    assert "SW2" not in receiver.values


def _message(code: str, param: str) -> Message:
    return parse_data(f"!1{code}{param}")


# ----- re-read ---------------------------------------------------------------------------------


async def test_settings_that_depend_on_the_input_are_read_again(sim: SimServer) -> None:
    sim.receiver.input_swl["22"] = "-1E"  # PHONO keeps its own subwoofer level, not pushed
    library = Receiver("127.0.0.1", sim.port, timing=FAST)
    await library.start()
    try:
        assert library.values["SWL"] == "-0A"
        changes = Changes(library)
        await library.set("SLI", "22")
        await poll(lambda: library.values.get("SWL") == "-1E")
        assert "SWL" in changes.codes()
        await library.set("SLI", "10")
        await poll(lambda: library.values.get("SWL") == "-0A")
    finally:
        await library.stop()


async def test_settings_are_read_again_after_a_mode_change(
    sim: SimServer, receiver: Receiver
) -> None:
    sim.receiver.values["LTN"] = "03"  # changed behind the client's back, no push
    assert receiver.values["LTN"] == "00"
    await receiver.set("LMD", "84")
    await poll(lambda: receiver.values["LTN"] == "03")


async def test_a_new_context_change_restarts_the_wait(receiver: Receiver) -> None:
    await receiver.set("SLI", "02")
    await receiver.set("SLI", "01")
    await receiver.set("SLI", "10")
    await asyncio.sleep(0.2)
    assert receiver.values["SLI"] == "10"


# ----- power -----------------------------------------------------------------------------------


async def test_the_volume_is_put_back_after_power_on(sim: SimServer, receiver: Receiver) -> None:
    assert receiver.values["MVL"] == "4C"
    await receiver.set("PWR", "00")
    await poll(lambda: receiver.values["PWR"] == "00")
    assert receiver.values["MVL"] == "4C"  # standby keeps the stored level
    await receiver.set("PWR", "01")
    await poll(lambda: sim.receiver.values["MVL"] == "4C", seconds=3)  # 7C, then set back
    await poll(lambda: receiver.values["MVL"] == "4C")


async def test_power_on_with_a_slow_receiver_still_ends_with_the_old_volume(sim: SimServer) -> None:
    sim.power_on_delay = 0.3  # the PWR01 push comes late
    sim.power_on_quiet = 0.5  # and queries get no answer for a while
    library = Receiver("127.0.0.1", sim.port, timing=FAST)
    await library.start()
    try:
        await library.set("PWR", "00")
        await poll(lambda: library.values["PWR"] == "00")
        changes = Changes(library)
        assert await library.set("PWR", "01") == "01"  # the echo is the delayed push
        await poll(lambda: library.values["PWR"] == "01", seconds=3)
        await poll(lambda: sim.receiver.values["MVL"] == "4C", seconds=3)
        await poll(lambda: library.values["MVL"] == "4C", seconds=3)
        await asyncio.sleep(1.0)  # the retries at 0.3 s and 0.6 s and the full read finish
        assert library.values["LMD"] == "82"
        assert changes.codes()
    finally:
        await library.stop()


async def test_a_power_on_volume_that_lands_after_the_restore_is_corrected(sim: SimServer) -> None:
    """The TX-RZ50 pushed MVL7C seconds after PWR01; the cached 4C hid it from the restore."""
    sim.late_volume = 0.6
    library = Receiver("127.0.0.1", sim.port, timing=FAST)
    await library.start()
    try:
        await library.set("PWR", "00")
        await poll(lambda: library.values["PWR"] == "00")
        seen = Changes(library)
        await library.set("PWR", "01")
        await poll(lambda: library.values["PWR"] == "01")
        await asyncio.sleep(0.4)  # the restore delay has passed and nothing was above 4C yet
        assert library.values["MVL"] == "4C"
        assert sim.receiver.values["MVL"] == "4C"
        await poll(lambda: library.values["MVL"] == "7C", seconds=3)  # the late jump arrives
        await poll(lambda: sim.receiver.values["MVL"] == "4C", seconds=3)  # and is set back
        await poll(lambda: library.values["MVL"] == "4C")
        assert "MVL" in seen.codes()
    finally:
        await library.stop()


async def test_a_volume_set_by_the_caller_becomes_the_wanted_level(sim: SimServer) -> None:
    """Turn on, then set the volume at once: the late jump to 7C must still be corrected."""
    sim.late_volume = 0.6
    library = Receiver("127.0.0.1", sim.port, timing=FAST)
    await library.start()
    try:
        await library.set("PWR", "00")
        await poll(lambda: library.values["PWR"] == "00")
        await library.set("PWR", "01")
        await poll(lambda: library.values["PWR"] == "01")
        await asyncio.sleep(0.3)
        await library.set("MVL", "50")  # the user picked a level
        await poll(lambda: sim.receiver.values["MVL"] == "50")
        await asyncio.sleep(1.0)  # the late jump landed (0.6 s) and was lowered to the user's level
        assert sim.receiver.values["MVL"] == "50"
        assert library.values["MVL"] == "50"
    finally:
        await library.stop()


async def test_the_power_on_volume_watch_ends_after_its_window(sim: SimServer) -> None:
    sim.late_volume = 1.2
    timing = replace(FAST, volume_guard=0.5)
    library = Receiver("127.0.0.1", sim.port, timing=timing)
    await library.start()
    try:
        await library.set("PWR", "00")
        await poll(lambda: library.values["PWR"] == "00")
        await library.set("PWR", "01")
        await poll(lambda: library.values["PWR"] == "01")
        await asyncio.sleep(1.8)
        assert sim.receiver.values["MVL"] == "7C"  # after the window nothing is corrected
        assert library._volume_task is not None
        assert library._volume_task.done()
    finally:
        await library.stop()


async def test_a_set_sent_while_the_receiver_boots_succeeds_when_it_takes_effect(
    sim: SimServer,
) -> None:
    sim.power_on_quiet = 0.8
    sim.late_sets = True
    timing = replace(FAST, boot_window=3.0, boot_wait=3.0, volume_restore_delay=5.0)
    library = Receiver("127.0.0.1", sim.port, timing=timing)
    await library.start()
    try:
        await library.set("PWR", "00")
        await poll(lambda: library.values["PWR"] == "00")
        await library.set("PWR", "01")
        await poll(lambda: library.values["PWR"] == "01")
        assert await library.set("MVL", "50") == "50"  # no answer in 0.3 s, but it applied
        assert library.values["MVL"] == "50"
    finally:
        await library.stop()


async def test_a_set_that_never_takes_effect_still_fails_after_the_boot_wait(
    sim: SimServer,
) -> None:
    timing = replace(FAST, boot_window=3.0, boot_wait=0.4)
    library = Receiver("127.0.0.1", sim.port, timing=timing)
    await library.start()
    try:
        library._booting_until = asyncio.get_running_loop().time() + 3.0

        async def ignored(code: str, param: str) -> str:
            raise NoReplyError(code, param)

        library._set = ignored  # type: ignore[method-assign]
        with pytest.raises(NoReplyError):
            await library.set("MVL", "50")
    finally:
        await library.stop()


async def test_power_off_soon_after_a_power_on_from_the_remote_succeeds(sim: SimServer) -> None:
    # Live, 2026-12-01: the remote switched the receiver on, a script sent PWR00 12 s later,
    # the receiver went to standby 2.8 s after that, but the set had already failed.
    sim.power_on_quiet = 0.8
    sim.late_sets = True
    library = Receiver("127.0.0.1", sim.port, timing=FAST)
    await library.start()
    try:
        await library.set("PWR", "00")
        await poll(lambda: library.values["PWR"] == "00")
        sim.press_power(on=True)
        await poll(lambda: library.values["PWR"] == "01")
        assert await library.set("PWR", "00") == "00"  # answered after 0.8 s, not in 0.3 s
        assert library.values["PWR"] == "00"
    finally:
        await library.stop()


async def test_a_set_soon_after_a_power_on_from_the_remote_waits_for_its_value(
    sim: SimServer,
) -> None:
    sim.power_on_quiet = 0.8
    sim.late_sets = True
    timing = replace(FAST, volume_restore_delay=5.0)
    library = Receiver("127.0.0.1", sim.port, timing=timing)
    await library.start()
    try:
        await library.set("PWR", "00")
        await poll(lambda: library.values["PWR"] == "00")
        sim.press_power(on=True)
        await poll(lambda: library.values["PWR"] == "01")
        assert await library.set("MVL", "50") == "50"
    finally:
        await library.stop()


async def test_a_power_set_with_no_answer_waits_for_the_value_outside_the_boot_window(
    receiver: Receiver,
) -> None:
    async def ignored(code: str, param: str) -> str:
        raise NoReplyError(code, param)

    receiver._set = ignored  # type: ignore[method-assign]
    receiver.timing = replace(receiver.timing, boot_wait=0.4)
    assert receiver.values["PWR"] == "01"
    started = asyncio.get_running_loop().time()
    with pytest.raises(NoReplyError):
        await receiver.set("PWR", "00")  # never happens: fails after the wait
    assert asyncio.get_running_loop().time() - started >= 0.4
    assert await receiver.set("PWR", "01") == "01"  # already on, the receiver stays silent: fine


async def test_a_set_with_no_answer_outside_the_boot_window_fails_at_once(
    receiver: Receiver,
) -> None:
    async def ignored(code: str, param: str) -> str:
        raise NoReplyError(code, param)

    receiver._set = ignored  # type: ignore[method-assign]
    started = asyncio.get_running_loop().time()
    with pytest.raises(NoReplyError):
        await receiver.set("MVL", "50")
    assert asyncio.get_running_loop().time() - started < 0.3


async def test_the_volume_stays_when_restoring_is_off(sim: SimServer) -> None:
    library = Receiver("127.0.0.1", sim.port, restore_volume=False, timing=FAST)
    await library.start()
    try:
        await library.set("PWR", "00")
        await poll(lambda: library.values["PWR"] == "00")
        await library.set("PWR", "01")
        await poll(lambda: library.values["PWR"] == "01")
        await asyncio.sleep(0.5)
        assert library.values["MVL"] == "7C"
    finally:
        await library.stop()


async def test_no_restore_when_the_receiver_came_up_at_a_lower_volume(sim: SimServer) -> None:
    sim.receiver.fixture.profile["power_on_volume"] = "20"
    library = Receiver("127.0.0.1", sim.port, timing=FAST)
    await library.start()
    try:
        await library.set("PWR", "00")
        await poll(lambda: library.values["PWR"] == "00")
        await library.set("PWR", "01")
        await poll(lambda: library.values["MVL"] == "20")
        await asyncio.sleep(0.4)
        assert library.values["MVL"] == "20"
    finally:
        await library.stop()


async def test_started_in_standby_the_stored_volume_is_the_one_to_restore(sim: SimServer) -> None:
    sim.receiver.handle("PWR", "00")
    library = Receiver("127.0.0.1", sim.port, timing=FAST)
    await library.start()
    try:
        assert library.values["PWR"] == "00"
        await library.set("PWR", "01")
        await poll(lambda: sim.receiver.values["MVL"] == "4C", seconds=3)
    finally:
        await library.stop()


async def test_power_off_cancels_the_power_on_work(receiver: Receiver) -> None:
    await receiver.set("PWR", "00")
    await poll(lambda: receiver.values["PWR"] == "00")
    await receiver.set("PWR", "01")
    await receiver.set("PWR", "00")
    await asyncio.sleep(0.3)
    assert receiver.values["PWR"] == "00"
    assert not receiver._power_tasks


async def test_the_volume_put_back_keeps_trying_then_warns_once(
    receiver: Receiver, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    receiver.timing = replace(FAST, volume_guard=0.3)
    calls: list[str] = []

    async def no_reply(code: str, param: str) -> str:
        calls.append(code + param)
        raise NoReplyError(code, param)

    async def too_loud(code: str) -> str:
        return "7C"

    monkeypatch.setattr(receiver, "_set", no_reply)
    monkeypatch.setattr(receiver, "query", too_loud)
    with caplog.at_level(logging.WARNING):
        await receiver._put_volume_back("4C")
    assert len(calls) > 3  # it kept trying for the whole window
    assert set(calls) == {"MVL4C"}
    assert caplog.text.count("could not put the volume back") == 1

    async def refused(code: str, param: str) -> str:
        raise NotAvailableError(code, param)

    calls.clear()
    monkeypatch.setattr(receiver, "_set", refused)
    await receiver._put_volume_back("4C")  # any other library error ends it at once
    await receiver._put_volume_back("ZZ")  # not a hex volume

    async def silent(code: str) -> str:
        raise NoReplyError(code, "QSTN")

    monkeypatch.setattr(receiver, "query", silent)
    await receiver._put_volume_back("4C")  # no answer for the whole watch: nothing to correct


async def test_a_new_capability_found_after_power_on_is_reported(receiver: Receiver) -> None:
    capabilities = receiver.capabilities
    receiver._capabilities = replace(capabilities, supported=capabilities.supported - {"TPD"})
    changes = Changes(receiver)
    await receiver._read_everything()
    await poll(lambda: "*" in changes.codes())
    assert "TPD" in receiver.capabilities.supported
    changes.clear()
    await receiver._read_everything()  # nothing new, so nothing reported
    await asyncio.sleep(0.05)
    assert "*" not in changes.codes()


async def test_helpers_do_nothing_without_a_connection(receiver: Receiver) -> None:
    await receiver.stop()
    assert await receiver._read(["PWR"]) == []
    await receiver._read_everything()
    with pytest.raises(ConnectionClosedError):
        await receiver.set("TFR", "BUP")
    with pytest.raises(ConnectionClosedError):
        await receiver.send_raw("PWRQSTN")


async def test_a_failing_background_task_is_logged(
    receiver: Receiver, caplog: pytest.LogCaptureFixture
) -> None:
    async def broken() -> None:
        msg = "boom"
        raise RuntimeError(msg)

    receiver._spawn(broken())
    await asyncio.sleep(0.05)
    assert "background task failed" in caplog.text


# ----- connection supervision ------------------------------------------------------------------


async def test_the_connection_comes_back_after_the_receiver_closes_it(
    sim: SimServer, receiver: Receiver
) -> None:
    changes = Changes(receiver)
    for writer in list(sim._connections):
        sim._drop(writer)
    await poll(lambda: not receiver.connected)
    await poll(lambda: receiver.connected)
    assert "*" in changes.codes()
    assert sim.connection_count == 1  # never two connections from this host
    assert await receiver.query("PWR") == "01"


async def test_the_values_are_read_again_after_a_reconnect(
    sim: SimServer, receiver: Receiver
) -> None:
    sim.receiver.values["MVL"] = "50"
    for writer in list(sim._connections):
        sim._drop(writer)
    await poll(lambda: receiver.values["MVL"] == "50", seconds=5)


async def test_reconnect_keeps_trying_while_the_receiver_is_gone(sim: SimServer) -> None:
    library = Receiver("127.0.0.1", sim.port, timing=FAST)
    await library.start()
    port = sim.port
    try:
        await sim.stop()
        await poll(lambda: not library.connected)
        await asyncio.sleep(0.4)  # several refused attempts
        again = make_sim(port=port)
        await again.start()
        try:
            await poll(lambda: library.connected, seconds=5)
            assert again.connection_count == 1
        finally:
            await library.stop()
            await again.stop()
    finally:
        await library.stop()


async def test_a_silent_connection_is_closed_and_reopened(
    sim: SimServer, receiver: Receiver
) -> None:
    sim._quiet_until = asyncio.get_running_loop().time() + 0.5  # connected, but no query answered
    await poll(lambda: not receiver.connected, seconds=3)
    await poll(lambda: receiver.connected, seconds=5)
    assert await receiver.query("PWR") == "01"


async def test_stop_while_reconnecting_ends_cleanly(sim: SimServer) -> None:
    library = Receiver("127.0.0.1", sim.port, timing=FAST)
    await library.start()
    await sim.stop()
    await poll(lambda: not library.connected)
    await library.stop()
    assert not library.connected


def test_the_default_timing_is_the_measured_one() -> None:
    timing = Timing()
    assert (timing.keepalive_interval, timing.keepalive_timeout) == (60.0, 10.0)
    assert timing.backoff == (1.0, 2.0, 5.0, 10.0, 30.0, 60.0)
    assert (timing.mode_spacing, timing.audio_spacing, timing.reread_delay) == (3.5, 1.0, 1.5)
    assert (timing.power_on_delay, timing.power_on_retries) == (3.0, (10.0, 20.0))
    assert timing.volume_restore_delay == 3.0
    assert fast_clock() > 0


async def test_stopping_drops_a_report_that_was_about_to_go_out(receiver: Receiver) -> None:
    changes = Changes(receiver)
    receiver._mark("PWR")
    await receiver.stop()
    await asyncio.sleep(0.05)
    assert changes.sets == []


# ----- review findings -------------------------------------------------------------------------


async def test_a_refused_option_does_not_make_the_whole_code_unavailable(
    receiver: Receiver,
) -> None:
    changes = Changes(receiver)
    with pytest.raises(NotAvailableError):
        await receiver.set("LTN", "02")  # High is refused with PCM
    assert "LTN" not in receiver.unavailable
    assert receiver.refused_options == {"LTN": frozenset({"02"})}
    await poll(lambda: "LTN" in changes.codes())
    assert await receiver.set("LTN", "01") == "01"  # Low still works
    await receiver.set("LMD", "00")
    await poll(lambda: receiver.refused_options == {})  # another mode, nothing remembered there
    await receiver.set("LMD", "82")
    await poll(lambda: receiver.refused_options == {"LTN": frozenset({"02"})})
    receiver._refused_options.add(("LTN", "03", "82"))
    assert await receiver.set("LTN", "03") == "03"  # a later success clears it
    assert "03" not in receiver.refused_options["LTN"]


async def test_a_switch_refusal_is_not_an_option_refusal(receiver: Receiver) -> None:
    with pytest.raises(NotAvailableError):
        await receiver.set("MOT", "01")
    assert "MOT" not in receiver.unavailable  # the receiver still answers its value
    assert "MOT" not in receiver.refused_options


async def test_stopping_during_a_reconnect_probe_closes_the_new_connection(
    sim: SimServer, receiver: Receiver
) -> None:
    for writer in list(sim._connections):
        sim._drop(writer)
    await poll(lambda: not receiver.connected)
    await poll(lambda: sim.connection_count == 1, seconds=5)  # the new client is probing
    assert not receiver.connected
    await receiver.stop()
    await poll(lambda: sim.connection_count == 0)


async def test_codes_that_stay_silent_after_a_reconnect_are_forgotten(
    sim: SimServer, receiver: Receiver
) -> None:
    assert "DLC" in receiver.values
    sim.receiver.handle("PWR", "00")  # standby while we were away: DLC is silent now
    for writer in list(sim._connections):
        sim._drop(writer)
    await poll(lambda: "DLC" not in receiver.values, seconds=5)
    assert receiver.values["PWR"] == "00"


async def test_a_power_on_does_not_start_the_ordinary_re_read(receiver: Receiver) -> None:
    await receiver.set("PWR", "00")
    await poll(lambda: receiver.values["PWR"] == "00")
    await asyncio.sleep(0.2)
    receiver._schedule_reread()
    await asyncio.sleep(0.1)
    receiver._power_tasks.append(asyncio.create_task(asyncio.sleep(1)))
    receiver._reread_task = None
    receiver._schedule_reread()
    assert receiver._reread_task is None  # power-on work pending: no second re-read
    receiver._power_tasks.pop().cancel()


async def test_a_change_during_the_power_on_work_is_read_again_at_its_end(
    sim: SimServer,
) -> None:
    sim.receiver.input_swl["22"] = "-1E"
    library = Receiver("127.0.0.1", sim.port, timing=FAST)
    await library.start()
    try:
        await library.set("PWR", "00")
        await poll(lambda: library.values["PWR"] == "00")
        await library.set("PWR", "01")
        await poll(lambda: library._reread_wanted is False and bool(library._power_tasks))
        await library.set("SLI", "22")  # while the power-on work is still pending
        await poll(lambda: library._reread_wanted)
        await poll(lambda: not library._reread_wanted, seconds=8)  # the power-on work ended
        await poll(lambda: library.values.get("SWL") == "-1E")
    finally:
        await library.stop()


async def test_the_zone_volume_is_asked_again_when_the_zone_power_changes(
    receiver: Receiver,
) -> None:
    """ZVL answers N/A while zone 2 is on (fixed output) and a level when it is off."""
    assert "ZVL" in receiver.values
    await receiver.set("ZPW", "01")
    await poll(lambda: "ZVL" in receiver.unavailable)
    assert "ZVL" not in receiver.values
    await receiver.set("ZPW", "00")
    await poll(lambda: "ZVL" not in receiver.unavailable)
    assert "ZVL" in receiver.values
