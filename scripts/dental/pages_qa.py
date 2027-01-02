"""Build a disposable Pages preview with local GLBs only and measure rotation."""
import os,subprocess,sys,shutil,tempfile,threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer

base=Path(__file__).resolve().parents[2]
(base/'.preview').mkdir(exist_ok=True)
class Static(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

with tempfile.TemporaryDirectory(dir=base/'.preview') as tmp:
    project=Path(tmp)/'qa'
    project.mkdir()
    for name in ['package.json','next.config.ts','tsconfig.json']:
        shutil.copy(base/'apps/web'/name,project/name)
    shutil.copytree(base/'apps/web/app',project/'app')
    shutil.copytree(base/'apps/web/public/models/original',project/'public/models/original')
    env=dict(os.environ,PAGES_BUILD='true',NEXT_PUBLIC_JAW_PREVIEW='on')
    subprocess.run(['node',str(base/'node_modules/next/dist/bin/next'),'build','--webpack'],cwd=project,env=env,check=True)
    shutil.copytree(project/'out',Path(tmp)/'EstheticDental')
    os.chdir(tmp)
    try:
        with ThreadingHTTPServer(('127.0.0.1',0),Static) as srv:
            threading.Thread(target=srv.serve_forever,daemon=True).start()
            env['DENTAL_URL']=f'http://127.0.0.1:{srv.server_port}/EstheticDental/'
            try:
                for script in ('benchmark.py','check_selection.py','check_services.py','check_opening.py','check_section.py','check_xray.py','check_caries.py'):
                    subprocess.run([sys.executable,'-X','utf8',str(base/'scripts/dental'/script)],env=env,check=True)
            finally:
                srv.shutdown()
    finally:
        os.chdir(base)
