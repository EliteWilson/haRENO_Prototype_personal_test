"""Dev tracking regression tests. Meta SDK is mocked/blocked, never sent real events."""
from pathlib import Path
import os,tempfile
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[2]
BASE='http://127.0.0.1:5500/'
DEV=BASE+'CodexArea/Dev/_test_index.html'
SOURCE=(Path(__file__).parent/'meta-config.js').read_text(encoding='utf-8')
BASE_SOURCE=(Path(__file__).parent/'meta-base.js').read_text(encoding='utf-8')

with tempfile.TemporaryDirectory(dir=ROOT,prefix='meta-once-check-') as tmp:
 os.environ['TEMP']=tmp;os.environ['TMP']=tmp
 with sync_playwright() as pw:
  browser=pw.chromium.launch_persistent_context(str(Path(tmp)/'profile'),channel='msedge',headless=True)
  try:
   browser.add_init_script('window.WebSocket=class {send(){} close(){}}')
   mode={'scope':'session','sdk':'mock','history_guard':True}
   errors=[];sdk_requests=[]
   def routing(route):
    u=route.request.url
    if u.endswith('/Meta_Tag/meta-config.js'):
     route.fulfill(content_type='application/javascript',body=SOURCE.replace('oncePer: "session"','oncePer: "'+mode['scope']+'"'))
    elif u.endswith('/Meta_Tag/meta-base.js') and not mode['history_guard']:
     route.fulfill(content_type='application/javascript',body=BASE_SOURCE.replace('window.fbq.disablePushState = true;',''))
    elif u.startswith(BASE):route.continue_()
    elif u=='https://connect.facebook.net/en_US/fbevents.js':
     sdk_requests.append(u)
     if mode['sdk']=='blocked':route.abort()
     else:route.fulfill(content_type='application/javascript',body='''
       window.__sdkCalls=[];
       window.__sdkHistoryDisabledAtBoot=fbq.disablePushState===true;
       fbq.callMethod=function(){__sdkCalls.push(Array.from(arguments))};
       fbq.queue.splice(0).forEach(a=>fbq.callMethod.apply(fbq,a));
       // Model Meta's documented automatic history PageViews independently
       // from autoConfig and the site's own HaMeta.history records.
       if(!__sdkHistoryDisabledAtBoot){
         for(const name of ['pushState','replaceState']){
           const original=history[name].bind(history);
           history[name]=function(...args){
             const result=original(...args);
             fbq.callMethod('trackSingle','1656035829601146','PageView',{auto_history:true});
             return result;
           };
         }
       }
     ''')
    else:route.abort()
   browser.route('**/*',routing)
   def ready(page):
    page.wait_for_selector('body[data-ready="true"]')
   def fresh(route='home',dry=True,extra=''):
    p=browser.new_page();p.emulate_media(reduced_motion='reduce')
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(DEV+('?metaDryRun=true' if dry else '?metaDebug=true')+('&'+extra if extra else '')+'#'+route,wait_until='domcontentloaded');ready(p)
    return p
   def trap(page):
    page.evaluate('''()=>{window.__navigation=[];document.addEventListener('click',e=>{const a=e.target.closest('a[href^="https:"]');if(a){__navigation.push({id:a.dataset.metaLinkId,prevented:e.defaultPrevented,last:HaMeta.history.at(-1)});e.preventDefault();}})}''')
   def click(page,ident):page.locator('[data-meta-link-id="'+ident+'"]').evaluate('a=>a.click()')
   def go(page,target):
    page.locator('.desktop-nav [data-go="'+target+'"]').evaluate('a=>a.click()')
    page.wait_for_function('expected=>document.body.dataset.page===expected',arg='home' if target in ['home','about'] else 'product')
   def count(page,name):return page.evaluate('name=>HaMeta.history.filter(r=>r.event_name===name).length',name)

   p=fresh();trap(p)
   assert count(p,'PageView')==1
   assert p.evaluate('HaMeta.history[0].parameters.page_name')=='hp'
   go(p,'products');assert count(p,'PageView')==2
   for name in ['faq','channels','home','products','products']:go(p,name)
   p.evaluate('window.dispatchEvent(new Event("ha:route"));window.dispatchEvent(new Event("ha:route"))')
   assert count(p,'PageView')==2
   rules=p.evaluate('HaMetaEvents.links')
   assert len(rules)==20 and len({r['id'] for r in rules})==20
   assert p.evaluate('HaMetaEvents.links.every(r=>document.querySelectorAll(r.selector).length===1)')
   for rule in [r for r in rules if r['event'] and r['channel'] != 'poya']:
    for _ in range(3):click(p,rule['id'])
    last=p.evaluate('HaMeta.history.at(-1)')
    assert last['parameters']['button_id']==rule['id']
    assert last['parameters']['content_name']==rule['channel']
   assert count(p,'InitiateCheckout')==15
   for ident in ['hp_jpselections','product_soft_jpselections','product_classic_jpselections','faq_jpselections','footer_jpselections']:click(p,ident)
   assert count(p,'InitiateCheckout')==15
   p.evaluate('''()=>document.querySelector('[data-meta-link-id="product_soft_momo"]').dispatchEvent(new MouseEvent('auxclick',{bubbles:true,button:1}))''')
   p.locator('[data-meta-link-id="product_soft_momo"]').focus();p.keyboard.press('Enter')
   assert count(p,'InitiateCheckout')==15
   assert p.evaluate('__navigation.every(r=>!r.prevented)')
   for script in ['meta-base.js','meta-events.js']:p.add_script_tag(url=BASE+'CodexArea/Dev/Meta_Tag/'+script)
   assert count(p,'PageView')==2 and count(p,'InitiateCheckout')==15
   p.reload(wait_until='domcontentloaded');ready(p);trap(p)
   click(p,'product_soft_momo');assert p.evaluate('HaMeta.history.length')==0
   p.evaluate('HaMeta.resetOnce()');p.reload(wait_until='domcontentloaded');ready(p)
   assert count(p,'PageView')==1
   assert p.evaluate('HaMeta.history[0].parameters.page_name')=='product'
   p.close()
   print('PASS session: HP/product PageView each once; all 15 buttons deduplicated; reload, repeated route, scripts, keyboard/middle click; navigation preserved.',flush=True)

   p=fresh('faq');assert count(p,'PageView')==1
   assert p.evaluate('HaMeta.history[0].parameters.page_name')=='product'
   go(p,'products');go(p,'home');go(p,'products');assert count(p,'PageView')==1
   p.close()
   print('PASS direct product/FAQ entry: only one product PageView.',flush=True)

   mode['scope']='page'
   p=fresh();trap(p);go(p,'products');click(p,'product_soft_momo');click(p,'product_soft_momo')
   assert count(p,'PageView')==2 and count(p,'InitiateCheckout')==1
   p.reload(wait_until='domcontentloaded');ready(p);trap(p);click(p,'product_soft_momo')
   assert count(p,'PageView')==1 and count(p,'InitiateCheckout')==1
   p.close();mode['scope']='session'
   print('PASS page scope: no duplicates within document, reload permits fresh events.',flush=True)

   p=fresh();trap(p)
   a=p.locator('[data-meta-link-id="hp_momo"]');original=a.get_attribute('href')
   a.evaluate('a=>a.href="https://example.com/"');click(p,'hp_momo');assert count(p,'InitiateCheckout')==0
   a.evaluate('(a,href)=>a.href=href',original);click(p,'hp_momo');assert count(p,'InitiateCheckout')==1
   p.goto(DEV+'?metaDebug=true#home',wait_until='domcontentloaded');ready(p);trap(p)
   p.wait_for_function('HaMeta.diagnostics().sdk_state==="ready"')
   assert count(p,'PageView')==1
   calls=p.evaluate('__sdkCalls')
   assert calls[0]==['set','autoConfig',False,'1656035829601146'],calls
   assert calls[1]==['init','1656035829601146'],calls
   assert calls[2]==['trackSingle','1656035829601146','PageView',{'page_name':'hp'}],calls
   assert p.evaluate('__sdkHistoryDisabledAtBoot')
   assert p.evaluate('HaMeta.diagnostics().sdk_history_tracking_disabled')
   go(p,'products');click(p,'product_soft_momo');click(p,'product_soft_momo')
   assert count(p,'PageView')==2 and count(p,'InitiateCheckout')==1
   assert p.evaluate('__sdkCalls.filter(c=>c[0]==="trackSingle"&&c[2]==="InitiateCheckout").length')==1
   assert p.evaluate('__navigation.at(-1).last.parameters.button_id')=='product_soft_momo'
   assert p.evaluate('HaMeta.history.at(-1).status')=='sdk-called'
   p.close()
   print('PASS SDK mock: autoConfig disabled before init; trackSingle targets expected Pixel; dry/live state isolated; valid-host guard.',flush=True)

   # Reproduce the v10 gap: manual history is deduplicated, but SDK history is not.
   mode['history_guard']=False
   p=fresh(dry=False);p.wait_for_function('HaMeta.diagnostics().sdk_state==="ready"')
   go(p,'products');go(p,'channels')
   assert count(p,'PageView')==2
   assert p.evaluate('__sdkCalls.filter(c=>c[2]==="PageView").length')==4
   p.close();mode['history_guard']=True
   p=fresh(dry=False);p.wait_for_function('HaMeta.diagnostics().sdk_state==="ready"')
   for _ in range(10):
    for target in ['products','faq','channels','home']:go(p,target)
   p.evaluate('history.replaceState(null,"",location.pathname+location.search+"#home")')
   p.evaluate('history.pushState(null,"",location.pathname+location.search+"#products")')
   p.evaluate('window.dispatchEvent(new Event("popstate"));window.dispatchEvent(new Event("hashchange"))')
   assert count(p,'PageView')==2
   assert p.evaluate('__sdkCalls.filter(c=>c[2]==="PageView").length')==2
   assert p.evaluate('__sdkCalls.filter(c=>c[2]==="PageView").map(c=>c[3].page_name)')==['hp','product']
   p.close()
   print('PASS history regression: reproduced extra SDK PageViews without guard; with guard, 40 route switches plus pushState/replaceState/popstate/hashchange produce only HP/product once.',flush=True)

   mode['sdk']='blocked';p=fresh('products',dry=False)
   p.wait_for_function('HaMeta.diagnostics().sdk_state==="load-error"')
   trap(p);click(p,'product_soft_shopee');click(p,'product_soft_shopee')
   assert count(p,'InitiateCheckout')==1
   assert p.evaluate('HaMeta.history.at(-1).delivery')=='unverified'
   p.close();sdk_requests.clear()
   p=fresh();assert not sdk_requests
   assert p.evaluate('HaMeta.diagnostics().sdk_state')=='disabled-dry-run'
   p.close()
   print('PASS blocked SDK diagnostics and dry-run zero SDK requests.',flush=True)

   p=browser.new_page();p.emulate_media(reduced_motion='reduce')
   p.add_init_script('Storage.prototype.getItem=function(){throw Error("denied")};Storage.prototype.setItem=function(){throw Error("denied")}')
   p.goto(DEV+'?metaDryRun=true#products',wait_until='domcontentloaded');ready(p);trap(p)
   click(p,'product_soft_momo');click(p,'product_soft_momo')
   assert count(p,'InitiateCheckout')==1
   assert p.evaluate('HaMeta.diagnostics().once_scope')=='page'
   p.close()

   # Console is opt-in by key presence; logging must not affect SDK calls.
   browser.add_init_script(r'''
     window.__tagLogs=[];
     for(const method of ['info','warn','error','trace']){
       const original=console[method].bind(console);
       console[method]=(...args)=>{
         if(typeof args[0]==='string' && /^\[(Meta|HaMeta)\]/.test(args[0]))
           __tagLogs.push({method,args});
         original(...args);
       };
     }
   ''')
   mode['sdk']='mock'
   for extra,enabled,dry in [('',False,False),('abTest',True,False),('abTest=false',True,False),('abtest',False,False),('other=abTest',False,False),('abTest',True,True)]:
    p=fresh(dry=dry,extra=extra);trap(p)
    if not dry:p.wait_for_function('HaMeta.diagnostics().sdk_state==="ready"')
    go(p,'products');click(p,'product_soft_momo');click(p,'product_soft_momo')
    assert count(p,'PageView')==2 and count(p,'InitiateCheckout')==1
    logs=p.evaluate('__tagLogs')
    assert p.evaluate('HaMeta.diagnostics().show_console')==enabled
    if not enabled:assert logs==[],logs
    else:
     assert len(logs)==4,logs
     assert all(log['method']!='trace' for log in logs)
     events=[log for log in logs if len(log['args'])==2]
     assert len(events)==3
     assert [e['args'][1].get('page_name') for e in events[:2]]==['hp','product']
     assert events[2]['args'][1]['button_id']=='product_soft_momo'
     assert events[2]['args'][1]['content_name']=='momo'
     assert all(e['args'][1]['pixel_id']=='1656035829601146' for e in events)
     assert '未重送' in logs[-1]['args'][0]
     if dry:assert all('模擬觸發' in e['args'][0] for e in events)
    if not dry:assert p.evaluate('__sdkCalls.filter(c=>c[0]==="trackSingle").length')==3
    p.close()
   print('PASS abTest: absent/old metaDebug/similar key silent; bare abTest and abTest=false show only events/payload + duplicate-button note; no traces; tracking unchanged.',flush=True)
   assert not errors,errors
   print('PASS unavailable sessionStorage fallback; zero page errors. No real Meta events sent.',flush=True)
  finally:browser.close()
