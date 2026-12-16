import {expect, test, type Page} from '@playwright/test'

const keeperX = (page: Page) => page.locator('canvas').evaluate(canvas =>
  Number(canvas.dataset.keeper?.split(',')[0]))

async function saveBaseline(page: Page) {
  await page.goto('/#play')
  await expect(page.locator('canvas')).toHaveAttribute('data-keeper','165,124',{timeout:15000})
  await page.locator('#save').click()
  await expect(page.locator('#toast')).toContainText('Memory A saved')
}

test('click to walk, follow and return to the same overview for editing',async({page})=>{
  await page.setViewportSize({width:1280,height:720})
  await saveBaseline(page)
  const canvas=page.locator('canvas')
  await canvas.click({position:{x:640,y:360}})
  await expect(canvas).toHaveAttribute('data-keeper','212,118')
  await page.keyboard.press('f')
  await expect(page.locator('#follow')).toHaveAttribute('aria-pressed','true')
  await page.locator('[data-tool=flowers]').click()
  await canvas.click({position:{x:568,y:294}})
  await expect(page.locator('.observatory-meter.smart')).toContainText('1 unsaved')
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Escape')
  await expect(page.locator('#follow')).toHaveAttribute('aria-pressed','false')
  await expect(page.locator('.observatory-meter.smart')).toContainText('0 unsaved')
  await canvas.click({position:{x:919,y:240}})
  await expect(page.locator('#toast')).toContainText('64 blocks stored · A')
  // The vault's center is over the river cell. Its first dry pixel is x=306.
  await expect(canvas).toHaveAttribute('data-keeper','306,92',{timeout:12000})
})

test('keyboard turns move the Keeper without spending another Smart block', async ({page}) => {
  await page.setViewportSize({width:1280,height:720})
  await page.emulateMedia({reducedMotion:'no-preference'})
  await saveBaseline(page)
  await page.keyboard.down('ArrowRight')
  await expect.poll(() => keeperX(page)).toBeGreaterThan(169)
  await page.keyboard.up('ArrowRight')
  const turn = await keeperX(page)
  await page.keyboard.down('a')
  await expect.poll(() => keeperX(page)).toBeLessThan(turn)
  await page.keyboard.up('a')
  await page.locator('#save').click()
  await expect(page.locator('#toast')).toContainText('Memory B saved')
  await page.locator('#xray').click()
  await expect(page.locator('#comparison')).toContainText('64 reused when B reached Smart Vault')
})

test('a touch drag moves the Keeper and a single Flowers tap edits only block 20', async ({browser,baseURL}) => {
  const context = await browser.newContext({
    baseURL, viewport:{width:390,height:844}, hasTouch:true, isMobile:true, reducedMotion:'reduce',
  })
  try {
    const page = await context.newPage()
    await saveBaseline(page)
    const pad = page.locator('#move-pad')
    await expect(pad).toBeInViewport({ratio:1})
    const bounds = await pad.boundingBox()
    if (!bounds) throw new Error('No touch movement target')
    const x = bounds.x + bounds.width / 2
    const y = bounds.y + bounds.height / 2
    const session = await context.newCDPSession(page)
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
    await session.send('Input.dispatchTouchEvent',{
      type:'touchMove',touchPoints:[{x:x+bounds.width*.4,y}],
    })
    await expect.poll(() => keeperX(page)).toBeGreaterThan(169)
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await page.locator('[data-tool="flowers"]').tap()
    await expect(pad).toBeHidden()
    await page.locator('canvas').tap({position:{x:173,y:404}})
    await page.locator('#xray').tap()
    await expect(page.locator('#comparison')).toContainText('63 reused currently in Smart Vault. 1 differs from A.')
    await page.locator('[data-view="changes"]').tap()
    await page.locator('#cell').selectOption({value:'19'})
    await expect(page.locator('#inspect-extra .block-title')).toContainText('Changed')
    await expect(page.locator('#inspect-extra .after')).toContainText('Flowers')
  } finally {
    await context.close()
  }
})
