import {test,expect} from '@playwright/test'

test('new island summary follows the draft and cancel preserves the active village',async({page})=>{
  await page.setViewportSize({width:390,height:844})
  await page.goto('/#play')
  await expect(page.locator('canvas')).toHaveAttribute('data-keeper','165,124',{timeout:15000})
  const click=(id:string)=>page.locator('#'+id).click()
  await click('save')
  await expect(page.locator('#toast')).toContainText('Memory A')
  await click('adventure-menu')
  await page.getByRole('radio',{name:'Classic Island'}).check()
  await page.getByRole('radio',{name:/Incremental Snapshot/}).check()
  await click('journey-options-title')
  await page.locator('#journey-island').selectOption('chaos')
  await expect(page.locator('#journey-current')).toContainText('Classic Island · Incremental Snapshot')
  await page.screenshot({path:'screenshots/expedition/setup.png'})
  await click('begin-sandbox')
  await expect(page.locator('#confirm-message')).toContainText('Classic Island · Incremental Snapshot · Island of Chaos')
  await click('cancel-action')
  await expect(page.locator('#journey-island')).toHaveValue('chaos')
  await click('journey-continue')
  await expect(page.locator('#map-name')).toHaveText('Blossom Harbor')
  await expect(page.locator('#strategy-label')).toHaveText('Adventure · Comparison')
  await expect(page.locator('#observatory')).toContainText('64 / 160')
})

test('keeper reveals the changed garden and festival plots in the village',async({page})=>{
  test.setTimeout(60000)
  await page.setViewportSize({width:1280,height:720})
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto('/')
  await page.getByRole('button',{name:'Story Mode',exact:true}).click()
  await page.locator('#story-begin').click()
  const panel=page.locator('#story-panel')
  for(let i=1;i<=7;i++){
    await expect(panel).toHaveAttribute('data-scene',new RegExp('^0'+i+'-'),{timeout:9000})
    await expect(panel).toHaveAttribute('data-phase','voice',{timeout:12000})
    if(i===5||i===7){
      await expect(page.locator('#story-evidence')).toContainText('4 plots changed')
      await page.waitForTimeout(6400)
      await page.screenshot({path:'screenshots/expedition/scene-'+i+'.png'})
    }
    await page.locator('#story-next').click()
  }
})

test('opening setup holds an active classroom demo without replacing it',async({page})=>{
  await page.goto('/#play')
  const click=(id:string)=>page.locator('#'+id).click()
  await click('adventure-menu')
  await click('run-demo')
  await click('confirm-action')
  await click('demo-pause')
  await click('adventure-menu')
  await page.getByRole('button',{name:'Back to demo'}).click()
  await expect(page.locator('#demo-pause')).toHaveText('Play demo')
  await expect(page.locator('#demo-state')).toHaveText('Save memory A')
})
