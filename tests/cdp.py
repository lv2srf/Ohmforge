"""Tiny Chrome DevTools client over --remote-debugging-pipe (no dependencies)."""
import os, json, subprocess, base64, time, select, tempfile, shutil
class Chrome:
    def __init__(s, size=(1440,860), args=(), headless=True):
        s.prof=tempfile.mkdtemp(prefix='ohm_test_')
        r1,w1=os.pipe(); r2,w2=os.pipe()
        def pre():
            a=os.dup(r1); b=os.dup(w2); 
            a2=os.dup2(a,3); os.dup2(b,4)
            os.set_inheritable(3,True); os.set_inheritable(4,True)
        # keep source fds clear of 3/4
        import fcntl
        r1n=fcntl.fcntl(r1,fcntl.F_DUPFD,20); w2n=fcntl.fcntl(w2,fcntl.F_DUPFD,20)
        os.close(r1); os.close(w2); r1,w2=r1n,w2n
        cmd=['google-chrome','--remote-debugging-pipe','--user-data-dir='+s.prof,'--no-first-run','--no-default-browser-check',
             f'--window-size={size[0]},{size[1]}','--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files']+list(args)
        if headless: cmd.insert(1,'--headless=new')
        s.p=subprocess.Popen(cmd+['about:blank'],preexec_fn=pre,close_fds=False,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        os.close(r1); os.close(w2); s.w=w1; s.r=r2; s.buf=b''; s.id=0; s.events=[]; s.logs=[]
        t=[x for x in s.cmd('Target.getTargets')['targetInfos'] if x['type']=='page'][0]
        s.sid=None; s.sid=s.cmd('Target.attachToTarget',targetId=t['targetId'],flatten=True)['sessionId']
        for d in('Page','Runtime','Log'): s.cmd(d+'.enable')
        s.cmd('Emulation.setDeviceMetricsOverride',width=size[0],height=size[1],deviceScaleFactor=1,mobile=False)
    def _read(s,timeout):
        end=time.time()+timeout
        while b'\0' not in s.buf:
            left=end-time.time()
            if left<=0 or not select.select([s.r],[],[],left)[0]: return None
            d=os.read(s.r,1<<20)
            if not d: raise EOFError('chrome closed')
            s.buf+=d
        m,s.buf=s.buf.split(b'\0',1); m=json.loads(m)
        if 'method' in m:
            s.events.append(m)
            if m['method']=='Runtime.exceptionThrown':
                d=m['params']['exceptionDetails']; s.logs.append('EXC '+d.get('exception',{}).get('description',d['text'])[:900])
            elif m['method']=='Runtime.consoleAPICalled' and m['params']['type'] in('error','warning'):
                s.logs.append('CON '+' '.join(str(a.get('value',a.get('description'))) for a in m['params']['args'])[:600])
            elif m['method']=='Log.entryAdded' and m['params']['entry']['level']=='error': s.logs.append('LOG '+m['params']['entry']['text'])
        return m
    def cmd(s,method,timeout=60,**params):
        s.id+=1; i=s.id; msg={'id':i,'method':method,'params':params}
        if getattr(s,'sid',None): msg['sessionId']=s.sid
        os.write(s.w,json.dumps(msg).encode()+b'\0')
        end=time.time()+timeout
        while time.time()<end:
            m=s._read(end-time.time())
            if m and m.get('id')==i:
                if 'error' in m: raise RuntimeError(method+': '+str(m['error']))
                return m['result']
        raise TimeoutError(method)
    def pump(s,sec):
        end=time.time()+sec
        while time.time()<end: s._read(max(0,end-time.time()))
    def goto(s,url,wait=1.5):
        s.cmd('Page.navigate',url=url); s.pump(wait)
    def js(s,expr,timeout=120):
        r=s.cmd('Runtime.evaluate',timeout=timeout,expression=expr,awaitPromise=True,returnByValue=True,userGesture=True)
        if 'exceptionDetails' in r: raise RuntimeError(r['exceptionDetails'].get('exception',{}).get('description',str(r['exceptionDetails']))[:1200])
        return r['result'].get('value')
    def shot(s,path):
        open(path,'wb').write(base64.b64decode(s.cmd('Page.captureScreenshot',format='png')['data']))
    def mouse(s,t,x,y,button='left',buttons=None,clicks=1,**k):
        s.cmd('Input.dispatchMouseEvent',type=t,x=x,y=y,button=button if t!='mouseMoved' or buttons else 'none',buttons=(1 if buttons is None and t=='mousePressed' else buttons or 0),clickCount=clicks if t!='mouseMoved' else 0,**k)
    def click(s,x,y,n=1):
        s.mouse('mouseMoved',x,y)
        for i in range(1,n+1): s.mouse('mousePressed',x,y,clicks=i); s.mouse('mouseReleased',x,y,clicks=i)
    def drag(s,x1,y1,x2,y2,steps=8):
        s.mouse('mouseMoved',x1,y1); s.mouse('mousePressed',x1,y1)
        for i in range(1,steps+1): s.mouse('mouseMoved',x1+(x2-x1)*i/steps,y1+(y2-y1)*i/steps,buttons=1)
        s.mouse('mouseReleased',x2,y2)
    def key(s,key,code=None,vk=0,mods=0,text=None):
        k=dict(key=key,code=code or key,windowsVirtualKeyCode=vk,modifiers=mods)
        if text: k['text']=text
        s.cmd('Input.dispatchKeyEvent',type='keyDown',**k); s.cmd('Input.dispatchKeyEvent',type='keyUp',**{a:b for a,b in k.items() if a!='text'})
    def close(s):
        try: s.cmd('Browser.close',timeout=5)
        except Exception: pass
        try: s.p.wait(5)
        except Exception: s.p.kill()
        shutil.rmtree(s.prof,ignore_errors=True)
