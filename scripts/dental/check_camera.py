"""Exercise the development viewer using Playwright Chromium, without photos."""
from playwright.sync_api import sync_playwright


def check(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 900}, has_touch=True,
                            reduced_motion="reduce" if width<500 else "no-preference")
    page.route("**/*", lambda r: r.abort() if r.request.resource_type=="image" else r.continue_())
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("http://127.0.0.1:3000",wait_until="domcontentloaded")
    page.wait_for_timeout(1000)
    page.set_default_timeout(10000)
    canvas = page.locator("#services canvas")
    view = page.get_by_label("Ракурс челюсти")
    tooth = page.get_by_label("Выберите зуб по номеру FDI")

    def click(name):
        page.get_by_role("button", name=name, exact=True).click()

    def frame():
        page.wait_for_timeout(470 if width>500 else 100)
        return canvas.screenshot()

    click("3D")
    canvas.wait_for()
    frames = set()
    for key in ["upper","lower","inside","left","right","top","front"]:
        view.select_option(key)
        frames.add(frame())
    assert len(frames)==7
    front = frame()
    click("Приблизить")
    assert frame()!=front
    click("Отдалить")
    assert frame()==front
    canvas.hover()
    page.mouse.wheel(0,-150)
    assert frame()!=front
    tooth.select_option("16")
    focused=frame()
    click("Зуб 16")
    page.get_by_label("Отдельный зуб по номеру FDI").wait_for()
    click("3D")
    tooth.wait_for()
    assert tooth.input_value()=="16" and frame()==focused
    box=canvas.bounding_box()
    x,y=box["x"]+box["width"]/2,box["y"]+box["height"]/2
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+50,y+30,steps=6)
    page.mouse.up()
    rotated=frame()
    assert tooth.input_value()=="16" and rotated!=focused
    cdp=page.context.new_cdp_session(page)
    def touch(kind,spread):
        pts=[{"id":i,"x":x+side*spread,"y":y} for i,side in enumerate([-1,1])] if spread else []
        cdp.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":pts})
    touch("touchStart",25)
    touch("touchMove",55)
    touch("touchEnd",0)
    assert frame()!=rotated and tooth.input_value()=="16"
    click("Сброс")
    view.select_option("front")
    assert frame()==front and not tooth.input_value()
    page.touchscreen.tap(x-0.045*box["height"],y-0.062*box["height"])
    assert tooth.input_value()=="11",tooth.input_value()
    assert not errors, errors
    print(width,"camera OK",flush=True)
    page.close()


if __name__=="__main__":
    with sync_playwright() as p:
        for width in [1280,350]:
            browser=p.chromium.launch(channel="chromium",args=["--disable-webgl"] if width==350 else [])
            check(browser,width)
            browser.close()
