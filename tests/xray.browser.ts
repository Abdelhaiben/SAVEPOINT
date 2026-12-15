import {expect,test,type Page} from '@playwright/test'
import {mkdir} from 'node:fs/promises'

const shots='screenshots/xray-clarity'
const button=(page:Page,name:string)=>page.getByRole('button',{name,exact:true})

async function capture(page:Page,name:string) {
  await page.locator('#drawer').evaluate(drawer=>{drawer.scrollTop=0})
  await page.screenshot({path:shots+'/'+name+'.png',animations:'disabled'})
}

async function showPeacefulHistory(page:Page) {
  await page.goto('/#play')
  for (const [edit,memory] of [['','A'],['Plant the garden','B'],['Prepare the festival','C']]) {
    if (edit) await button(page,edit).click()
    await button(page,'Save World').click()
    await expect(page.getByRole('status')).toContainText('Memory '+memory)
  }
  await button(page,'X-Ray').click()
  await expect(page.locator('#xray-map-context')).toHaveText('Memory C · Smart Vault')
  await mkdir(shots,{recursive:true})
}

test('desktop X-Ray compares saved plots, storage and recovery',async({page})=>{
  await page.setViewportSize({width:1280,height:720})
  await showPeacefulHistory(page)
  const memory=page.getByLabel('Block map')
  const baseline=page.getByLabel('Compare with')
  const counts=page.locator('#xray-counts')
  const explanation=page.locator('#xray-explanation')
  const vault=page.getByLabel('Vault',{exact:true})
  await expect(counts).toHaveText('New 4Reused 60Unavailable 0')
  await page.mouse.click(463,360)
  await expect(page.getByLabel('Inspect block')).toHaveValue('19')
  await expect(page.locator('#inspect-extra')).toContainText('Newly stored')
  await expect(page.getByRole('status')).toBeHidden({timeout:6500})
  await capture(page,'storage-1280')
  await vault.selectOption('copy')
  await expect(counts).toHaveText('Copied 0Unavailable 64')
  await memory.selectOption('B')
  await expect(counts).toHaveText('Copied 64Unavailable 0')
  await vault.selectOption('smart')
  await button(page,'Change').click()
  for (const [base,after] of [['A','B'],['A','C'],['B','C']]) {
    await memory.selectOption(after)
    await baseline.selectOption(base)
    await expect(counts).toHaveText('Changed 4Unchanged 60')
    await expect(explanation).toHaveText('Memory '+after+' changed 4 blocks compared with Memory '+base+'.')
  }
  await page.getByLabel('Changed only',{exact:true}).check()
  await expect(page.locator('.block-pair .before')).toContainText('variant 1')
  await expect(page.locator('.block-pair .after')).toContainText('variant 2')
  await page.getByLabel('Changed only',{exact:true}).uncheck()
  await capture(page,'change-1280')
  await button(page,'Recovery').click()
  await expect(page.locator('#recovery-coverage')).toContainText('C Rejected')
  await expect(page.locator('#recovery-coverage')).toContainText('C Ready to restore')
  await page.getByLabel('Mark blocks deletion would free').check()
  await expect(counts).toContainText('Would free 4')
  await expect(page.locator('#inspect-extra')).toContainText('Deleting this memory frees this block.')
  await capture(page,'recovery-1280')
})

test('touch map stays above the inspector and recovery tabs are accessible',async({browser,baseURL})=>{
  const context=await browser.newContext({baseURL,viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
  try {
    const page=await context.newPage()
    await showPeacefulHistory(page)
    await button(page,'Change').tap()
    await page.locator('canvas').tap({position:{x:173,y:294}})
    await expect(page.getByLabel('Inspect block')).toHaveValue('19')
    await expect(page.locator('#inspect-extra')).toContainText('Changed')
    const buttonBox=await button(page,'Recovery').boundingBox()
    const drawerBox=await page.locator('#drawer').boundingBox()
    expect(buttonBox?.height).toBeGreaterThanOrEqual(44)
    expect(drawerBox?.y).toBeGreaterThan(410)
    await expect(page.getByRole('status')).toBeHidden({timeout:6500})
    await capture(page,'change-390')
    await button(page,'Storage').tap()
    await expect(page.locator('#xray-counts')).toHaveText('New 4Reused 60Unavailable 0')
    await capture(page,'storage-390')
    await button(page,'Recovery').tap()
    await expect(page.locator('#recovery-coverage')).toContainText('C Rejected')
    await button(page,'Snapshots').tap()
    await expect(button(page,'Snapshots')).toHaveAttribute('aria-pressed','true')
    await button(page,'Block').tap()
    await expect(button(page,'Block')).toHaveAttribute('aria-pressed','true')
    await capture(page,'recovery-390')
  } finally { await context.close() }
})

