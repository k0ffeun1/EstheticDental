"""Check both directions between the 3D service preview and demo booking."""
import os
from playwright.sync_api import sync_playwright, expect


def check(browser, mobile):
    page = browser.new_page(viewport={"width":360 if mobile else 1280,"height":900},
                            has_touch=mobile,reduced_motion="reduce")
    page.route("**/*",lambda r:r.abort() if r.request.resource_type=="image" else r.continue_())
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.goto(os.environ.get("DENTAL_URL","http://127.0.0.1:3000"),wait_until="domcontentloaded")
    page.wait_for_timeout(1200)
    page.set_default_timeout(10000)
    section=page.locator("#services")
    catalog=section.locator(".service-toggle" if mobile else ".service-link")
    dialog=page.get_by_role("dialog")
    direction=section.get_by_label("Направление в 3D")
    canvas=section.locator("canvas")
    def click(label):
        section.get_by_role("button",name=label,exact=True).last.click()
    def close():
        dialog.get_by_role("button",name="Закрыть").click()
        expect(dialog).not_to_be_visible()
    click("3D")
    canvas.wait_for(timeout=30000)
    click("Сброс")
    renders=set()
    for i in range(7):
        if mobile:
            catalog.nth(i).tap()
            expect(catalog.nth(i)).to_have_attribute("aria-expanded","true")
        elif i%2:
            catalog.nth(i).focus()
        else:
            catalog.nth(i).hover()
        expect(direction).to_have_value(str(i))
        title=direction.locator("option:checked").inner_text()
        renders.add(canvas.screenshot())
        if i==1:
            before=canvas.screenshot()
            click("Светлее")
            assert canvas.screenshot()!=before
        if i==2:
            before=canvas.screenshot()
            click("По этапам")
            assert canvas.screenshot()!=before
            click("Далее")
            expect(section.get_by_role("status")).to_contain_text("2 из 2")
        if i==5:
            click("Тёплый")
            warm=canvas.screenshot()
            click("Светлый")
            assert canvas.screenshot()!=warm
        click("Об услуге ↗")
        expect(dialog.get_by_role("heading")).to_have_text(title)
        close()
        click("Выбрать врача и время")
        expect(dialog.get_by_label("Услуга")).to_have_value(str(i))
        expected=["0","0","1","0","2","0","0"]
        expect(dialog.get_by_role("combobox").nth(1)).to_have_value(expected[i])
        close()
    assert len(renders)>=6
    direction.select_option("2")
    expect(section.get_by_role("status")).to_contain_text("Участок зуба 36")
    click("Сброс")
    choice=section.get_by_label("Выберите зуб по номеру FDI")
    choice.select_option("21")
    if mobile:
        catalog.nth(1).tap()
    else:
        catalog.nth(1).hover()
    expect(choice).to_have_value("21")
    assert not errors,errors
    print("mobile" if mobile else "desktop",len(renders),"views, seven dialogs and booking OK",flush=True)
    page.close()


if __name__=="__main__":
    with sync_playwright() as p:
        for mobile in [False,True]:
            browser=p.chromium.launch(channel="chromium",args=["--disable-webgl"] if mobile else [])
            check(browser,mobile)
            browser.close()
