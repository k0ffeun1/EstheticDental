"""Check jaw motion on both renderers, including interruption and pose restore."""
import os
from playwright.sync_api import sync_playwright, expect


def check(browser,mobile):
    page=browser.new_page(viewport={"width":360 if mobile else 1280,"height":900},
                          has_touch=mobile,reduced_motion="reduce" if mobile else "no-preference")
    page.route("**/*",lambda r:r.abort() if r.request.resource_type=="image" else r.continue_())
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.goto(os.environ.get("DENTAL_URL","http://127.0.0.1:3000"),wait_until="domcontentloaded")
    page.wait_for_timeout(1200)
    page.set_default_timeout(10000)
    section=page.locator("#services")
    canvas=section.locator("canvas")
    slider=section.get_by_role("slider",name="Раскрытие челюсти")
    view=section.get_by_label("Ракурс челюсти")
    choice=section.get_by_label("Выберите зуб по номеру FDI")

    def click(label):
        section.get_by_role("button",name=label,exact=True).click()

    def frame():
        page.wait_for_timeout(120 if mobile else 490)
        return canvas.screenshot()

    click("3D")
    canvas.wait_for(timeout=30000)
    click("Сброс")
    expect(slider).to_have_value("0")
    view.select_option("front")
    neutral=frame()
    click("Открыть челюсть")
    if not mobile:
        page.wait_for_timeout(160)
        assert 0<int(slider.input_value())<100
        click("Закрыть челюсть")
        expect(slider).to_have_value("0")
        assert frame()==neutral
        click("Открыть челюсть")
    expect(slider).to_have_value("100")
    opened=frame()
    assert opened!=neutral
    slider.press("Home")
    slider.press("PageUp")
    assert 0<int(slider.input_value())<100
    assert frame() not in (opened,neutral)
    for layer in ["Кость","Корни","Дёсны"]:
        click(layer)
        slider.press("End")
        full=frame()
        slider.press("Home")
        assert frame()!=full
    assert frame()==neutral
    view.select_option("upper")
    frame()
    slider.press("End")
    assert frame()==opened
    choice.select_option("31")
    focused=frame()
    click("Отдельно ↗")
    expect(section.get_by_label("Отдельный зуб по номеру FDI")).to_be_visible()
    assert slider.count()==0
    click("3D")
    expect(slider).to_have_value("100")
    assert frame()==focused
    click("Закрыть челюсть")
    expect(slider).to_have_value("0")
    expect(choice).to_have_value("31")
    click("Открыть челюсть")
    click("Сброс")
    expect(slider).to_have_value("0")
    view.select_option("front")
    assert frame()==neutral
    assert not errors,errors
    print("mobile" if mobile else "desktop","motion, layers, return, reset OK",flush=True)
    page.close()


if __name__=="__main__":
    with sync_playwright() as p:
        for mobile in [False,True]:
            browser=p.chromium.launch(channel="chromium",args=["--disable-webgl"] if mobile else [])
            check(browser,mobile)
            browser.close()
