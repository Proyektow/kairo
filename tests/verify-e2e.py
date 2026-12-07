import json
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT_DIR = Path(__file__).resolve().parent.parent
PORT = 4173
BASE_URL = f"http://127.0.0.1:{PORT}/"
SCRATCH_DIR = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/15600c5c-8753-4541-bafb-5a1c4e120c6a/scratch"
)
SCRATCH_DIR.mkdir(parents=True, exist_ok=True)


def wait_for_server(url: str, timeout: float = 10.0):
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=1.0) as resp:
                if resp.status == 200:
                    return
        except Exception:
            time.sleep(0.15)
    raise RuntimeError(f"Server did not become ready at {url}")


def make_test_wallpaper(path: Path):
    # Create a tiny valid PNG via headless canvas/SVG in Playwright or pure Python PNG writer
    import struct
    import zlib

    width, height = 320, 200
    raw = bytearray()
    for y in range(height):
        raw.append(0)
        for x in range(width):
            r = int(20 + (x / width) * 140)
            g = int(45 + (y / height) * 90)
            b = int(95 + ((x + y) / (width + height)) * 110)
            raw.extend((r, g, b, 255))

    def chunk(tag: bytes, data: bytes) -> bytes:
        return (
            struct.pack(">I", len(data))
            + tag
            + data
            + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw))
    png_bytes = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", idat) + chunk(b"IEND", b"")
    path.write_bytes(png_bytes)


