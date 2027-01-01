"""Run with Playwright and local Next dev server. No patient data or images."""
import os
from playwright.sync_api import sync_playwright

URL = os.environ.get("DENTAL_URL", "http://127.0.0.1:3000")
MEASURE = """
async () => {
  const wait = () => new Promise(requestAnimationFrame);
  const start = performance.now();
  const button = [...document.querySelectorAll('#services button')].find(b=>b.textContent==='3D');
  button.click();
  let canvas;
  do {
    await wait();
    canvas=document.querySelector('#services canvas');
    if(performance.now()-start>20000) throw Error('3D timeout');
  } while (!canvas || !canvas.checkVisibility({visibilityProperty:true}));
  await wait();
  const ready = performance.now()-start;
  const assets=performance.getEntriesByType('resource').filter(r=>r.startTime>=start);
  const js=assets.filter(r=>r.name.split('?')[0].endsWith('.js'));
  const model=assets.filter(r=>r.name.endsWith('.glb'));
  if(model.length!==1) throw Error('Expected one GLB');
  const gl=canvas.getContext('webgl2');
  const ext=gl?.getExtension('WEBGL_debug_renderer_info');
  const renderer=gl ? (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL2') : 'Canvas2D';
  const bounds = canvas.getBoundingClientRect();
  const context = gl || canvas.getContext("2d");
  const method = gl ? "drawElements" : "putImageData";
  const render = context[method].bind(context);
  let draws = 0;
  context[method] = (...args) => { draws++; return render(...args); };
  const send=(type,x)=>canvas.dispatchEvent(new PointerEvent(type,{
    clientX:bounds.left+bounds.width/2+x,clientY:bounds.top+bounds.height/2,
    pointerId:1,isPrimary:true,button:0,buttons:type==='pointerup'?0:1
  }));
  send('pointerdown',0);
  let frames=0, rendered=0;
  const t0=performance.now();
  do{
    const before = draws;
    send('pointermove',80*Math.sin(++frames*.12));
    await wait();
    if(draws>before) rendered++;
  }while(performance.now()-t0<3000);
  const fps=1000*rendered/(performance.now()-t0);
  if(rendered<1)throw Error('Drag did not render');
  send('pointerup',0);
  return {renderer,model:model[0].name,canvas:[canvas.width,canvas.height],
    jsBytes:js.reduce((s,r)=>s+r.encodedBodySize,0),readyMs:Math.round(ready),fps:+fps.toFixed(1)};
}
"""


def run(browser, width):
    page = browser.new_page(viewport={"width":width,"height":900})
    page.route("**/*",lambda r:r.abort() if r.request.resource_type=="image" else r.continue_())
    errors = []
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(URL,wait_until="domcontentloaded")
    button = page.get_by_role("button",name="3D",exact=True)
    button.scroll_into_view_if_needed()
    page.wait_for_timeout(1200)
    if page.evaluate("performance.getEntriesByType('resource').some(r=>r.name.endsWith('.glb'))"):
        raise RuntimeError("Model loaded before request")
    data = page.evaluate(MEASURE)
    expected = "arches-mobile.glb" if width<=760 else "arches-desktop.glb"
    if data["model"] != URL.rstrip("/")+"/models/original/"+expected:
        raise RuntimeError(data["model"])
    if errors:
        raise RuntimeError(errors)
    print(width,data,flush=True)
    page.close()


if __name__=="__main__":
    with sync_playwright() as p:
        for args,widths in [(["--enable-unsafe-swiftshader"],[1280,390]),(["--disable-webgl"],[390])]:
            browser=p.chromium.launch(channel="chromium",args=args)
            print("Chromium",browser.version,flush=True)
            for width in widths:
                run(browser,width)
            browser.close()
