"""Check actual pointer hits against the FDI centres stored in each GLB."""
from pathlib import Path
import json
import os
from playwright.sync_api import sync_playwright, expect

MODELS = Path(__file__).resolve().parents[2] / "apps/web/public/models/original"


def centres(level):
    with (MODELS / f"arches-{level}.glb").open("rb") as f:
        f.seek(12)
        length = int.from_bytes(f.read(4),"little")
        assert f.read(4)==b"JSON"
        nodes=json.loads(f.read(length))["nodes"]
    return {int(n["name"][-2:]):n["matrix"][12:15] for n in nodes
            if n.get("name","").startswith("tooth_")}


def check(browser, mobile):
    page=browser.new_page(viewport={"width":360 if mobile else 1280,"height":900},
                          has_touch=mobile,reduced_motion="reduce")
    page.route("**/*",lambda r:r.abort() if r.request.resource_type=="image" else r.continue_())
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.goto(os.environ.get("DENTAL_URL","http://127.0.0.1:3000"),wait_until="domcontentloaded")
    page.wait_for_timeout(1200)
    page.set_default_timeout(10000)
    page.get_by_role("button",name="3D",exact=True).click()
    canvas=page.locator("#services canvas")
    canvas.wait_for(timeout=30000)
    view=page.get_by_label("Ракурс челюсти")
    choice=page.get_by_label("Выберите зуб по номеру FDI")
    status=page.locator("#services [role=status]")
    positions=centres("mobile" if mobile else "desktop")
    assert len(positions)==32
    for fdi,(x,y,z) in sorted(positions.items()):
        upper=fdi<30
        right=fdi//10 in (1,4)
        assert (y>0)==upper and (x<0)==right
        view.select_option("upper" if upper else "lower")
        canvas.scroll_into_view_if_needed()
        box=canvas.bounding_box()
        w,h=box["width"],box["height"]
        scale=100*min(w/9.9,h/9.8)
        px=box["x"]+w/2+x*scale
        py=box["y"]+h/2+z*scale*(-1 if upper else 1)
        if mobile:
            page.touchscreen.tap(px,py)
        else:
            previous=choice.input_value()
            page.mouse.move(px,py)
            expect(page.get_by_text(f"FDI {fdi} ·",exact=False).first).to_be_visible()
            assert choice.input_value()==previous
            page.mouse.click(px,py)
        expect(choice).to_have_value(str(fdi))
        expect(status).to_contain_text(f"FDI {fdi} ·")
        expect(status).to_contain_text("Верхняя" if upper else "Нижняя")
        expect(status).to_contain_text("справа" if right else "слева")
    for fdi in sorted(positions):
        choice.select_option(str(fdi))
        expect(status).to_contain_text(f"FDI {fdi} ·")
    page.get_by_role("button",name="Отдельно ↗").click()
    expect(page.get_by_label("Отдельный зуб по номеру FDI")).to_be_visible(timeout=15000)
    expect(page.get_by_label("Отдельный зуб по номеру FDI")).to_have_value("48")
    assert not errors,errors
    print("touch" if mobile else "mouse", "32 hits, cards, list and isolation OK",flush=True)
    page.close()


if __name__=="__main__":
    with sync_playwright() as p:
        for mobile in [False,True]:
            browser=p.chromium.launch(channel="chromium",args=["--disable-webgl"] if mobile else [])
            check(browser,mobile)
            browser.close()
