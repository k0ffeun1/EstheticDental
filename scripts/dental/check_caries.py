"""Check the staged caries example and reversible navigation."""
import os

from playwright.sync_api import expect, sync_playwright


def check(browser, mobile):
    page = browser.new_page(viewport={"width": 360 if mobile else 1280, "height": 900},
                            has_touch=mobile, reduced_motion="reduce")
    page.route("**/*", lambda route: route.abort() if route.request.resource_type == "image" else route.continue_())
    errors = []
    downloads = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: downloads.append(request.url) if request.url.endswith("caries-16.glb") else None)
    page.goto(os.environ.get("DENTAL_URL", "http://127.0.0.1:3000"), wait_until="domcontentloaded")
    page.wait_for_timeout(1200)
    section = page.locator("#services")
    canvas = section.locator("canvas")

    def click(name):
        section.get_by_role("button", name=name, exact=True).click()

    def frame():
        page.wait_for_timeout(150)
        return canvas.evaluate("c => c.toDataURL()") if mobile else canvas.screenshot()

    click("Зуб 16")
    click("Разрез")
    assert not downloads
    click("Как развивается кариес ↗")
    slider = section.get_by_role("slider", name="Стадия кариеса")
    expect(slider).to_have_value("0", timeout=25000)
    assert len(downloads) == 1
    frames = [frame()]
    for index in range(1, 5):
        click("Следующая")
        expect(slider).to_have_value(str(index))
        frames.append(frame())
    assert len(set(frames)) == 5
    expect(section.get_by_role("status")).to_contain_text("Глубокое поражение")
    click("Предыдущая")
    expect(slider).to_have_value("3")
    click("На поверхности")
    assert frame() not in frames
    expect(slider).to_have_value("3")
    click("На разрезе")
    click("Воспроизвести")
    expect(slider).to_have_value("4", timeout=4500)
    click("Повторить")
    click("Пауза")
    page.wait_for_timeout(2550)
    expect(slider).to_have_value("0")
    click("К анатомии")
    expect(section.get_by_label("Глубина среза")).to_be_visible(timeout=20000)
    assert not slider.count()
    section.get_by_label("Отдельный зуб по номеру FDI").select_option("26")
    click("Как развивается кариес ↗")
    expect(slider).to_have_value("0")
    section.get_by_label("Отдельный зуб по номеру FDI").select_option("11")
    expect(section.get_by_role("button", name="Коронка")).to_be_visible()
    assert not errors, errors
    page.close()
    print("Canvas2D" if mobile else "WebGL", "five stages and navigation OK", flush=True)


if __name__ == "__main__":
    with sync_playwright() as playwright:
        for mobile in (False, True):
            browser = playwright.chromium.launch(channel="chromium", args=["--disable-webgl"] if mobile else [])
            check(browser, mobile)
            browser.close()