def main():
    server_proc = subprocess.Popen(
        ["node", "scripts/dev-server.mjs"],
        cwd=str(ROOT_DIR),
        env={**os.environ, "PORT": str(PORT), "HOST": "127.0.0.1"},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    try:
        wait_for_server(BASE_URL)
        wallpaper_path = SCRATCH_DIR / "test_wallpaper.png"
        make_test_wallpaper(wallpaper_path)

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            context = browser.new_context(
                viewport={"width": 1280, "height": 800},
                locale="en-US",
                accept_downloads=True,
            )
            page = context.new_page()

            console_errors = []
            page_errors = []
            page.on(
                "console",
                lambda msg: console_errors.append(msg.text) if msg.type == "error" else None,
            )
            page.on("pageerror", lambda err: page_errors.append(str(err)))

            # 1. Load & verify Service Worker registration
            page.goto(BASE_URL, wait_until="networkidle")
            sw_active = page.evaluate(
                """async () => {
                    const reg = await navigator.serviceWorker.ready;
                    return Boolean(reg && reg.active);
                }"""
            )
            assert sw_active, "Service Worker failed to activate"

            # Reload once so SW controls the page, then test full OFFLINE mode
            page.reload(wait_until="networkidle")
            context.set_offline(True)
            page.reload(wait_until="domcontentloaded")
            page.wait_for_selector("#clock-flip")
            assert page.locator("#btn-start-session").is_visible(), "Offline reload failed to render app"
            context.set_offline(False)

            # Desktop initial screenshot (Bento Flip Clock)
            page.screenshot(path=str(SCRATCH_DIR / "desktop_bento_flip.png"))

            # 2. Language toggle ES <-> EN
            assert page.locator("#lang-toggle-label").inner_text().strip() == "EN"
            page.click("#btn-lang-toggle")
            assert page.locator("#lang-toggle-label").inner_text().strip() == "ES"
            assert "Iniciar enfoque" in page.locator("#btn-start-session").inner_text()
            page.click("#btn-lang-toggle")
            assert "Start focus" in page.locator("#btn-start-session").inner_text()

            # 3. Modes & clamping
            page.click("#tab-mode-countdown")
            page.click("#btn-timer-config")
            page.fill("#cfg-cd-hours", "15")
            page.dispatch_event("#cfg-cd-hours", "change")
            assert page.locator("#cfg-cd-hours").input_value() == "12", "Countdown should clamp max to 12h"
            page.fill("#cfg-cd-hours", "0")
            page.fill("#cfg-cd-minutes", "0")
            page.dispatch_event("#cfg-cd-minutes", "change")
            assert page.locator("#cfg-cd-minutes").input_value() == "1", "Countdown should clamp min to 1m"
            page.click("#btn-close-timer-config")

            # Pomodoro custom duration
            page.click("#tab-mode-pomodoro")
            page.click("#btn-timer-config")
            page.fill("#cfg-pomo-focus", "30")
            page.dispatch_event("#cfg-pomo-focus", "input")
            assert page.locator("#ring-time-text").inner_text() == "30:00"
            page.click("#btn-close-timer-config")

            # 4. Tag CRUD
            page.click("#btn-tag-selector")
            page.fill("#input-new-tag-name", "Deep Math")
            page.click("#btn-create-tag")
            assert "Deep Math" in page.locator("#active-tag-name").inner_text()
            page.click("#btn-close-tags")

            # 5. Ritual + Flowtime + Take Break + Resume + Finish + Persistence across reload
            page.click("#tab-mode-flowtime")
            page.click("#btn-ritual-toggle")
            page.click("#btn-start-session")
            page.wait_for_selector("#ritual-overlay:not([hidden])")
            page.click("#btn-skip-ritual")
            page.wait_for_selector("#btn-take-break:not([hidden])")

            # Wait 3.2s focusing -> Take Break -> wait 2.2s break -> Resume -> wait 2.5s focusing -> Finish
            time.sleep(3.2)
            page.click("#btn-take-break")
            page.wait_for_selector("#btn-resume-session:not([hidden])")
            assert page.locator("#session-live-strip").is_visible()
            time.sleep(2.2)
            page.click("#btn-resume-session")
            time.sleep(2.5)
            page.click("#btn-finish-session")
            page.wait_for_selector("#btn-start-session:not([hidden])")

            # Reload and confirm session persisted in IndexedDB
            page.reload(wait_until="networkidle")
            page.click("#btn-stats-modal")
            page.wait_for_selector("#modal-stats:not([hidden])")
            assert "Deep Math" in page.locator("#stats-modal-body").inner_text()
            page.screenshot(path=str(SCRATCH_DIR / "desktop_stats_dashboard.png"))

            # 6. 1-Click JSON Export & Import (no duplication)
            with page.expect_download() as dl_info:
                page.click("#btn-export-json")
            dl = dl_info.value
            exported_path = SCRATCH_DIR / dl.suggested_filename
            dl.save_as(str(exported_path))
            backup_data = json.loads(exported_path.read_text())
            assert backup_data["app"] == "kairo"
            assert len(backup_data["sessions"]) >= 1

            # Import same backup back -> must remain deduplicated by ID
            page.set_input_files("#input-import-json", str(exported_path))
            time.sleep(0.3)
            count_after = page.locator(".session-item").count()
            assert count_after == len(backup_data["sessions"]), "Import duplicated existing sessions"
            page.click("#btn-close-stats")

            # 7. Visual Studio: Test all 8 themes, all 3 clock styles, and custom wallpaper upload
            page.click("#btn-theme-studio")
            page.wait_for_selector("#modal-theme-studio:not([hidden])")
            for theme_id in ["amoled", "sunset", "cyber", "nordic", "lofi", "ocean", "matcha", "bento"]:
                page.click(f"#btn-theme-{theme_id}")
                assert page.get_attribute("html", "data-theme") == theme_id

            # Switch to Matcha Calm + Progress Ring for light-mode screenshot
            page.click("#btn-theme-matcha")
            page.click("#btn-clock-style-ring")
            page.screenshot(path=str(SCRATCH_DIR / "desktop_theme_studio.png"))
            page.click("#btn-close-studio")
            page.screenshot(path=str(SCRATCH_DIR / "desktop_matcha_ring.png"))

            # Upload custom wallpaper, adjust sliders, reload and confirm persistence
            page.click("#btn-theme-studio")
            page.set_input_files("#input-bg-upload", str(wallpaper_path))
            page.wait_for_selector("html[data-custom-bg='true']")
            page.eval_on_selector("#slider-bg-blur", "el => { el.value = '12'; el.dispatchEvent(new Event('input')); }")
            page.eval_on_selector("#slider-bg-dim", "el => { el.value = '60'; el.dispatchEvent(new Event('input')); }")
            page.click("#btn-close-studio")

            page.reload(wait_until="networkidle")
            assert page.get_attribute("html", "data-custom-bg") == "true"

            # Disable custom wallpaper & switch back to Bento + Flip for clean mobile shots
            page.click("#btn-theme-studio")
            page.click("#btn-theme-bento")
            page.click("#btn-clock-style-flip")
            page.click("#btn-close-studio")

            # 8. Web Audio controls (including Flip Leaf sound) & Wake Lock toggle
            page.click("#btn-audio-popover")
            page.click("#btn-audio-track-brown")
            page.click("#btn-audio-track-rain")
            page.click("#switch-flip-sound")
            assert page.get_attribute("#switch-flip-sound", "aria-checked") == "true"
            page.click("#btn-test-flip")
            page.click("#btn-test-chime")
            page.click("#btn-popover-mute")
            page.click("#btn-popover-mute")  # return to unmuted state before step 9
            page.click("#btn-audio-track-none")
            page.click("#btn-close-audio")

            page.click("#btn-wake-lock")

            # 9. Zen Mode & Selective Flip Clock + Keyboard shortcuts (Space, R, N, M, F)
            page.click("#btn-ritual-toggle")  # turn ritual off
            page.click("#tab-mode-flowtime")

            # Selective flip test: watch seconds flip without triggering minutes/hours
            page.keyboard.press("Space")
            page.wait_for_selector("#btn-take-break:not([hidden])")
            saw_seconds_flip = page.evaluate(
                """() => new Promise(resolve => {
                    const sec = document.getElementById('flip-unit-seconds');
                    const min = document.getElementById('flip-unit-minutes');
                    let secFlipped = false;
                    let minFlipped = false;
                    const obs = new MutationObserver(() => {
                        if (sec.classList.contains('is-flipping')) secFlipped = true;
                        if (min.classList.contains('is-flipping')) minFlipped = true;
                    });
                    obs.observe(sec, { attributes: true, attributeFilter: ['class'] });
                    obs.observe(min, { attributes: true, attributeFilter: ['class'] });
                    setTimeout(() => {
                        obs.disconnect();
                        resolve({ secFlipped, minFlipped });
                    }, 1600);
                })"""
            )
            assert saw_seconds_flip["secFlipped"], "Flip Clock seconds card did not animate on tick"
            assert not saw_seconds_flip["minFlipped"], "Minutes card flipped unnecessarily on seconds tick"

            # Zen Mode activation & wake
            time.sleep(2.4)
            assert page.get_attribute("html", "data-zen") == "active", "Zen mode did not activate after idle delay"
            page.mouse.move(200, 200)
            assert page.get_attribute("html", "data-zen") == "idle", "Zen mode did not wake on pointer move"

            # Space pauses (Take Break) and R resets block
            page.keyboard.press("Space")
            page.wait_for_selector("#btn-resume-session:not([hidden])")
            page.keyboard.press("r")
            page.wait_for_selector("#btn-start-session:not([hidden])")

            # M toggles mute cleanly
            page.keyboard.press("m")
            assert page.get_attribute("#btn-quick-mute", "aria-pressed") == "true"
            page.keyboard.press("m")
            assert page.get_attribute("#btn-quick-mute", "aria-pressed") == "false"

            # F triggers fullscreen toggle safely without unhandled exceptions
            page.keyboard.press("f")
            time.sleep(0.15)

            # 10. Side Panel (N shortcut), Quick Notes autosave, Mini To-Do + Current Focus
            page.keyboard.press("n")
            page.wait_for_selector("html[data-panel-open='true']")

            # Typing shortcuts inside textarea/input MUST NOT trigger Space/R/N/F/M shortcuts!
            page.click("#quick-notes-textarea")
            page.keyboard.type("r n f m space note", delay=10)
            assert page.get_attribute("html", "data-panel-open") == "true", "Typing 'n' inside notes closed side panel"
            assert page.locator("#btn-start-session").is_visible(), "Typing space inside notes started timer"

            # Add 2 tasks, complete 1, set 1 as Current Focus
            page.fill("#input-new-task", "Review chapter 4")
            page.click("#btn-add-task")
            page.fill("#input-new-task", "Solve 10 problems")
            page.click("#btn-add-task")
            assert page.locator("#tasks-counter-badge").inner_text() == "0/2"

            page.locator(".task-checkbox").first.click()
            assert page.locator("#tasks-counter-badge").inner_text() == "1/2"
            page.locator("[data-focus-task]").nth(1).click()
            page.wait_for_selector("#current-focus-banner:not([hidden])")
            assert "Solve 10 problems" in page.locator("#current-focus-label").inner_text()

            # Check zero horizontal overflow with Bento docked side panel on desktop
            overflow_desktop = page.evaluate("document.documentElement.scrollWidth > window.innerWidth")
            assert not overflow_desktop, "Horizontal overflow on desktop Bento view"
            page.screenshot(path=str(SCRATCH_DIR / "desktop_bento_sidepanel.png"))

            # Reload and verify Notes, Tasks, and Current Focus persist
            page.reload(wait_until="networkidle")
            assert "Solve 10 problems" in page.locator("#current-focus-label").inner_text()
            page.keyboard.press("n")
            assert "r n f m space note" in page.locator("#quick-notes-textarea").input_value()

            # Test Copy & Clear Notes
            page.click("#btn-notes-copy")
            page.click("#btn-notes-clear")
            assert page.locator("#quick-notes-textarea").input_value() == ""
            page.keyboard.press("n")  # close side panel

            # 11. 4th Mode: Clock Standby + 12h/24h + Hide Seconds + OLED Anti Burn-in
            page.click("#tab-mode-clock")
            page.wait_for_selector("#clock-date-banner:not([hidden])")
            assert page.locator("#btn-standby-format").is_visible()
            page.click("#btn-standby-format")  # 24h -> 12h
            assert page.locator("#flip-side-badge").inner_text().strip() in ("AM", "PM")

            page.click("#btn-standby-seconds")  # Hide seconds
            assert page.get_attribute("html", "data-hide-seconds") == "true"
            assert not page.locator("#flip-unit-seconds").is_visible()

            page.click("#btn-standby-oled")  # Enable OLED shift
            oled_vals = page.evaluate(
                """() => {
                    const el = document.getElementById('clock-oled-wrapper');
                    return {
                        x: parseInt(el.style.getPropertyValue('--oled-x') || '0', 10),
                        y: parseInt(el.style.getPropertyValue('--oled-y') || '0', 10),
                    };
                }"""
            )
            assert -6 <= oled_vals["x"] <= 6 and -6 <= oled_vals["y"] <= 6
            assert oled_vals["x"] != 0 or oled_vals["y"] != 0, "OLED shift did not displace on enable"
            page.screenshot(path=str(SCRATCH_DIR / "desktop_standby_clock.png"))

            # Reset hideSeconds & OLED and switch back to Pomodoro for mobile checks
            page.click("#btn-standby-seconds")
            page.click("#btn-standby-oled")
            page.click("#tab-mode-pomodoro")

            # 12. Mobile Portrait (390x844): Main view + Current Focus + Side Panel drawer
            page.set_viewport_size({"width": 390, "height": 844})
            page.click("#btn-theme-studio")
            page.click("#btn-clock-style-minimal")
            page.click("#btn-close-studio")
            page.click("#btn-start-session")
            time.sleep(0.5)
            page.click("#btn-take-break")
            assert not page.evaluate("document.documentElement.scrollWidth > window.innerWidth"), "Overflow on mobile portrait"
            page.screenshot(path=str(SCRATCH_DIR / "mobile_portrait_minimal_break.png"))
            page.click("#btn-discard-session")

            # Open Side Panel drawer on mobile portrait
            page.click("#btn-side-panel")
            page.wait_for_selector("#side-panel:not([hidden])")
            page.screenshot(path=str(SCRATCH_DIR / "mobile_portrait_sidepanel.png"))
            page.click("#btn-panel-close")

            # 13. Mobile Landscape Desk Clock (844x390) with Flip Clock in Standby Clock mode
            page.set_viewport_size({"width": 844, "height": 390})
            page.click("#btn-theme-studio")
            page.click("#btn-clock-style-flip")
            page.click("#btn-close-studio")
            page.click("#tab-mode-clock")
            time.sleep(0.25)
            assert not page.locator("#btn-tag-selector").is_visible(), "Tag selector should stay hidden in Clock mode"
            assert not page.evaluate("document.documentElement.scrollWidth > window.innerWidth"), "Overflow on mobile landscape"
            page.screenshot(path=str(SCRATCH_DIR / "mobile_landscape_desk_flip.png"))

            browser.close()

        assert len(console_errors) == 0, f"Console errors detected: {console_errors}"
        assert len(page_errors) == 0, f"Page errors detected: {page_errors}"
        print("E2E_SUCCESS: All existing + new 3D flip, side panel, standby clock, OLED, and shortcut checks passed with 0 errors!")
    finally:
        server_proc.terminate()
        try:
            server_proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server_proc.kill()


if __name__ == "__main__":
    main()
