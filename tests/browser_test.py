"""Optional UI integration tests: Python + Playwright + Chromium. No runtime dependency."""
from pathlib import Path
import json, tempfile, os
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
checks=[]
def check(name,condition):
 assert condition,name
 checks.append(name)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('BROWSER_EXECUTABLE') or None,headless=True,args=['--no-sandbox'])
 page=browser.new_page(viewport={"width":1440,"height":1100},accept_downloads=True,locale="en-GB")
 errors=[]; requests=[]
 page.on('pageerror',lambda err:errors.append(str(err)))
 page.on('request',lambda r:requests.append(r.url) if r.url.startswith(('http://','https://')) else None)
 page.goto((ROOT/'dist/Entra_Device_Reconciler.html').as_uri())
 check('English document',page.locator('html').get_attribute('lang')=='en')
 check('Company logo loaded',page.locator('.brand img').evaluate('(img)=>img.complete && img.naturalWidth>800'))
 check('Promotional copy removed',page.locator('.subtitle').count()==0 and page.locator('#empty').inner_text()=='')
 page.locator('#demo').click()
 page.locator('#results').wait_for(state='visible')
 check('Demo metrics show 21 objects',page.locator('#metrics strong').first.inner_text()=='21')
 check('All demo rows rendered',page.locator('#rows tr').count()==21)
 page.locator('#search').fill('PAR-LT-002')
 check('Search works',page.locator('#rows tr').count()==2)
 page.locator('#rows .detail-btn').first.click()
 check('Details show exact evidence',page.locator('#detail').is_visible() and 'DEVICE_ID' in page.locator('#detail-body').inner_text())
 page.locator('#close-detail').click()
 page.locator('#search').fill('')
 page.locator('#status-filter').select_option('AMBIGUOUS')
 check('Ambiguity filter works',page.locator('#rows tr').count()==6)
 with page.expect_download() as download:
  page.locator('#export-csv').click()
 csv=Path(download.value.path()).read_text(encoding='utf-8-sig')
 check('Filtered CSV contains only ambiguous objects',csv.count('\n')==6 and 'AMBIGUOUS' in csv)
 with page.expect_download() as download:
  page.locator('#export-json').click()
 data=json.loads(Path(download.value.path()).read_text())
 check('Full JSON ignores display filter',len(data['records'])==21)
 with page.expect_download() as download:
  page.locator('#export-html').click()
 html=Path(download.value.path()).read_text()
 check('HTML report export complete and script-free','<script' not in html and '21' in html and 'lang="en"' in html and 'data:image/png;base64,' in html)
 page.locator('#status-filter').select_option('')
 if os.environ.get('EDR_SCREENSHOT'):
  page.evaluate('window.scrollTo(0,0)')
  page.screenshot(path=os.environ['EDR_SCREENSHOT'],full_page=True)
 page.set_viewport_size({'width':390,'height':844})
 check('Mobile has no page-level horizontal overflow',page.evaluate('document.documentElement.scrollWidth <= window.innerWidth'))
 page.set_viewport_size({'width':1440,'height':1100})
 page.locator('#recent').fill('100')
 page.locator('#stale').click()
 check('Settings invalidate previous report',not page.locator('#results').is_visible())
 page.locator('#analyze').click()
 expect(page.locator('#message')).to_contain_text('Invalid thresholds')
 check('Invalid thresholds produce error','Invalid thresholds' in page.locator('#message').inner_text())
 page.locator('#reset').click()
 with tempfile.TemporaryDirectory() as d:
  f=Path(d)/'custom.csv'
  f.write_text('customId;host;cloudId;date\n00000000-0000-4000-8000-000000000001;<img src=x onerror=alert(1)>;00000000-0000-4000-8000-000000000002;2026-12-10T00:00:00Z\n',encoding='utf-8-sig')
  page.locator('input[type=file]').nth(0).set_input_files(str(f))
  page.get_by_label('Microsoft Entra ID — Object ID (required)').select_option('customId')
  page.get_by_label('Microsoft Entra ID — Name',exact=True).select_option('host')
  page.get_by_label('Microsoft Entra ID — Entra Device ID').select_option('cloudId')
  page.get_by_label('Microsoft Entra ID — Last activity').select_option('date')
  page.locator('#recent').fill('30')
  page.locator('#analyze').click()
  page.locator('#results').wait_for(state='visible')
  check('Custom CSV mapping works',page.locator('#metrics strong').first.inner_text()=='1')
  check('HTML injection remains text',page.locator('#rows img').count()==0 and '<img src=x' in page.locator('#rows').inner_text())
  page.locator('#rows .detail-btn').click()
  check('Details also resist HTML injection',page.locator('#detail img').count()==0)
  page.locator('#close-detail').click()
  page.locator('#reset').click()
  f.write_bytes(('id,displayName\r\n00000000-0000-4000-8000-000000000001,PC-École\r\n').encode('utf-16'))
  page.locator('input[type=file]').nth(0).set_input_files(str(f))
  page.locator('#analyze').click()
  page.locator('#results').wait_for(state='visible')
  check('UTF-16 CSV import works','PC-École' in page.locator('#rows').inner_text())
 page.locator('#reset').click()
 with tempfile.TemporaryDirectory() as d:
  f=Path(d)/'large.csv'
  rows=['id,displayName']+[f'00000000-0000-4000-8000-{i:012d},PC-{i}' for i in range(1,121)]
  f.write_text('\n'.join(rows),encoding='utf-8')
  page.locator('input[type=file]').nth(0).set_input_files(str(f))
  page.locator('#analyze').click()
  page.locator('#results').wait_for(state='visible')
  check('Pagination first page bounded to 50 rows',page.locator('#rows tr').count()==50 and page.locator('#page').inner_text()=='1 / 3')
  page.locator('#next').click()
  page.locator('#next').click()
  check('Pagination last page shows remaining 20',page.locator('#rows tr').count()==20 and page.locator('#next').is_disabled())
  page.locator('#search').fill('PC-119')
  check('Search resets pagination',page.locator('#rows tr').count()==1 and page.locator('#page').inner_text()=='1 / 1')
 check('No external network requests',len(requests)==0)
 check('No JavaScript errors',len(errors)==0)
 browser.close()
print(json.dumps({'passed':len(checks),'checks':checks,'errors':errors,'externalRequests':requests},ensure_ascii=False,indent=2))
