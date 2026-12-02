"""Local browser verification. All Meta SDK requests are blocked or mocked."""
from pathlib import Path
import os
import tempfile
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
url = "http://127.0.0.1:5500/CodexArea/Dev/Meta_Tag/test.html"

with tempfile.TemporaryDirectory(dir=root, prefix="meta-check-") as tmp:
    os.environ["TEMP"] = tmp
    os.environ["TMP"] = tmp
    with sync_playwright() as pw:
        browser = pw.chromium.launch_persistent_context(
            str(Path(tmp) / "profile"), channel="msedge", headless=True
        )
        try:
            browser.add_init_script("window.WebSocket=class {send(){} close(){}}")
            page = browser.pages[0]
            errors, external = [], []
            page.on("pageerror", lambda error: errors.append(str(error)))

            def dry_route(route):
                if route.request.url.startswith("http://127.0.0.1:5500/"):
                    route.continue_()
                else:
                    external.append(route.request.url)
                    route.abort()

            browser.route("**/*", dry_route)
            page.goto(url)
            page.wait_for_selector('body[data-test-ready="true"]')
            audit = page.evaluate('JSON.parse(document.querySelector("#audit").textContent)')
            assert len(audit) == 20 and all(row["matches"] == 1 for row in audit), audit
            assert sum(row["clickable"] for row in audit) == 15, audit
            assert page.evaluate("HaMeta.history.length") == 1
            ids = page.evaluate("HaMetaConfig.links.filter(r=>r.event).map(r=>r.id)")
            for ident in ids:
                page.locator(f'[data-meta-link-id="{ident}"]').evaluate("a=>a.click()")
            records = page.evaluate("HaMeta.history")
            assert len(records) == 11, records
            assert {r["parameters"].get("button_id") for r in records[1:]} == set(ids)
            assert all(r["status"] == "dry-run" for r in records)
            for ident in ["faq_japan", "footer_japan"]:
                page.locator(f'[data-meta-link-id="{ident}"]').evaluate("a=>a.click()")
            assert page.evaluate("HaMeta.history.length") == 11
            page.evaluate('''()=>{
                const a=document.querySelector('[data-meta-link-id="hp_momo"]');
                a.href='https://example.com/';a.click();
            }''')
            assert page.evaluate("HaMeta.history.length") == 11
            page.evaluate('''()=>{
                document.querySelector('[data-meta-link-id="hp_shopee"]')
                  .dispatchEvent(new MouseEvent('auxclick',{bubbles:true,button:1}));
            }''')
            assert page.evaluate("HaMeta.history.length") == 12
            for script in ["meta-base.js", "meta-events.js"]:
                page.add_script_tag(url=url.replace("test.html", script))
            assert page.evaluate("HaMeta.history.length") == 12
            assert not external, external
            print("PASS dry-run: 20 placements, 15 links, 10 checkout payloads; exclusions, middle click, duplicate guard, zero Meta requests.")
            browser.unroute("**/*", dry_route)

            def mock_route(route):
                if route.request.url.startswith("http://127.0.0.1:5500/"):
                    route.continue_()
                elif route.request.url == "https://connect.facebook.net/en_US/fbevents.js":
                    route.fulfill(content_type="application/javascript", body="""
                        window.__sdkCalls=[];
                        fbq.callMethod=function(){__sdkCalls.push(Array.from(arguments))};
                        fbq.queue.splice(0).forEach(a=>fbq.callMethod.apply(fbq,a));
                    """)
                else:
                    route.abort()

            browser.route("**/*", mock_route)
            page.goto(url + "?metaLive=true")
            page.wait_for_selector('body[data-test-ready="true"]')
            page.wait_for_function("window.__sdkCalls && __sdkCalls.length===2")
            page.evaluate('''()=>{
                document.addEventListener('click',e=>{
                    if(e.target.closest('a')){
                        window.__beforeNavigation=HaMeta.history.at(-1);
                        e.preventDefault();
                    }
                });
                document.querySelector('[data-meta-link-id="product_soft_momo"]').click();
            }''')
            calls = page.evaluate("__sdkCalls")
            assert calls[0] == ["init", "348512552851895"], calls
            assert calls[1][0:2] == ["track", "PageView"], calls
            assert calls[2][0:2] == ["track", "InitiateCheckout"], calls
            assert calls[2][2]["button_id"] == "product_soft_momo", calls
            assert page.evaluate("__beforeNavigation.event_name") == "InitiateCheckout"
            assert not errors, errors
            print("PASS SDK mock: expected Pixel ID, PageView and checkout order; tracking before navigation; zero page errors. No real Meta events sent.")

            # Test the actual asynchronous Dev entry, not only the stripped showcase.
            page.emulate_media(reduced_motion="reduce")
            dev_url = "http://127.0.0.1:5500/CodexArea/Dev/_test_index.html"
            page.goto(dev_url + "#products")
            page.wait_for_selector('body[data-ready="true"]')
            page.wait_for_function("HaMeta.diagnostics().sdk_state==='ready'")
            audit = page.evaluate('''()=>HaMetaConfig.links.map(r=>({
                id:r.id, event:r.event, channel:r.channel,
                matches:document.querySelectorAll(r.selector).length
            }))''')
            assert len(audit) == 20 and all(r["matches"] == 1 for r in audit), audit
            page.evaluate('''()=>{
                window.__atNavigation=[];
                document.addEventListener('click',e=>{
                    if(e.target.closest('a[href^="https:"]')){
                        __atNavigation.push(HaMeta.history.at(-1)); e.preventDefault();
                    }
                });
            }''')
            for rule in [r for r in audit if r["event"]]:
                page.locator(f'[data-meta-link-id="{rule["id"]}"]').evaluate("a=>a.click()")
                record = page.evaluate("HaMeta.history.at(-1)")
                assert record["status"] == "sdk-called", record
                assert record["delivery"] == "unverified", record
                assert record["parameters"]["button_id"] == rule["id"], record
                assert record["parameters"]["content_name"] == rule["channel"], record
                assert page.evaluate("__atNavigation.at(-1).parameters.button_id") == rule["id"]
            assert page.evaluate("HaMeta.history.length") == 11
            # Real trusted keyboard activation uses the same click handler once.
            page.locator('[data-meta-link-id="product_soft_momo"]').focus()
            page.keyboard.press("Enter")
            assert page.evaluate("HaMeta.history.length") == 12
            assert page.evaluate("HaMeta.history.at(-1).parameters.button_id") == "product_soft_momo"
            assert not errors, errors
            print("PASS Dev entry: async templates, all 10 checkout IDs, one PageView, SDK-ready diagnostics, trusted Enter activation, and call-before-navigation.")

            browser.unroute("**/*", mock_route)
            sdk_attempts = []

            def blocked_route(route):
                if route.request.url.startswith("http://127.0.0.1:5500/"):
                    route.continue_()
                else:
                    sdk_attempts.append(route.request.url)
                    route.abort()

            browser.route("**/*", blocked_route)
            # A unique query forces a document load; same-fragment goto may not.
            page.goto(dev_url + "?sdkBlockedTest=true#products")
            page.wait_for_selector('body[data-ready="true"]')
            page.wait_for_function("HaMeta.diagnostics().sdk_state==='load-error'")
            page.evaluate('''()=>{
                document.addEventListener('click',e=>{
                    if(e.target.closest('a[href^="https:"]'))e.preventDefault();
                });
                document.querySelector('[data-meta-link-id="product_soft_shopee"]').click();
            }''')
            assert page.evaluate("HaMeta.history.at(-1).sdk_state") == "load-error"
            assert page.evaluate("HaMeta.history.at(-1).delivery") == "unverified"
            sdk_attempts.clear()
            page.goto(dev_url + "?metaDryRun=true#products")
            page.wait_for_selector('body[data-ready="true"]')
            assert page.evaluate("HaMeta.diagnostics().sdk_state") == "disabled-dry-run"
            assert not sdk_attempts, sdk_attempts
            assert not errors, errors
            print("PASS Dev failure modes: SDK-blocked state visible; dry-run makes no Meta requests; no duplicate events or page errors.")
        finally:
            browser.close()
