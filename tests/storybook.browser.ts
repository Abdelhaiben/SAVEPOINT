import {test,expect,type Page} from '@playwright/test'

const capture=async(page:Page,name:string)=>{
  const size=page.viewportSize()!
  await page.screenshot({path:'screenshots/deadline-overhaul/'+name+'-'+size.width+'x'+size.height+'.png'})
}

test('Keeper dialogue stays legible through rotation, pause and restart',async({page})=>{
  await page.setViewportSize({width:360,height:640})
  await page.goto('/')
  await page.locator('#title-story').click()
  await page.locator('#story-begin').click()
  await expect(page.locator('#story-panel')).toHaveAttribute('data-phase','voice')
  await page.locator('#story-pause').click()
  await expect(page.locator('.speaker')).toHaveText('Island Keeper')
  await expect(page.locator('.portrait img')).toBeVisible()
  for(const [width,height] of [[360,640],[844,390],[390,844]]){
    await page.setViewportSize({width,height})
    await expect(page.locator('#story-caption')).toBeInViewport({ratio:1})
    await expect(page.locator('#story-exit')).toBeInViewport({ratio:1})
    await capture(page,'dialogue')
  }
  await page.locator('.story-sound summary').click()
  await expect(page.locator('#story-subtitles')).toBeInViewport()
  await capture(page,'mix')
  await page.locator('.story-sound summary').click()
  await page.locator('#story-restart').click()
  await expect(page.locator('#story-panel')).toHaveAttribute('data-paused','false')
  await page.locator('#story-exit').click()
  await expect(page.locator('#title-story')).toBeVisible()
})

for(const [width,height] of [[1280,720],[390,844],[360,640],[1440,900]]){
  test('storybook navigation and checked storm previews at '+width,async({page})=>{
    test.setTimeout(70000)
    await page.setViewportSize({width,height})
    const click=(id:string)=>page.locator('#'+id).click()
    await page.goto('/')
    await expect(page.locator('#title-island')).toHaveAttribute('src',/^data:image/)
    await expect(page.locator('#title-settings')).toBeInViewport({ratio:1})
    await capture(page,'title')
    await click('title-settings')
    await capture(page,'settings')
    await click('resume')
    await page.locator('[data-title-mode=adventure]').click()
    await capture(page,'setup')
    await click('journey-back')
    await page.locator('[data-title-mode=demo]').click()
    await click('run-demo')
    await click('confirm-action')
    await capture(page,'classroom')
    await click('demo-stop')
    await capture(page,'game')
    for(const id of ['A','B','C']){
      if(id!=='A') await click('guide')
      await click('save')
      await expect(page.locator('#toast')).toContainText('Memory '+id)
    }
    await click('open-comparison')
    await expect(page.locator('.takeaway')).toHaveText('Smart Vault can restore Memory C.')
    await capture(page,'compare')
    await click('report-close')
    await click('xray')
    await page.locator('#cell').selectOption({label:'20'})
    await expect(page.locator('#toast')).toBeHidden({timeout:8000})
    for(const view of ['changes','history','live']){
      await page.locator('[data-view='+view+']').click()
      await page.locator('#drawer').evaluate(d=>d.scrollTop=0)
      await capture(page,view)
    }
    await click('xray')
    await click('storm')
    await expect(page.locator('#find-recovery')).toBeVisible()
    await capture(page,'storm')
    await click('find-recovery')
    await expect(page.locator('#toast')).toBeHidden()
    await expect(page.locator('#restore-options .copy')).toContainText('4 plots differ')
    await expect(page.locator('#restore-options .smart')).toContainText('0 plots differ')
    await capture(page,'choice')
    await page.locator('#restore-options .smart button').click()
    await expect(page.locator('#toast')).toContainText('SHA-256 verified')
    await capture(page,'restored')
    await click('show-results')
    await capture(page,'result')
  })
}
