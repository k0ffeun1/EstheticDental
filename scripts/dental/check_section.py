"""Check lazy loading and reversible section controls on the two molars."""
import os
from playwright.sync_api import sync_playwright, expect


def check(browser,mobile):
    page=browser.new_page(viewport={"width":360 if mobile else 1280,"height":900},
                          has_touch=mobile,reduced_motion="reduce")
    page.route("**/*",lambda r:r.abort() if r.request.resource_type=="image" else r.continue_())
    errors=[]
    requests=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.on("request",lambda r:requests.append(r.url) if r.url.endswith("section-16.glb") else None)
    page.goto(os.environ.get("DENTAL_URL","http://127.0.0.1:3000"),wait_until="domcontentloaded")
    page.wait_for_timeout(1200)
    page.set_default_timeout(12000)
    section=page.locator("#services")
    canvas=section.locator("canvas")
    depth=section.get_by_label("Глубина среза")
    choice=section.get_by_label("Отдельный зуб по номеру FDI")

    def click(label):
        section.get_by_role("button",name=label,exact=True).click()

    def frame():
        page.wait_for_timeout(180)
        canvas.scroll_into_view_if_needed()
        if mobile:
            # Canvas2D retains the frame. Read it directly, independent of scrolling.
            return canvas.evaluate("c => c.toDataURL()")
        b=canvas.bounding_box()
        # Compare the model area, excluding focus outlines at the canvas edge.
        return page.screenshot(clip={"x":b["x"]+8,"y":b["y"]+8,
                                     "width":b["width"]-16,"height":b["height"]-16})

    click("Зуб 16")
    canvas.wait_for(timeout=30000)
    before=frame()
    assert not requests
    click("Разрез")
    depth.wait_for()
    assert len(requests)==1
    original=frame()
    assert original!=before
    click("Каналы")
    canvas.scroll_into_view_if_needed()
    box=canvas.bounding_box()
    x=box["x"]+box["width"]*.5
    y=box["y"]+box["height"]*.69
    if not mobile:
        page.mouse.move(x,y)
        expect(section.get_by_role("tooltip")).to_be_visible()
    (page.touchscreen.tap if mobile else page.mouse.click)(x,y)
    expect(section.get_by_role("button",name="Каналы")).to_have_attribute("aria-pressed","false")
    depth.press("Home")
    frames={frame()}
    for i in range(8):
        depth.press("ArrowRight")
        frames.add(frame())
    assert len(frames)==9
    click("Сброс")
    assert frame()==original
    for name in ["Эмаль","Дентин","Пульпа","Каналы"]:
        click(name)
        opacity=section.get_by_label("Видимость слоя "+name)
        opacity.press("Home")
        hidden=frame()
        assert hidden!=original,name
        opacity.press("PageUp")
        assert frame() not in (hidden,original),name
        opacity.press("End")
        assert frame()==original
    click("Повернуть влево")
    assert frame()!=original
    click("Целиком")
    choice.wait_for()
    expect(section.get_by_role("button",name="Коронка")).to_be_visible()
    expect(choice).to_have_value("16")
    assert not depth.count()
    choice.select_option("26")
    click("Разрез")
    depth.wait_for()
    assert frame()!=original
    choice.select_option("11")
    choice.wait_for()
    assert not depth.count() and not section.get_by_role("button",name="Разрез").count()
    assert not errors,errors
    print("mobile" if mobile else "desktop","9 positions, 4 layers and molar switching OK",flush=True)
    page.close()


if __name__=="__main__":
    with sync_playwright() as p:
        for mobile in [False,True]:
            browser=p.chromium.launch(channel="chromium",args=["--disable-webgl"] if mobile else [])
            check(browser,mobile)
            browser.close()
