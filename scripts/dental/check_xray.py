"""Check the illustrative overlay against the same camera and pose, locally."""
import os
from io import BytesIO
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright,expect


def check(browser,mobile):
    page=browser.new_page(viewport={"width":360 if mobile else 1280,"height":900},
                          has_touch=mobile,reduced_motion="reduce")
    page.route("**/*",lambda r:r.abort() if r.request.resource_type=="image" else r.continue_())
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.goto(os.environ.get("DENTAL_URL","http://127.0.0.1:3000"),wait_until="domcontentloaded")
    page.wait_for_timeout(1200)
    page.set_default_timeout(12000)
    section=page.locator("#services")
    canvas=section.locator("canvas").first
    film=section.locator("[data-view]")
    slider=section.get_by_role("slider",name="Раскрытие челюсти")
    choice=section.get_by_label("Выберите зуб по номеру FDI")

    def click(label):
        section.get_by_role("button",name=label,exact=True).click()

    def frame():
        page.wait_for_timeout(200)
        canvas.scroll_into_view_if_needed()
        b=canvas.bounding_box()
        # Compare the scene inside the canvas, excluding neighbouring control outlines.
        return page.screenshot(clip={"x":b["x"]+8,"y":b["y"]+8,
                                     "width":b["width"]-16,"height":b["height"]-16})

    click("3D")
    canvas.wait_for(timeout=30000)
    click("Корни")
    choice.select_option("36")
    slider.press("End")
    click("Повернуть влево")
    before=frame()
    click("Рентген")
    expect(film).to_have_attribute("data-view","full")
    expect(film).to_contain_text("Имитация рентгеновского вида")
    full=frame()
    assert full!=before
    bbox=canvas.bounding_box()
    overlay=film.bounding_box()
    assert all(abs(bbox[k]-overlay[k])<1 for k in bbox),(bbox,overlay)
    assert film.locator("canvas").evaluate("""c=>{
      const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let lit=0,selected=0;
      for(let i=0;i<data.length;i+=4){
        if(data[i+1]>60)lit++;
        if(data[i+1]-data[i]>55)selected++;
      }
      return lit>500&&selected>100;
    }""")
    click("Сравнить")
    split=frame()
    assert split not in (before,full)
    handle=section.get_by_label("Переместить разделитель стрелками")
    handle.press("ArrowRight")
    assert frame()!=split
    handle.press("Home")
    handle.scroll_into_view_if_needed()
    b=handle.bounding_box()
    sx,sy=b["x"]+b["width"]/2,b["y"]+b["height"]/2
    if mobile:
        cdp=page.context.new_cdp_session(page)
        for event,dx in [("touchStart",0),("touchMove",55),("touchEnd",None)]:
            pts=[] if dx is None else [{"x":sx+dx,"y":sy}]
            cdp.send("Input.dispatchTouchEvent",{"type":event,"touchPoints":pts})
    else:
        page.mouse.move(sx,sy)
        page.mouse.down()
        page.mouse.move(sx+55,sy,steps=4)
        page.mouse.up()
    page.wait_for_timeout(150)
    assert float(film.get_attribute("data-x"))>58
    click("Лупа")
    assert frame() not in (before,full,split)
    x=bbox["x"]+bbox["width"]*.28
    y=bbox["y"]+bbox["height"]*.4
    (page.touchscreen.tap if mobile else page.mouse.move)(x,y)
    page.wait_for_timeout(200)
    assert abs(float(film.get_attribute("data-x"))-28)<2
    click("Назад")
    # WebGL edge antialiasing can round individual channels differently.
    diff=ImageChops.difference(Image.open(BytesIO(before)),Image.open(BytesIO(frame())))
    assert all(hi<=2 for lo,hi in diff.getextrema()),diff.getbbox()
    expect(choice).to_have_value("36")
    expect(slider).to_have_value("100")
    expect(section.get_by_role("button",name="Корни",exact=True)).to_have_attribute("aria-pressed","true")
    click("Рентген")
    click("Сброс")
    assert film.count()==0
    section.get_by_label("Ракурс челюсти").select_option("front")
    gum=frame()
    click("Рентген")
    b=canvas.bounding_box()
    (page.touchscreen.tap if mobile else page.mouse.click)(
        b["x"]+b["width"]/2-b["height"]*.045,b["y"]+b["height"]*.34)
    expect(choice).to_have_value("11")
    click("Сброс")
    section.get_by_label("Ракурс челюсти").select_option("front")
    assert frame()==gum
    assert not errors,errors
    print("mobile" if mobile else "desktop","xray, split, lens, restore OK",flush=True)
    page.close()


if __name__=="__main__":
    with sync_playwright() as p:
        for mobile in [False,True]:
            browser=p.chromium.launch(channel="chromium",args=["--disable-webgl"] if mobile else [])
            check(browser,mobile)
            browser.close()
